const $ = id => document.getElementById(id);
const stages = {
  sent:'Envoyée', received:'Réception confirmée', interview:'Entretien', offer:'Offre reçue',
  accepted:'Acceptée', rejected:'Refusée', withdrawn:'Retirée'
};
const closed = s => ['accepted','rejected','withdrawn'].includes(s);
const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date());
const french = new Intl.DateTimeFormat('fr-FR',{day:'numeric', month:'short',year:'numeric'});
const date = value => french.format(new Date(value+'T12:00:00'));
const normalize = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
function node(tag,cls,text) {
  const n = document.createElement(tag);
  if (cls) n.className=cls;
  if (text != null) n.textContent=text;
  return n;
}
function icon(name) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg'), use=document.createElementNS(ns,'use');
  use.setAttribute('href','#j'+name);
  svg.setAttribute('aria-hidden','true');
  svg.append(use);
  return svg;
}
function validLink(value) {
  if (!/^https?:\/\//.test(value)) return false;
  try {const url=new URL(value);return !url.username && !url.password;} catch {return false;}
}
const waiting = row => ['sent','received'].includes(row.stage);
const due = row => !closed(row.stage) && row.follow_on && row.follow_on<=today();
const groups = [
  ['Toutes','case',()=>true],
  ['En attente','clock',waiting],
  ['Entretiens','chat',r=>r.stage==='interview'],
  ['À relancer','calendar',due]
];
export function createTracker(db) {
  const form=$('jobForm'), dialog=$('jobDialog'), field=name=>form.elements.namedItem(name);
  const search=$('queryJobs'), stage=$('jobStage'), archive=$('jobArchive'), add=$('jobNew');
  const list=$('jobList'), notice=$('jobNotice'), reload=$('jobReload');
  let owner=null, request=0, rows=[], group=0, archived=false, edit=null, busy=false, ready=false;
  for (const [id,label] of Object.entries(stages)) {
    field('stage').add(new Option(label,id));
    stage.add(new Option(label,id));
  }
  const metrics=groups.map(([label,symbol],index)=>{
    const b=node('button','metric'), count=node('strong');
    b.append(icon(symbol),node('span','',label),count);
    b.onclick=()=>{ group=index; archived=false;stage.value='';search.value='';render(); };
    $('metrics').append(b);
    return {b,count};
  });
  function reset() {search.value='';stage.value='';archived=false;group=0;}
  function rowView(row) {
    const item=node('article','jobGrid jobRow');
    const info=node('div','jobInfo');
    const title=node('button','jobName',row.title);
    title.onclick=()=>open(row);
    const meta=node('p','jobMeta',[row.location,row.contract,row.reference].filter(Boolean).join(' · '));
    info.append(title,node('p','company',row.company),meta);
    if(validLink(row.url)) {
      const link=node('a','offerLink','Voir l’offre');
      link.href=row.url;link.target='_blank';link.rel='noopener noreferrer';
      info.append(link);
    }
    const sent=node('div','jobDate',date(row.applied_on));
    const status=node('div','jobStatus');
    status.append(node('span','stage '+row.stage,stages[row.stage]));
    const reminder=node('div','jobDate reminder'+(due(row)?' isDue':''),row.follow_on&&!closed(row.stage)?date(row.follow_on):'—');
    const pencil=node('button','round');
    pencil.title='Modifier la candidature';
    pencil.setAttribute('aria-label','Modifier la candidature chez '+row.company);
    pencil.append(icon('edit'));pencil.onclick=title.onclick;
    item.append(info,sent,status,reminder,pencil);
    return item;
  }
  function render() {
    const active=rows.filter(r=>!r.archived);
    const scheduled=active.filter(r=>r.follow_on&&!closed(r.stage)).sort((a,b)=>a.follow_on.localeCompare(b.follow_on));
    const next=scheduled[0];
    $('upcoming').textContent=next ? (due(next)?'À relancer':'Prochaine relance')+' · '+next.company+' · '+date(next.follow_on) : ready?'Aucune relance prévue.':'';
    metrics.forEach(({b,count},i)=>{
      count.textContent=ready?active.filter(groups[i][2]).length:'–';
      b.setAttribute('aria-pressed',String(i===group&&!archived));
    });
    archive.setAttribute('aria-pressed',String(archived));
    archive.title=archived?'Revenir aux candidatures':'Afficher les archives';
    const term=normalize(search.value);
    const result=rows.filter(r=>r.archived===archived && groups[group][2](r) &&
      (!stage.value||r.stage===stage.value) && normalize([r.company,r.title,r.location,r.reference,r.contract].join(' ')).includes(term));
    if(group===3) result.sort((a,b)=>a.follow_on.localeCompare(b.follow_on));
    list.replaceChildren(...result.map(rowView));
    const filtered=term||stage.value||group||archived;
    if(!result.length && ready) list.append(node('p','jobEmpty',
      filtered ? archived&&!term&&!stage.value?'Aucune candidature archivée.':'Aucune candidature pour ces critères.' : 'Ajoute une première candidature pour commencer le suivi.'));
    $('jobCount').textContent=ready?result.length+' candidature'+(result.length>1?'s':'')+(archived?' en archive':''):'';
    $('resetJobs').hidden=!filtered;
  }
  async function load() {
    if (!owner || busy) return;
    const token=++request;
    reload.disabled=true;notice.textContent='Actualisation…';
    try {
      const all=[];
      for(let offset=0;;) {
        const {data,error}=await db.from('job_applications').select('*').eq('user_id',owner)
          .order('applied_on',{ascending:false}).order('id').range(offset,offset+499);
        if(token!==request) return;
        if(error) throw error;
        all.push(...data);offset+=data.length;
        if(data.length<500) break;
      }
      rows=all;ready=true;notice.textContent='';render();
    } catch {
      if(token===request) notice.textContent='Chargement impossible. Vérifie ta connexion et clique sur Actualiser.';
    } finally {if(token===request) reload.disabled=false;}
  }
  function lock(value) {
    busy=value;
    for(const input of form.elements) input.disabled=value;
    reload.disabled=value;
  }
  function syncFollow() { $('followLabel').hidden=closed(field('stage').value); }
  function open(row=null) {
    if(busy || !owner) return;
    edit=row;
    form.reset();
    $('editTitle').textContent=row?'Modifier la candidature':'Nouvelle candidature';
    $('moveJob').hidden=!row;
    $('moveJob').textContent=row?.archived?'Restaurer':'Archiver';
    $('formError').textContent='';
    field('applied_on').max=today();
    field('applied_on').value=today();
    if(row) for(const input of form.elements) if(input.name) input.value=row[input.name]??'';
    syncFollow();dialog.showModal();dialog.scrollTop=0;
  }
  async function save(change,move=false) {
    if(!owner||busy) return;
    const token=++request;
    lock(true);$('formError').textContent='';
    try {
      const payload={...change,revision:crypto.randomUUID()};
      const table=db.from('job_applications');
      const writer=edit?table.update(payload).eq('id',edit.id).eq('user_id',owner).eq('revision',edit.revision)
                       :table.insert({...payload,user_id:owner});
      const {data,error}=await writer.select().maybeSingle();
      if(token!==request) return;
      if(error) throw error;
      if(!data) {
        $('formError').textContent='Cette fiche a changé. Ferme-la et actualise la liste avant de réessayer.';
        return;
      }
      rows=[data,...rows.filter(r=>r.id!==data.id)].sort((a,b)=>b.applied_on.localeCompare(a.applied_on));
      reset();archived=data.archived&&!move;
      dialog.close();form.reset();edit=null;
      render();
      notice.textContent=move?(data.archived?'Candidature archivée.':'Candidature restaurée.'):'Candidature enregistrée.';
    } catch {
      if(token===request) $('formError').textContent='Enregistrement impossible. Vérifie ta connexion et les champs saisis.';
    } finally {
      if(token===request) { lock(false);if(!dialog.open) load(); }
    }
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const values=Object.fromEntries(new FormData(form));
    for (const k in values) values[k]=values[k].trim();
    if (!values.title||!values.company) { $('formError').textContent='Renseigne le poste et l’entreprise.';return; }
    if(values.url&&!validLink(values.url)) { $('formError').textContent='Utilise un lien en https:// ou http:// sans identifiants.';return; }
    if(!values.follow_on||closed(values.stage)) values.follow_on=null;
    if(values.follow_on && values.follow_on<values.applied_on) { $('formError').textContent='La relance ne peut pas précéder l’envoi.';return; }
    save(values);
  };
  $('moveJob').onclick=()=>{if(edit) save({archived:!edit.archived},true);};
  $('closeJob').onclick=()=>dialog.close();
  dialog.oncancel=e=>{if(busy)e.preventDefault();};
  field('stage').onchange=syncFollow;
  add.onclick=()=>open();
  reload.onclick=load;search.oninput=render;stage.onchange=()=>{group=0;render();};
  archive.onclick=()=>{const was=archived;reset();archived=!was;render();};
  $('resetJobs').onclick=()=>{reset();render();};
  function clear(){
    owner=null;++request;rows=[];edit=null;ready=false;
    if(dialog.open)dialog.close();
    form.reset();lock(false);reset();notice.textContent='';$('formError').textContent='';render();
  }
  return {
    clear,
    start(id) {
      if(id!==owner) {clear();owner=id;load();}
      else if(!dialog.open&&!reload.disabled)load();
    }
  };
}

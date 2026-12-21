import {SUPABASE_URL, SUPABASE_PUBLIC_KEY} from './config.js?v=2';
import {MEDS,todayParis,plusMonths,formatDate,dueInfo} from './dates.js';
const $=id=>document.getElementById(id);
let db, user=null, members=[], rows=[], ready=false, busy=false, loading=null, entryMed=null, deletion=null, epoch=0;
function element(tag,cls,txt){let e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
function showStatus(id,txt,error=false){const e=$(id);e.textContent=txt;e.classList.toggle('error',error)}
function sync(label,cls=''){$('syncText').textContent=label;$('syncDot').className='dot '+cls}
function showAlert(message,error=false){$('alert').textContent=message;$('alert').hidden=!message;$('alert').classList.toggle('error',error)}
const medById=id=>MEDS.find(m=>m.id===id);
const latestFor=id=>rows.find(r=>r.medication===id);
const personFor=id=>members.find(m=>m.user_id===id)?.display_name||'Compte familial';
function setLogin(){ $('dashboard').hidden=true;$('gate').hidden=false;$('logout').hidden=true;$('login').hidden=false; }
function resetData(){rows=[];members=[];ready=false;$('cards').replaceChildren();$('historyRows').replaceChildren()}
async function connect(){
  if(!SUPABASE_URL || !SUPABASE_PUBLIC_KEY){$('setup').hidden=false;showStatus('gateStatus','');return}
  try{
    const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
    db=createClient(SUPABASE_URL,SUPABASE_PUBLIC_KEY,{auth:{storageKey:'compagnon-suivi-chien-auth',persistSession:true,autoRefreshToken:true}});
    $('login').hidden=false;
    const {data,error}=await db.auth.getSession();
    if(error)throw error;
    if(data.session)await sessionChanged(data.session.user);
    else {setLogin();showStatus('gateStatus','Accès réservé à votre foyer.')}
    db.auth.onAuthStateChange((event,session)=>{
      if(event==='SIGNED_OUT')setTimeout(()=>sessionChanged(null),0);
      if(event==='SIGNED_IN' && session?.user)setTimeout(()=>{if(session.user.id!==user?.id)sessionChanged(session.user)},0);
    });
  }catch(e){showStatus('gateStatus','Impossible de se connecter au service. Réessayez en actualisant la page.',true);console.error(e)}
}
async function sessionChanged(next){
  const current=++epoch;user=next; resetData();
  if(!user){if($('entry').open)$('entry').close();if($('deleteDialog').open)$('deleteDialog').close();setLogin();showStatus('gateStatus','Accès réservé à votre foyer.');return}
  $('logout').hidden=false;
  try{
    const {data,error}=await db.from('dog_med_members').select('user_id,display_name');
    if(current!==epoch)return;
    if(error)throw error;
    members=data||[];
    if(!members.some(m=>m.user_id===user.id)){
      $('dashboard').hidden=true;$('gate').hidden=false;$('login').hidden=true;showStatus('gateStatus','Ce compte n’est pas autorisé à accéder au carnet. Déconnectez-vous pour réessayer.',true);return;
    }
    $('gate').hidden=true;$('dashboard').hidden=false;
    $('greeting').textContent='Bonjour '+personFor(user.id)+' ! Voici le suivi partagé.';
    sync('Chargement…');await load(true);
  }catch(e){showStatus('gateStatus','Impossible de vérifier l’accès. Actualisez la page ou reconnectez-vous.',true);console.error(e)}
}
async function load(force=false){
  if(!user||$('dashboard').hidden)return;
  if(loading && !force)return loading;
  const current=epoch;
  const promise=(async()=>{
    sync('Actualisation…');$('refresh').disabled=true;
    try{
      const data=[];let offset=0;
      while(true){
        const {data:batch,error}=await db.from('dog_med_doses').select('id,medication,taken_on,recorded_by').order('taken_on',{ascending:false}).order('id',{ascending:false}).range(offset,offset+499);
        if(error)throw error;
        data.push(...(batch||[]));if(!batch||batch.length<500)break;offset+=500;
      }
      if(current!==epoch)return;
      rows=data;ready=true;render();sync('Synchronisé','ok');return true;
    }catch(e){
      if(current!==epoch)return;
      ready=false;render();sync('Non synchronisé','bad');showAlert('Données non actualisées. Vérifiez la connexion puis réessayez avant de consigner une prise.',true);console.error(e);return false;
    }finally{if(current===epoch)$('refresh').disabled=false}
  })();
  loading=promise;try{return await promise}finally{if(loading===promise)loading=null}
}
function render(){
  const today=todayParis(),cards=$('cards');cards.replaceChildren();
  $('todayLabel').textContent=formatDate(today);
  const needs=[];
  for(const med of MEDS){
    const latest=latestFor(med.id), info=dueInfo(latest,med,today);
    if(info.delta!=null&&info.delta<=0)needs.push(med.name);
    const card=element('article','card '+med.id);
    const top=element('div','card-top'),hdr=element('div','med-header'),txt=element('div');
    hdr.append(element('div','med-icon',med.icon));hdr.append(txt);
    txt.append(element('div','med-name',med.name),element('div','interval',med.interval));
    top.append(hdr,element('span','badge '+info.cls,info.label));card.append(top);
    const due=element('div','due');due.append(element('div','due-label','Prochaine échéance'),element('strong','due-value',info.date?formatDate(info.date):'Non calculée'),element('p','due-caption',info.caption));card.append(due);
    const track=element('div','track '+info.cls),bar=element('span');bar.style.width=info.progress+'%';track.append(bar);track.setAttribute('aria-hidden','true');card.append(track);
    const last=element('div','last'),d=element('div'),p=element('div');d.append(element('div','data-label','Dernière prise'),element('div','value',formatDate(latest?.taken_on)));p.append(element('div','data-label','Consignée par'),element('div','value',latest?personFor(latest.recorded_by):'—'));last.append(d,p);card.append(last);
    const btn=element('button','primary','+ Consigner une prise');btn.type='button';btn.disabled=!ready||busy;btn.addEventListener('click',()=>openEntry(med));card.append(btn);cards.append(card);
  }
  if(ready)showAlert(needs.length?'Échéance à vérifier : '+needs.join(' et ')+'. Vérifiez les prises avant d’enregistrer.':'');
  renderHistory();
}
function renderHistory(){
  const wrap=$('historyRows');wrap.replaceChildren();const filter=$('filter').value;
  const visible=rows.filter(r=>filter==='all'||r.medication===filter);
  if(!visible.length){wrap.append(element('div','empty',ready?'Aucune prise enregistrée.':'Chargement ou connexion indisponible.'));return}
  for(const row of visible){
    const med=medById(row.medication);if(!med)continue;
    const item=element('div','history-row'),title=element('div','history-med '+med.id);title.append(element('span','med-icon',med.icon),element('span','',med.name));
    const remove=element('button','','Retirer');remove.type='button';remove.disabled=!ready||busy;remove.setAttribute('aria-label','Retirer '+med.name+' du '+formatDate(row.taken_on));remove.addEventListener('click',()=>openDelete(row));
    item.append(title,element('div','date',formatDate(row.taken_on)),element('div','person',personFor(row.recorded_by)),remove);wrap.append(item);
  }
}
function openEntry(med){
  if(!ready||busy)return;entryMed=med;const latest=latestFor(med.id);$('entryTitle').textContent=med.name;$('entryContext').textContent=latest?'Dernière prise consignée : '+formatDate(latest.taken_on)+'.':'Aucune prise n’est encore consignée.';
  $('entryDate').max=todayParis();$('entryDate').value=todayParis();showStatus('entryStatus','');checkEntry();$('entry').showModal();$('entryDate').focus();
}
function checkEntry(){
  if(!entryMed)return false;
  const date=$('entryDate').value, previous=rows.find(r=>r.medication===entryMed.id&&r.taken_on<=date);
  const next=rows.filter(r=>r.medication===entryMed.id&&r.taken_on>date).at(-1);
  let warn='';
  if(previous?.taken_on===date)warn='Une prise est déjà enregistrée à cette date.';
  else if(previous&&date<plusMonths(previous.taken_on,entryMed.months))warn='Attention : une prise est déjà consignée le '+formatDate(previous.taken_on)+'. Vérifiez la date pour éviter un doublon.';
  else if(next&&next.taken_on<plusMonths(date,entryMed.months))warn='Attention : une autre prise est consignée le '+formatDate(next.taken_on)+'. Vérifiez la date.';
  $('entryWarning').textContent=warn;$('entryWarning').hidden=!warn;
  $('saveEntry').disabled=busy||!date||date>todayParis()||previous?.taken_on===date;
  return !!warn && previous?.taken_on!==date;
}
async function saveEntry(e){
  e.preventDefault();if(!entryMed||busy||!ready||!user)return;
  const date=$('entryDate').value,med=entryMed;
  if(!date||date>todayParis())return showStatus('entryStatus','Choisissez une date passée ou aujourd’hui.',true);
  busy=true;checkEntry();showStatus('entryStatus','Vérification des dernières données…');
  try{
    // Refresh before saving, so the shared history is checked before a new record.
    if(!await load(true))throw new Error('Données non actualisées.');
    if(rows.some(r=>r.medication===med.id&&r.taken_on===date)){showStatus('entryStatus','Cette prise est déjà enregistrée.',true);return}
    const needsConfirmation=checkEntry();
    if(needsConfirmation&&!window.confirm('Une autre prise proche de cette date existe. Confirmez-vous uniquement la consignation de la date déjà donnée ?')){showStatus('entryStatus','Enregistrement annulé.');return}
    const {error}=await db.from('dog_med_doses').insert({medication:med.id,taken_on:date});
    if(error){if(error.code==='23505')showStatus('entryStatus','Cette prise vient d’être enregistrée par un autre compte.',true);else throw error;await load(true);return}
    $('entry').close();await load(true);
  }catch(e){showStatus('entryStatus','Enregistrement impossible. Vérifiez votre connexion et l’historique avant de réessayer.',true);console.error(e)}
  finally{busy=false;checkEntry();if(!$('dashboard').hidden)render()}
}
function openDelete(row){if(!ready||busy)return;deletion=row;$('deleteDescription').textContent='Consignation de '+medById(row.medication).name+' le '+formatDate(row.taken_on)+'. Cette modification est partagée avec l’autre compte.';showStatus('deleteStatus','');$('deleteDialog').showModal()}
async function deleteEntry(e){
  e.preventDefault();if(!deletion||busy||!ready)return;busy=true;$('confirmDelete').disabled=true;
  try{const {error}=await db.from('dog_med_doses').delete().eq('id',deletion.id);if(error)throw error;$('deleteDialog').close();await load(true)}
  catch(e){showStatus('deleteStatus','Impossible de retirer la prise. Réessayez.',true);console.error(e)}
  finally{busy=false;$('confirmDelete').disabled=false;render()}
}
$('login').addEventListener('submit',async e=>{e.preventDefault();if(!db)return;$('loginBtn').disabled=true;showStatus('gateStatus','Connexion…');try{
 const {data,error}=await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error)throw error;$('password').value='';await sessionChanged(data.user)
}catch(e){showStatus('gateStatus','Connexion impossible. Vérifiez votre adresse e-mail et votre mot de passe.',true);console.error(e)}finally{$('loginBtn').disabled=false}});
$('logout').addEventListener('click',async()=>{if(!db)return;$('logout').disabled=true;try{const {error}=await db.auth.signOut({scope:'local'});if(error)throw error;await sessionChanged(null)}catch(e){if(!$('dashboard').hidden)showAlert('Déconnexion impossible. Réessayez.',true);else showStatus('gateStatus','Déconnexion impossible. Réessayez.',true)}finally{$('logout').disabled=false}});
$('refresh').addEventListener('click',()=>load());
$('filter').addEventListener('change',renderHistory);
$('entryDate').addEventListener('input',checkEntry);
$('entryForm').addEventListener('submit',saveEntry);
$('deleteForm').addEventListener('submit',deleteEntry);
for(const id of ['closeEntry','cancelEntry'])$(id).addEventListener('click',()=>{if(!busy)$('entry').close()});
for(const id of ['closeDelete','cancelDelete'])$(id).addEventListener('click',()=>{if(!busy)$('deleteDialog').close()});
for(const id of ['entry','deleteDialog'])$(id).addEventListener('cancel',e=>{if(busy)e.preventDefault()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)load()});
window.addEventListener('online',()=>load());
setInterval(()=>{if(!document.hidden&&!busy)load()},30000);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
connect();

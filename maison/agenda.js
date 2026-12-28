const tz = 'Europe/Paris';
const dayFormat = new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'});
const iso = date => dayFormat.format(date);
const noon = date => new Date(date+'T12:00:00Z');
const addDays = (date,days) => iso(new Date(+noon(date)+days*86400000));
function month(date, delta=0) {
  const d=noon(date.slice(0,7)+'-01');
  d.setUTCMonth(d.getUTCMonth()+delta);
  return iso(d);
}
const monday = date => addDays(date,-((noon(date).getUTCDay()+6)%7));
function period(date,mode) {
  const first = mode==='MONTH' ? monday(month(date)) : mode==='WEEK' ? monday(date) : date;
  const length = mode==='MONTH' ? (Math.ceil((noon(month(date,1))-noon(first))/604800000)*7) : mode==='WEEK' ? 7 : 14;
  return {first,end:addDays(first,length),length};
}
const fmt=(date,opts)=>noon(date).toLocaleDateString('fr-FR',{...opts,timeZone:tz});
const short=date=>fmt(date,{day:'numeric',month:'short'});
const long=date=>fmt(date,{weekday:'long',day:'numeric',month:'long'});
const clock=stamp=>new Date(stamp).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:tz});
function midnight(date) {
  // At 00:00 UTC Paris is one or two hours ahead, including on DST change days.
  const utc=Date.parse(date+'T00:00:00Z');
  const ahead=Number(new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',hourCycle:'h23',timeZone:tz}).formatToParts(utc).find(p=>p.type==='hour').value);
  return new Date(utc-ahead*3600000).toISOString();
}
function byDay(first,end,calendars){
  const map=new Map();
  for(let date=first;date<end;date=addDays(date,1))map.set(date,[]);
  for(const cal of calendars)for(const e of cal.events||[]){
    const allDay=e.from.length===10;
    const start=allDay?e.from:iso(new Date(e.from));
    const last=allDay?addDays(e.to,-1):iso(new Date(Math.max(Date.parse(e.from),Date.parse(e.to)-1)));
    for(let d=start<first?first:start;d<=last&&d<end;d=addDays(d,1)){
      const time=allDay?'Journée':start===last?clock(e.from)+' – '+clock(e.to):
        d===start?'Dès '+clock(e.from):d===last?'Jusqu’à '+clock(e.to):'Journée';
      map.get(d).push({...e,time,id:cal.id,sort:allDay?0:Date.parse(e.from)});
    }
  }
  for(const events of map.values())events.sort((a,b)=>a.sort-b.sort);
  return map;
}
const stateKey='maison.google.state';
function takeCallback(){
  const q=new URLSearchParams(location.search);
  if(!q.has('state')||(!q.has('code')&&!q.has('error')))return null;
  history.replaceState(null,'',location.pathname);
  let saved;
  try {saved=JSON.parse(sessionStorage.getItem(stateKey));sessionStorage.removeItem(stateKey)}catch{}
  if(!saved||q.get('state')!==saved.state)return {problem:'restart'};
  if(q.has('error'))return {problem:'cancelled'};
  return {owner:saved.owner,state:saved.state,code:q.get('code')};
}
let callback=takeCallback();
export function createAgenda($,el,invoke){
  let owner=null, people=[], filter='all', date=iso(new Date()), mode='AGENDA', data=null;
  let generation=0, busy=false, last=0, confirming=false, today=iso(new Date());
  const viewer=$('viewer'), message=$('agendaMessage');
  const label=id=>people.find(p=>p.id===id)?.name||'Agenda';
  const color=id=>people[0]?.id===id?'blue':'orange';
  const button=(title,run,cls)=>{const b=el('button',title,cls);b.type='button';b.onclick=run;return b};
  function clear(){
    ++generation;owner=null;people=[];filter='all';data=null;busy=false;last=0;confirming=false;
    today=iso(new Date());date=today;mode='AGENDA';$('mode').value=mode;
    viewer.replaceChildren();$('filters').replaceChildren();message.textContent='';
    $('calendarFoot').hidden=true;$('refresh').disabled=false;
    $('unlink').textContent='Dissocier mon compte';
  }
  function controls(ready){
    $('calendarFoot').hidden=!ready;
    $('filters').hidden=!ready;
    $('mode').hidden=!ready;
    $('prev').hidden=$('next').hidden=$('now').hidden=!ready;
    const {first,end}=period(date,mode);
    $('range').textContent=ready?(mode==='MONTH'?fmt(date,{month:'long',year:'numeric'}):
      short(first)+' – '+short(addDays(end,-1))+' '+addDays(end,-1).slice(0,4)):'Google Agenda';
    for(const b of $('filters').children)b.setAttribute('aria-pressed',String(b.value===filter));
  }
  function setup(status){
    controls(false);data=null;viewer.replaceChildren();
    const card=el('div',undefined,'agendaSetup');
    const texts={
      setup:['Configuration Google à terminer','Une seule configuration Google Cloud est nécessaire pour le foyer. Une fois terminée, clique sur Actualiser.'],
      config:['Identifiants Google à vérifier','Vérifie le client OAuth dans Google Cloud et les deux secrets de la fonction Maison.'],
      connect:['Retrouve tes agendas ici','Autorise Maison à lire les événements depuis le compte Google associé à ton profil. Google s’ouvre dans cet onglet, puis te ramène ici.'],
      expired:['Autorisation expirée','Renouvelle l’accès en lecture seule pour retrouver tes agendas.'],
      wrong:['Compte Google différent','Utilise la même adresse que pour ton compte Maison.'],
      restart:['Autorisation incomplète','Recommence et autorise la lecture des événements avec le compte associé à Maison.'],
      cancelled:['Connexion annulée','Tu peux relancer la connexion quand tu veux.'],
      retry:['Agenda indisponible','Vérifie ta connexion puis actualise l’agenda.']
    };
    if(!Object.hasOwn(texts,status))status='retry';
    const [title,body]=texts[status];
    card.append(el('h3',title),el('p',body));
    if(['setup','config'].includes(status)){
      const help=el('details');help.append(el('summary','Comment configurer Maison ?'));
      for(const line of ['Active Google Calendar API dans Google Cloud. Crée un client OAuth de type Application Web et autorise cette adresse de redirection exacte :',
        'https://adriendoespostrock.github.io/maison/',
        'Dans les secrets des Edge Functions de Supabase, enregistre l’identifiant sous MAISON_GOOGLE_CLIENT_ID et le secret sous MAISON_GOOGLE_CLIENT_SECRET. Ne les publie pas sur GitHub.'])
        help.append(el('p',line));
      card.append(help);
    }else if(status==='retry')card.append(button('Réessayer',()=>load()));
    else card.append(button('Autoriser Google Agenda',()=>load('start'),'solid'));
    viewer.append(card);
  }
  function dayBlock(d,events){
    const block=el('section',undefined,'calDay');
    block.append(el('h3',(d===iso(new Date())?'Aujourd’hui · ':'')+long(d)));
    if(!events.length)block.append(el('p','Aucun événement','empty'));
    for(const e of events){
      const row=el('div',undefined,'calEvent '+color(e.id));
      const info=el('div');
      info.append(el('strong',e.title),el('span',label(e.id)+(e.location?' · '+e.location:'')));
      row.append(el('time',e.time),info);block.append(row);
    }
    return block;
  }
  function render(){
    if(!data)return;
    const {first,end}=period(date,mode);
    controls(true);viewer.replaceChildren();
    const calendars=data.filter(c=>filter==='all'||filter===c.id);
    const issues=calendars.filter(c=>c.problem);
    message.textContent=issues.map(c=>label(c.id)+' · '+(c.problem==='denied'?'Accès insuffisant. Vérifie le partage dans Google Agenda.':
      c.problem==='api'?'Active Google Calendar API dans Google Cloud.':'Lecture impossible. Réessaie dans un instant.')).join(' ');
    if(!calendars.some(c=>!c.problem))return;
    const map=byDay(first,end,calendars);
    if(mode==='MONTH'){
      const grid=el('div',undefined,'monthGrid');
      for(const name of ['Lu','Ma','Me','Je','Ve','Sa','Di'])grid.append(el('span',name));
      for(const [d,events] of map){
        const b=button(String(Number(d.slice(-2))),()=>{date=d;render()},d.slice(0,7)===date.slice(0,7)?'':'outside');
        b.setAttribute('aria-label',long(d)+' · '+events.length+' événement(s)');
        b.setAttribute('aria-pressed',String(d===date));
        if(d===iso(new Date()))b.setAttribute('aria-current','date');
        const dots=el('span',undefined,'dots');
        for(const id of new Set(events.map(e=>e.id)))dots.append(el('i',undefined,color(id)));
        b.append(dots);grid.append(b);
        if(d.slice(0,7)!==date.slice(0,7))b.onclick=()=>{date=d;load()};
      }
      viewer.append(grid,dayBlock(date,map.get(date)||[]));
    }else{
      for(const [d,events] of map)if(events.length||mode==='WEEK')viewer.append(dayBlock(d,events));
      if(!viewer.children.length)viewer.append(el('p','Aucun événement sur cette période.','empty'));
    }
  }
  async function load(action='events',extra={}){
    if(!owner)return;
    const seq=++generation;
    busy=true;last=Date.now();$('refresh').disabled=true;
    confirming=false;$('unlink').textContent='Dissocier mon compte';
    message.textContent=action==='events'?'Lecture des agendas…':'Connexion à Google…';
    viewer.replaceChildren();controls(action==='events'&&!!data);data=null;
    try{
      const {first,end}=period(date,mode);
      const query={action:'events',start:midnight(first),end:midnight(end)};
      let result=await invoke(action==='events'?query:{action,...extra});
      if(seq!==generation)return;
      if(result.status==='linked'){
        result=await invoke(query);
        if(seq!==generation)return;
      }
      message.textContent='';
      if(result.status==='redirect'){
        const target=new URL(result.url);
        if(target.origin!=='https://accounts.google.com'||target.pathname!=='/o/oauth2/v2/auth')throw Error();
        sessionStorage.setItem(stateKey,JSON.stringify({owner,state:result.state}));
        location.assign(target.href);return;
      }
      if(result.status==='ready'){
        data=result.calendars;render();
      }else{
        setup(result.status);
        if(result.revoked===false)message.textContent='Compte dissocié de Maison. Vérifie aussi les accès dans ton compte Google.';
      }
    }catch{if(seq===generation){message.textContent='';setup('retry')}}
    finally{if(seq===generation){busy=false;$('refresh').disabled=false}}
  }
  function start(id,members,force=false){
    if(owner===id){
      const now=iso(new Date());
      if(!busy&&!$('home').hidden&&(force||data&&(Date.now()-last>=300000||today!==now))){
        if(date===today)date=now;
        today=now;
        load();
      }
      return;
    }
    clear();owner=id;
    people=Array.from(members,([id,name])=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
    $('filters').replaceChildren(...[{id:'all',name:'Ensemble'},...people].map(p=>{
      const b=button(p.name,()=>{filter=p.id;render()});b.value=p.id;return b;
    }));
    const response=callback;callback=null;
    if(response){
      if(response.problem||response.owner!==id)setup(response.problem||'wrong');
      else load('finish',{code:response.code,state:response.state});
    }else load();
  }
  function move(delta){
    date=mode==='MONTH'?month(date,delta):addDays(date,delta*period(date,mode).length);
    load();
  }
  $('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
  $('now').onclick=()=>{date=iso(new Date());load()};
  $('mode').onchange=()=>{mode=$('mode').value;load()};
  $('refresh').onclick=()=>load();
  $('unlink').onclick=()=>{
    if(confirming){load('disconnect');return}
    confirming=true;$('unlink').textContent='Confirmer la dissociation';
    message.textContent='Le compte sera dissocié de Maison sur tous tes appareils. Tes événements resteront dans Google Agenda.';
  };
  $('unlink').onblur=()=>{if(confirming){confirming=false;$('unlink').textContent='Dissocier mon compte';if(data)render()}};
  return {start,clear};
}

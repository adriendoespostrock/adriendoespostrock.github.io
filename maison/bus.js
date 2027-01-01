const lines=['199','4503','4613','4614']
const el=id=>document.getElementById('bus'+id)
export function busHome(){
 const way=el('Way'),trips=el('Trips'),info=el('Info'),refresh=el('Refresh'),access=el('Access'),code=el('Code')
 let owner=null,revision=0,controller,timer,temporary='',lastWorker='',blocked=0
 const cache=new Map()
 function stop(){
   revision++;controller?.abort();clearInterval(timer);refresh.disabled=false
 }
 function paint(entry){
   const age=Date.now()-entry.at
   if(age>180000){
     trips.replaceChildren();info.textContent='Horaires à actualiser.';clearInterval(timer);return
   }
   const cards=[]
   for(const line of lines){
     const x=entry.data.lines[line]||{}
     const card=document.createElement('article')
     const part=(tag,value)=>{const node=document.createElement(tag);node.textContent=value;card.append(node)}
     part('b',line)
     const left=Number.isFinite(x.minutes)?x.minutes-Math.floor(age/60000):null
     part('strong',left===null?'—':left<0?'Passé':left===0?'Imminent':left+' min')
     part('small',x.error?'Indisponible':x.next?.join(' · ')||'Aucun passage annoncé')
     cards.push(card)
   }
   trips.replaceChildren(...cards)
   info.textContent=Date.now()<blocked?'Limite IDFM atteinte. Réessaie dans une minute.':'Horaires IDFM · Relevé à '+entry.data.updated
 }
 async function load(force=false){
   stop()
   if(!owner)return
   const rev=revision,dir=way.value
   trips.replaceChildren();access.hidden=true
   el('From').textContent='Départ de '+(dir==='cosmo'?'Cosmonautes – Stalingrad':'Gare de Massy – Palaiseau')
   let worker,pass
   try{
     worker=localStorage.getItem('mesbus-worker')
     if(worker!==lastWorker){temporary='';cache.clear();lastWorker=worker}
     pass=temporary||(localStorage.getItem('mesbus-remember')!=='false'&&localStorage.getItem('mesbus-code'))
     if(!worker||new URL(worker).protocol!=='https:'||!new URL(worker).hostname.endsWith('.workers.dev'))throw Error()
   }catch{info.textContent='Configure Mes bus dans ce navigateur pour afficher les horaires.';return}
   if(!pass){access.hidden=false;info.textContent='Saisis ton code pour cette session.';return}
   const previous=cache.get(dir)
   if(!force&&previous&&Date.now()-previous.at<60000){
     paint(previous);timer=setInterval(()=>paint(previous),15000);return
   }
   if(Date.now()<blocked){info.textContent='Limite IDFM atteinte. Réessaie dans une minute.';return}
   refresh.disabled=true;info.textContent='Recherche des prochains passages…'
   controller=new AbortController()
   const req=controller,timeout=setTimeout(()=>req.abort(),20000)
   try{
     const at=Date.now()
     const r=await fetch(worker.replace(/\/$/,'')+'/api/departures?stop='+dir,{headers:{'X-App-Code':pass},cache:'no-store',credentials:'omit',redirect:'error',signal:req.signal})
     if(rev!==revision)return
     if([401,403].includes(r.status)){temporary='';access.hidden=false;info.textContent='Code refusé. Vérifie ton code Mes bus.';return}
     if(r.status===429)blocked=Date.now()+60000
     const data=await r.json()
     if(rev!==revision)return
     if(!r.ok||!data?.lines)throw Error()
     if(Object.values(data.lines).some(x=>x?.error?.includes('429')))blocked=Date.now()+60000
     const entry={data,at};cache.set(dir,entry);paint(entry);timer=setInterval(()=>paint(entry),15000)
   }catch{if(rev===revision)info.textContent=Date.now()<blocked?'Réessaie dans une minute.':'Horaires indisponibles. Vérifie les réglages de Mes bus.'}
   finally{clearTimeout(timeout);if(rev===revision)refresh.disabled=false}
 }
 way.onchange=()=>load()
 refresh.onclick=()=>load(true)
 access.onsubmit=e=>{e.preventDefault();temporary=code.value;code.value='';load(true)}
 window.addEventListener('storage',e=>{if(e.key?.startsWith('mesbus-')&&e.key!=='mesbus-departures-v1'){temporary='';cache.clear();load()}})
 return user=>{
   if(owner===user)return
   stop();owner=user;temporary='';code.value='';cache.clear();trips.replaceChildren();info.textContent=''
   if(owner)load()
 }
}

const lines=['199','4503','4613','4614']
const el=id=>document.getElementById('bus'+id)
export function busHome(invoke){
 const way=el('Way'),trips=el('Trips'),info=el('Info'),refresh=el('Refresh'),access=el('Access'),code=el('Code')
 const share=el('Share'),url=el('Worker'),reveal=el('Reveal'),remove=el('Remove'),save=el('Save'),result=el('Result')
 let owner=null,revision=0,timer,blocked=0
 function reset(){
   code.type='password';reveal.checked=false;url.value='';code.value='';result.textContent=''
 }
 share.ontoggle=()=>{
   reset()
   if(share.open&&!share.hidden)try{
     url.value=localStorage.getItem('mesbus-worker')||''
     if(localStorage.getItem('mesbus-remember')!=='false')code.value=localStorage.getItem('mesbus-code')||''
   }catch{}
 }
 url.oninput=()=>{code.value=''}
 reveal.onchange=()=>{code.type=reveal.checked?'text':'password'}
 const cache=new Map()
 function stop(){
   revision++;clearInterval(timer);refresh.disabled=false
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
     part('small',x.error==='direction'?'Direction à vérifier':x.error==='429'?'Réessaie dans une minute':x.error?'Erreur du service':x.next?.join(' · ')||'Aucun passage annoncé')
     cards.push(card)
   }
   trips.replaceChildren(...cards)
   info.textContent=Date.now()<blocked?'Limite IDFM atteinte. Réessaie dans une minute.':'Horaires IDFM · Relevé à '+entry.data.updated
 }
 async function load(force=false,action='read'){
   stop()
   if(!owner)return
   const rev=revision,dir=way.value
   trips.replaceChildren()
   el('From').textContent='Départ de '+(dir==='cosmo'?'Cosmonautes – Stalingrad':'Gare de Massy – Palaiseau')
   const previous=cache.get(dir)
   if(!force&&previous&&Date.now()-previous.at<60000){
     paint(previous);timer=setInterval(()=>paint(previous),15000);return
   }
   if(Date.now()<blocked&&action==='read'){info.textContent='Limite IDFM atteinte. Réessaie dans une minute.';return}
   refresh.disabled=way.disabled=save.disabled=remove.disabled=true
   info.textContent='Recherche des prochains passages…'
   result.textContent=action==='save'?'Vérification en cours…':''
   try{
     const at=Date.now()
     const body={action,stop:dir}
     if(action==='save'){body.worker=url.value.trim().replace(/\/$/,'');body.code=code.value}
     const {data,error}=await invoke(body)
     if(rev!==revision)return
     if(error||!data)throw Error()
     if(typeof data.admin==='boolean')share.hidden=!data.admin
     if(data.error){
       result.textContent=info.textContent=data.error==='code'?'Code refusé. Vérifie le code du Worker.':data.error==='config'?'Vérifie l’adresse workers.dev et le code.':'Service de bus indisponible. Réessaie plus tard.'
       return
     }
     if(action!=='read'){cache.clear();share.open=false;reset()}
     remove.hidden=!!data.missing
     share.querySelector('summary').textContent=data.missing?'Partager les horaires avec le foyer':'Gérer le partage des horaires'
     if(data.missing){
       info.textContent=data.admin?'Active le partage ci-dessous pour retrouver les horaires sur tous vos appareils.':'Les horaires ne sont pas encore configurés pour le foyer.'
       return
     }
     if(!data.lines)throw Error()
     if(Object.values(data.lines).some(x=>x?.error==='429'))blocked=Date.now()+60000
     const entry={data,at};cache.set(dir,entry);paint(entry);timer=setInterval(()=>paint(entry),15000)
     if(action==='save')info.textContent='Partage activé · '+info.textContent
   }catch{if(rev===revision)result.textContent=info.textContent='Horaires indisponibles. Réessaie plus tard.'}
   finally{if(rev===revision)refresh.disabled=way.disabled=save.disabled=remove.disabled=false}
 }
 way.onchange=()=>load()
 refresh.onclick=()=>load(true)
 access.onsubmit=e=>{e.preventDefault();load(true,'save')}
 remove.onclick=()=>{if(window.confirm('Désactiver les horaires partagés et supprimer le code de Maison ?'))load(true,'remove')}
 return user=>{
   if(owner===user)return
   stop();owner=user;share.open=false;share.hidden=true;reset();cache.clear();trips.replaceChildren();info.textContent=''
   way.disabled=save.disabled=remove.disabled=false
   if(owner)load()
 }
}

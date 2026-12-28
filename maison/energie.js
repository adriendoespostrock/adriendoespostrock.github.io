const date=d=>new Date(d+'T12:00Z'), iso=t=>new Date(t).toISOString().slice(0,10), add=(d,n)=>iso(+date(d)+86400000*n)
const fmt=(n,u=' kWh')=>n==null?'—':n.toLocaleString('fr-FR',{maximumFractionDigits:2,minimumFractionDigits:u===' €'?2:0})+u
const clock=m=>[Math.floor(m/60),m%60].map(n=>String(n).padStart(2,'0')).join(' h ')
const days=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi']
function holiday(d){
 if(['01-01','05-01','05-08','07-14','08-15','11-01','11-11','12-25'].includes(d.slice(5)))return true
 const y=+d.slice(0,4),a=y%19,b=y%4,c=y%7,h=(19*a+24)%30,l=(2*b+4*c+6*h+5)%7
 const easter=add(y+'-03-22',h+l-((h===29&&l===6)||(h===28&&l===6&&a>10)?7:0))
 return [1,39,50].some(n=>add(easter,n)===d)
}
export function split(r,t,day=t.day){
 const w=date(r.d).getUTCDay(),all=w===0||w===6||w===day||holiday(r.d)
 let total=0,cheap=0
 const bins=(r.detail||[]).map(([time,v])=>{
 const m=+time.slice(0,2)*60+Number(time.slice(3))
 const minutes=all?30:Math.min(30,Math.max(0,t.end-m)+Math.max(0,m+30-t.begin))
 total+=v;cheap+=v*minutes/30
 return {label:time,k:v/1000,h:v*minutes/30000}
 })
 const k=(r.wh??total)/1000,h=all?k:total?k*cheap/total:k===0?0:null
 return {k,h,bins}
}
const errors={denied:'Vérifie la clé et l’autorisation Enedis dans MyElectricalData.',meter:'Renseigne le PRM de ton compteur à 14 chiffres.',waiting:'En attente des relevés ou du consentement Enedis.',busy:'Synchronisation en cours…',quota:'Limite de requêtes atteinte. Nouvel essai automatique prévu.',network:'MyElectricalData est injoignable.',service:'Service indisponible. Réessaie plus tard.',format:'Format de relevé non reconnu.'}
export function createEnergy(root,invoke){
 let user=null,seq=0,p,mode='Mois',selected
 function node(tag,text,parent=root,cls){
 const n=document.createElement(tag);if(cls)n.className=cls
 if(text!=null)n.textContent=text;parent.append(n);return n
 }
 function button(label,fn,parent){const b=node('button',label,parent);b.type='button';b.onclick=fn;return b}
 async function run(body){
 const id=++seq
 root.replaceChildren();const msg=node('p','Chargement des relevés…');msg.role='status'
 try{
 const {data,error}=await invoke(body)
 if(id!==seq)return
 if(error||!data)throw Error()
 if(data.error){if(!p)throw Error();render(errors[data.error]);return}
 p=data;selected ||= p.rows[0]?.d||add(p.end,-1)
 render()
 }catch{if(id===seq){root.replaceChildren();node('p','Impossible de charger l’électricité.');button('Réessayer',()=>run({action:'view'}))}}
 }
 function render(error){
 root.replaceChildren()
 const t=p.tarif,top=node('div',null,root,'eLine')
 node('h1','Électricité',top)
 if(p.lie)button(p.owner?'Synchroniser':'Actualiser',()=>run({action:p.owner?'sync':'view'}),top)
 if(error||errors[p.statut])node('p',error||errors[p.statut]).role='status'
 if(!p.lie){
 const box=node('div',null,root,'panel')
 node('h2','Relier le compteur Linky',box)
 if(p.owner){
 const line=node('p','1. Connecte-toi à ',box),link=node('a','MyElectricalData',line)
 link.href='https://www.v2.myelectricaldata.fr';link.target='_blank';link.rel='noopener noreferrer'
 line.append(' et autorise la lecture de la consommation et de la courbe de charge auprès d’Enedis.')
 node('p','2. Dans Paramètres → API, copie le Client Secret. Colle-le uniquement ici. Les deux membres du foyer verront les relevés sur deux ans maximum. La clé reste chiffrée dans Supabase Vault.',box)
 const key=node('input',null,box);key.type='password';key.autocomplete='off';key.placeholder='Client Secret';key.setAttribute('aria-label',key.placeholder)
 const more=node('details',null,box);node('summary','Plusieurs compteurs sur le compte ?',more)
 const m=node('input',null,more);m.placeholder='PRM à 14 chiffres';m.inputMode='numeric';m.maxLength=14
 button('Relier le compteur',()=>run({action:'link',key:key.value.trim(),meter:m.value.trim()}),box).className='solid'
 }else node('p','Le titulaire doit encore autoriser la lecture du compteur.',box)
 }else{
 node('p',p.derniere?'Dernière récupération le '+new Date(p.derniere).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})+' · Deux synchronisations par jour':'Compteur relié · Les premières données apparaîtront ici.')
 if(p.rows.length)dashboard(t)
 }
 const info=node('div',null,root,'panel')
 node('h2','Zen Week-End Plus · '+t.kva+' kVA',info)
 node('p',clock(t.begin)+' – '+clock(t.end)+' chaque nuit, le '+days[t.day]+', le week-end et les jours fériés nationaux toute la journée.',info)
 node('p','Heures creuses et jours réduits · '+String(t.hc).replace('.',',')+' €/kWh   ·   Heures pleines · '+String(t.hp).replace('.',',')+' €/kWh   ·   Abonnement · '+fmt(t.monthly,' €')+'/mois',info)
 node('small','Simulation TTC au tarif du '+date(t.from).toLocaleDateString('fr-FR')+', y compris pour les périodes antérieures. Les demi-heures à cheval sur deux tarifs sont réparties au prorata des minutes. Les proportions sont ajustées au total journalier.',info)
 if(p.owner&&p.lie){
 const more=node('details');node('summary','Gérer la liaison',more)
 node('p','Cette action efface la clé et tout l’historique des deux membres dans Maison. Révoque aussi le consentement auprès de MyElectricalData ou d’Enedis.',more)
 button('Dissocier et tout supprimer',()=>{if(confirm('Supprimer définitivement la liaison et tous les relevés du foyer dans Maison ?'))run({action:'unlink'})},more)
 }
 }
 function dashboard(t){
 const controls=node('div',null,root,'eLine')
 for(const name of ['Jour','Mois','Année']){
 const b=button(name,()=>{mode=name;render()},controls);b.setAttribute('aria-pressed',String(mode===name))
 }
 const input=node('input',null,controls);input.type='date';input.value=selected;input.min=add(p.end,-730);input.max=add(p.end,-1);input.setAttribute('aria-label','Date dans la période')
 input.onchange=()=>{if(input.value&&input.validity.valid){selected=input.value;render()}}
 const prefix=selected.slice(0,mode==='Jour'?10:mode==='Mois'?7:4)
 const map=new Map(p.rows.map(r=>[r.d,r])),rows=p.rows.filter(r=>r.d.startsWith(prefix)).reverse()
 if(!rows.length){node('p','Aucun relevé disponible pour cette période.');return}
 const vals=rows.map(r=>({...split(r,t),label:r.d.slice(5).split('-').reverse().join('/')}))
 const sum=(arr,key)=>arr.some(v=>v[key]==null)?null:arr.reduce((s,v)=>s+v[key],0)
 const k=sum(vals,'k'),h=sum(vals,'h'),cost=h==null?null:h*t.hc+(k-h)*t.hp
 const grid=node('div',null,root,'eGrid')
 function card(label,value){const c=node('div',null,grid);node('small',label,c);node('strong',value,c)}
 card('Consommation',fmt(k));card('Tarif réduit',fmt(h));card('Énergie hors abonnement',fmt(cost,' €'))
 const expected=mode==='Jour'?1:mode==='Mois'?new Date(Date.UTC(+prefix.slice(0,4),+prefix.slice(5),0)).getUTCDate():date(prefix+'-12-31').getUTCDate()+334+(date(prefix+'-02-29').getUTCMonth()===1?1:0)
 node('p',rows.length+' / '+expected+' jours disponibles · '+rows[0].d.split('-').reverse().join('/')+' au '+rows.at(-1).d.split('-').reverse().join('/'))
 if(cost==null)node('p','Le détail par demi-heure manque pour certains jours. Le coût reste en attente.')
 else{
 node('p','Économie estimée par rapport à une consommation entièrement en heures pleines · '+fmt(h*(t.hp-t.hc),' €'))
 if(mode==='Mois'&&rows[0].d.endsWith('-01')&&rows.length===+rows.at(-1).d.slice(8)&&(rows.length===expected||(rows.length>=7&&rows.at(-1).d===add(p.end,-1))))node('p',(rows.length===expected?'Estimation':'Projection au rythme moyen')+' avec abonnement · '+fmt(cost*expected/rows.length+t.monthly,' €'))
 }
 const prior=rows.map(r=>map.get((+r.d.slice(0,4)-1)+r.d.slice(4)))
 if(prior.every(Boolean))node('p','Mêmes dates un an plus tôt · '+fmt(sum(prior.map(r=>split(r,t)),'k')))
 let bars=mode==='Jour'?vals[0].bins:vals
 if(mode==='Année')bars=Array.from({length:12},(_,i)=>{const a=vals.filter(v=>+v.label.slice(3)===i+1);return {label:new Date(2024,i,1).toLocaleString('fr',{month:'short'}),k:a.length?sum(a,'k'):null,h:a.length?sum(a,'h'):null}})
 if(bars.length){
 const box=node('div',null,root,'panel')
 node('h2',mode==='Jour'?'Par demi-heure':mode==='Mois'?'Par jour':'Par mois',box)
 node('small','Vert · tarif réduit   /   Orange · heures pleines   /   Gris · répartition inconnue',box)
 const canvas=node('canvas',null,box);canvas.width=1200;canvas.height=300
 const ctx=canvas.getContext('2d'),width=1200/bars.length,max=Math.max(0.001,...bars.map(v=>v.k))
 const detail=node('details',null,box);node('summary','Détail des mesures',detail)
 const table=node('table',null,detail),head=node('tr',null,table)
 for(const label of ['Période','Total','Tarif réduit'])node('th',label,head)
 bars.forEach(({label,k,h},i)=>{
 const x=i*width+2,y=k*245/max
 ctx.fillStyle=h==null?'#aab5af':'#e6924d';ctx.fillRect(x,250-y,width-4,y)
 ctx.fillStyle='#196752';ctx.fillRect(x,250,width-4,-h*245/max)
 if(i%Math.ceil(bars.length/8)===0){ctx.font='23px sans-serif';ctx.fillText(label,x,287)}
 const tr=node('tr',null,table);for(const v of [label,fmt(k),fmt(h)])node('td',v,tr)
 })
 }
 const weeks=rows.filter(r=>date(r.d).getUTCDay()===1).map(r=>[0,2,4].map(n=>map.get(add(r.d,n)))).filter(a=>a.every(r=>r?.detail&&r.d.startsWith(prefix)))
 if(weeks.length){
 const costs=[1,3,5].map(day=>[days[day],weeks.flat().reduce((s,r)=>{const {k,h}=split(r,t,day);return s+h*t.hc+(k-h)*t.hp},0)])
 node('p','Choix du jour réduit sur '+weeks.length+' semaine(s) comparables · coût des lundis, mercredis et vendredis réunis selon le jour choisi.')
 node('strong',costs.map(([d,c])=>d+' · '+fmt(c,' €')).join('   /   '))
 }
 }
 return id=>{if(id===user)return;user=id;seq++;p=null;selected=null;root.replaceChildren();if(id)run({action:'view'})}
}

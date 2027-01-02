function validBankLink(value){
 try{
 const u=new URL(value)
 return ['https://auth.enablebanking.com','https://tilisy.enablebanking.com'].includes(u.origin)&&!u.username&&!u.password&&u.pathname==='/ais/start'&&!!u.searchParams.get('sessionid')
 }catch{return false}
}
const key='maison-test-banque'
const messages={
 authlink:'Le lien d’autorisation reçu ne correspond pas aux adresses attendues. La redirection est bloquée.',
 session:'La session ne correspond pas à la banque attendue ou son identifiant est invalide.',
 expired:'La demande a expiré ou a déjà été utilisée. Recommence dans ce même onglet.',
 nouid:'Aucun compte avec un accès en lecture. Vérifie que le compte joint est lié à Maison dans Enable Banking.',
 nodigits:'Compte reçu sans fin d’IBAN ni numéro de compte reconnaissable. La consultation s’arrête avant la lecture du solde.',
 metadata:'Impossible de récupérer les identifiants complémentaires auprès d’Enable Banking. Réessaie plus tard.',
 empty:'Aucun compte transmis. Vérifie les comptes liés à Maison dans Enable Banking.',
 ambiguous:'Les identifiants visibles sont identiques. Impossible de distinguer les comptes. Vérifie les comptes liés dans Enable Banking.',
 selection:'La sélection du compte est invalide. Relance la consultation.',
 invalid:'Impossible de vérifier le compte et son IBAN. Le test a été interrompu.',
 missing:'Configuration bancaire incomplète.',pem:'Clé de signature indisponible.',
 bank:'BoursoBank est indisponible pour le moment.',redirect:'L’adresse de retour est à vérifier.',
 http429:'Limite de consultation atteinte. Réessaie plus tard.',
 http401:'Autorisation refusée ou expirée.',http403:'Accès refusé par le service bancaire.'
}
export function bankScreen(root,invoke){
 let owner,active,seq=0,canManage=false
 const put=(tag,label,cls='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=label;root.append(el);return el}
 function button(label,fn,primary=true){
 const b=put('button',label,primary?'solid':'');b.type='button';b.onclick=fn;return b
 }
 function clear(){
 root.replaceChildren()
 put('small','BOURSOBANK    /    LECTURE SEULE')
 put('h1','Compte commun')
 }
 function reset(){
 sessionStorage.removeItem(key)
 button('Revenir aux finances',()=>run('status'),false)
 }
 async function archives(){
 const n=++seq
 clear()
 button('Retour au tableau de bord',()=>run('status'),false)
 put('h2','Historique enregistré')
 const info=put('p','Chargement…')
 try{
 const {data}=await invoke({action:'months'})
 if(n!==seq)return
 if(!data?.months)throw Error()
 info.textContent=data.months.length?'Seules les opérations déjà importées sont disponibles. Chaque historique reste séparé.':'Aucune opération enregistrée pour le moment.'
 if(!data.months.length)return
 const sel=put('select','','finEdit')
 sel.setAttribute('aria-label','Mois enregistré')
 for(const m of data.months)sel.append(new Option(m.month.split('-').reverse().join('/')+' · Historique '+m.num+' · '+m.total+' opération(s)',m.token))
 const target=put('div','')
 let current=0
 sel.onchange=async()=>{
 const revision=++current
 target.textContent='Chargement…'
 try{
 const res=await invoke({action:'month',month:sel.value})
 if(n!==seq||revision!==current)return
 const rows=res.data?.rows
 if(!rows?.length)throw Error()
 const [y,m]=rows[0].date.split('-').map(Number)
 const last=new Date(Date.UTC(y,m,0))
 target.replaceChildren()
 dashboard(target,{rows,saved:true,monthDays:last.getUTCDate(),today:last.toISOString().slice(0,10)},invoke)
 }catch{if(revision===current)target.textContent='Impossible de charger ce mois.'}
 }
 await sel.onchange()
 }catch{if(n===seq)info.textContent='Historique indisponible.'}
 }
 async function run(action,choice,remember=false){
 const n=++seq
 clear()
 put('p',action==='resume'?'Ouverture du compte mémorisé…':action==='dashboard'?'Analyse des opérations sur 90 jours…':'Vérification de la connexion…').role='status'
 try{
 if(action==='start')sessionStorage.setItem(key,crypto.randomUUID())
 const nonce=sessionStorage.getItem(key)
 if(!nonce&&!['status','error','resume','disconnect'].includes(action))throw Error('expired')
 if(action==='error')throw Error('return')
 const {data:d,error}=await invoke({action,nonce,choice,remember,archive:true})
 if(n!==seq)return
 if(error||!d)throw Error('service')
 if(d.error)throw Error(d.error)
 clear()
 if(d.restricted){canManage=false;put('p','Aucun compte bancaire partagé avec ce profil. Le titulaire peut vérifier la connexion depuis son compte Maison.');return}
 if(action==='resume'||action==='status')canManage=d.guest===false
 if(action==='start'&&d.alreadyLinked)return run('resume')
 if(action==='status'&&d.until&&Date.parse(d.until)>Date.now())return run('resume')
 if((action==='resume'||action==='dashboard'||action==='status')&&d.until){
 sessionStorage.removeItem(key)
 if(d.rows&&d.saved&&d.oldest){
 const status=put('small','Vérification de l’historique sur 24 mois…')
 status.setAttribute('role','status')
 const open=button('Voir les 24 derniers mois',async()=>{
 const revision=++seq
 clear()
 button('Retour au tableau de bord',()=>run('resume'),false)
 const msg=put('p','Lecture de l’historique…')
 try{
 const {data}=await invoke({action:'range'})
 if(revision!==seq)return
 if(!data?.rows)throw Error()
 if(!data.rows.length){msg.textContent='Aucune opération enregistrée sur cette période.';return}
 msg.textContent='Sur 24 mois · Première opération enregistrée le '+data.rows.at(-1).date.split('-').reverse().join('/')+'. Les mois sans données peuvent être incomplets.'
 dashboard(root,{...data,saved:true,long:true,monthDays:1+(Date.parse(data.today)-Date.parse(data.floor))/86400000},invoke)
 }catch{if(revision===seq)msg.textContent='Historique indisponible.'}
 },false)
 async function complete(){
 open.disabled=true
 let excluded=0
 try{
 for(let i=0;i<9&&n===seq;i++){
 const {data}=await invoke({action:'backfill'})
 if(n!==seq)return
 if(!data?.ok)throw Error()
 excluded+=data.skipped||0
 if(data.done){
 status.textContent='Période demandée · 24 mois. Les résultats dépendent de la banque.'+(excluded?' '+excluded+' ligne(s) exclue(s).':'')
 return
 }
 status.textContent='Import en cours · période vérifiée jusqu’au '+data.from.split('-').reverse().join('/')+'.'
 }
 }catch{if(n===seq)status.textContent='Historique partiel. Maison reprendra à la prochaine ouverture des finances.'}
 finally{open.disabled=false}
 }
 if(d.guest)status.textContent='Compte partagé · Consultation et modification des catégories.'
 else complete()
 }
 if(d.rows)dashboard(root,d,invoke)
 else put('p',d.guest?'Connexion indisponible. Demande au titulaire de vérifier la liaison.':'Connexion expirée ou indisponible. Déconnecte le compte pour renouveler l’autorisation.')
 put('small','Connexion mémorisée au plus tard jusqu’au '+new Date(d.until).toLocaleDateString('fr-FR')+'.')
 button('Historique par mois',archives,false)
 button('Actualiser',()=>run('resume'))
 if(d.shared&&!d.guest)button('Arrêter le partage du compte',async()=>{
 if(!window.confirm('Retirer l’accès du second profil à ce compte et à son historique ?'))return
 const {data}=await invoke({action:'unshare'}).catch(()=>({}))
 if(n!==seq)return
 if(data?.ok)return run('resume')
 put('p','Impossible de confirmer la fin du partage. Réessaie.')
 },false)
 if(!d.guest)button('Déconnecter BoursoBank',()=>{if(window.confirm('Supprimer la connexion mémorisée ? La prochaine consultation demandera une validation bancaire.'))return run('disconnect')},false)
 return
 }
 if(action==='resume')action='status'
 if(action==='status'){
 put('h2','Analyser les 90 derniers jours')
 put('p','Autorise la consultation chez BoursoBank. Si la banque propose une sélection, limite-la au compte joint. Au retour, choisis le compte dans Maison en vérifiant les derniers caractères indiqués sur ton RIB.')
 put('p','Solde, entrées et sorties, catégories et prélèvements possibles. La connexion mémorisée demande jusqu’à deux ans de données et enregistre tes opérations et tes catégories dans ton historique privé. La consultation ponctuelle reste sans historique. Aucun paiement ni suivi automatique ne sera lancé.')
 put('p','En mémorisant la connexion, tu permets à ton profil Maison de relire le compte choisi à chaque ouverture des finances, pendant 180 jours maximum. La référence est chiffrée dans Supabase et tu peux la supprimer à tout moment.')
 button('Connecter et mémoriser',()=>run('start',null,true))
 button('Consulter une seule fois',()=>run('start'),false)
 button('Historique par mois',archives,false)
 }else if(action==='start'){
 const url=new URL(d.url)
 if(!validBankLink(url.href))throw Error('authlink')
 put('p','Redirection vers Enable Banking…')
 location.assign(url.href)
 }else if(action==='exchange'){
 if(!Array.isArray(d.choices)||!d.choices.length)throw Error('empty')
 put('h2','Quel est le compte joint ?')
 put('p','Compare la fin de l’IBAN, du RIB complet ou du numéro de compte avec la rubrique correspondante de ton RIB BoursoBank. Maison consultera uniquement le compte que tu confirmes.')
 if(d.until)put('small','En confirmant, tu mémorises la connexion au compte choisi jusqu’au '+new Date(d.until).toLocaleDateString('fr-FR')+' au maximum.')
 if(d.excluded)put('small','Certains comptes ne sont pas affichés car leur IBAN ou leur identifiant ne permet pas de les distinguer. Si le compte joint manque, annule.')
 const label=put('label','Compte à consulter')
 label.htmlFor='jointAccount'
 const select=put('select','')
 select.id='jointAccount'
 select.style.cssText='max-width:100%;width:100%;padding:14px;border:1px solid var(--line);border-radius:12px;background:white;color:var(--ink);font:inherit'
 select.append(new Option('Choisir un compte…','',true,true))
 for(const item of d.choices){
 if(!/^[a-z0-9]{4,8}$/i.test(item.ending))throw Error('invalid')
 select.append(new Option((item.kind==='number'?'N° de compte':item.kind==='bban'?'RIB complet':'IBAN')+' •••• '+item.ending,item.choice))
 }
 const confirm=button('Confirmer le compte et afficher le tableau de bord',()=>{if(select.value)return run('dashboard',select.value)})
 confirm.disabled=true
 select.onchange=()=>{
 const item=d.choices.find(x=>x.choice===select.value)
 confirm.disabled=!item
 confirm.textContent=item?'Consulter le compte •••• '+item.ending:'Confirmer le compte et afficher le tableau de bord'
 }
 button('Annuler et fermer la session',()=>run('cancel'),false)
 }else{
 if(action==='dashboard'){
 dashboard(root,d,invoke)
 }
 put('small',d.closed?'Session Enable Banking fermée.':'Fermeture de session non confirmée. Maison a supprimé sa référence de connexion.')
 reset()
 }
 }catch(e){
 if(n!==seq)return
 clear()
 if(action==='resume')button('Historique par mois',archives,false)
 if(action==='resume'&&canManage)button('Déconnecter BoursoBank',()=>{if(window.confirm('Supprimer la connexion mémorisée ?'))return run('disconnect')},false)
 put('p',messages[e.message]||(e.message==='return'?'Autorisation annulée ou retour invalide.':'Connexion impossible pour le moment. Réessaie depuis Maison.')).role='alert'
 reset()
 }
 }
 return (user,hash)=>{
 if(user===owner&&hash===active)return
 if(owner!==user)canManage=false
 owner=user;active=hash;seq++;root.replaceChildren()
 if(!user)return
 const action=hash==='#banque-retour'?'exchange':hash==='#banque-erreur'?'error':'resume'
 if(action!=='resume'){history.replaceState(null,'','#finances');active='#finances'}
 run(action)
 }
}

const euro=c=>(c/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'})
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const rules=[
 ['Courses',/auchan|carrefour|leclerc|intermarche|lidl|monoprix|picard|franprix|super u|aldi|grand frais/],
 ['Maison & énergie',/\bedf\b|engie|loyer|veolia|leroy merlin|castorama|ikea|copropr/],
 ['Transports',/sncf|ratp|navigo|mobilites|totalenergies|parking|autoroute|uber trip/],
 ['Restaurants',/restaurant|deliveroo|uber eats|boulangerie|mcdonald|pizza|sushi/],
 ['Télécoms & médias',/orange|bouygues|\bsfr\b|free mobile|free telecom|netflix|spotify|canal\+|disney/],
 ['Santé & assurances',/pharmacie|mutuelle|assurance|maif|macif|\baxa\b/],
 ['Virements',/\bvir\b|virement/]
]
function dashboard(root,d,invoke){
 const make=(parent,tag,text='',cls='')=>{
 const el=document.createElement(tag);el.className=cls;el.textContent=text;parent.append(el);return el
 }
 const box=make(root,'div','','finDash')
 const add=(p,c)=>make(p,'div','',c)
 const day=n=>new Date(Date.parse(d.today)-86400000*n).toISOString().slice(0,10)
 const fmt=s=>s.split('-').reverse().join('/')
 const auto=t=>t.cents>=0?'Entrées':rules.find(r=>r[1].test(norm(t.label)))?.[0]||'Autres'
 const rows=d.rows.map(t=>({...t,cat:t.manual||t.suggestion||auto(t)})).sort((a,b)=>b.date.localeCompare(a.date))
 if(!d.monthDays){
 const hero=add(box,'finHero')
 make(hero,'span',d.type==='CLAV'?'Solde disponible':'Solde comptabilisé')
 make(hero,'strong',d.balance==null?'Indisponible':euro(Math.round(d.balance*100)))
 make(hero,'span','Consultation du '+fmt(d.today)+' · BoursoBank')
 }
 if(d.saved)make(box,'small',d.unavailable?'Banque indisponible · Historique enregistré uniquement.':'Une catégorie choisie s’applique aux dépenses de même libellé de ce compte, sauf celles déjà classées manuellement.')
 else if(d.until)make(box,'p','Enregistrement indisponible. Les opérations affichées ne sont pas modifiables.','finWarn')
 if(d.unavailable&&!rows.length){make(box,'p','Opérations indisponibles. Aucun total calculé.','finWarn');return}
 if(d.partial||d.skipped)make(box,'p','Données partielles. Les totaux portent uniquement sur les lignes reçues et exploitables. '+(d.skipped?d.skipped+' ligne(s) exclue(s).':''),'finWarn')
 if(!rows.length){make(box,'p','Aucune opération comptabilisée en euros reçue sur 90 jours.');return}
 const tabs=add(box,'finTabs'),body=add(box,'finBody')
 const sum=arr=>arr.reduce((s,t)=>s+t.cents,0)
 const out=arr=>-sum(arr.filter(t=>t.cents<0))
 const groups=(arr,key)=>{
 const map=new Map()
 for(const t of arr){const k=key(t);if(!map.has(k))map.set(k,[]);map.get(k).push(t)}
 return [...map]
 }
 let busy=false
 function show(days,query='',filter='',limitRows=20){
 if(busy)return
 for(const b of tabs.children)b.setAttribute('aria-pressed',String(+b.value===days))
 body.replaceChildren()
 const list=rows.filter(t=>t.date>=day(days-1)),before=rows.filter(t=>t.date<day(days-1)&&t.date>=day(2*days-1))
 const spent=out(list),net=sum(list)
 make(body,'small',fmt(day(days-1))+' – '+fmt(d.today)+' · '+list.length+' opération(s) · Dates UTC')
 if(!list.length){make(body,'p','Aucune opération reçue sur cette période.');return}
 const cards=add(body,'finCards')
 for(const [title,value] of [['Entrées',spent+net],['Sorties',spent],['Flux net',net]]){
 const card=add(cards,'finCard')
 make(card,'span',title);make(card,'strong',euro(value))
 }
 if(!d.monthDays&&days<=30&&!d.partial&&!d.skipped&&before.length){
 const delta=spent-out(before)
 make(body,'p',delta===0?'Sorties identiques à la période précédente.':euro(Math.abs(delta))+(delta>0?' de plus':' de moins')+' en sorties que sur les '+days+' jours précédents ('+euro(out(before))+').')
 }
 const expenses=list.filter(t=>t.cents<0)
 const cats=groups(expenses,t=>t.cat).sort((a,b)=>out(b[1])-out(a[1]))
 const grid=add(body,'finGrid')
 const bar=(p,title,amount,ratio,color)=>{
 const line=add(p,'finLine');make(line,'span',title);make(line,'b',euro(amount))
 const track=add(p,'finTrack'),fill=add(track,'');fill.style.width=ratio*100+'%';fill.style.background=color
 }
 if(spent){
 const split=add(grid,'finCard')
 make(split,'h2','Où va l’argent ?')
 for(const [key,items] of cats)bar(split,key+' · '+Math.round(100*out(items)/spent)+' %',out(items),out(items)/spent,'#bc633a')
 }
 const trend=add(grid,'finCard')
 make(trend,'h2','Évolution des sorties')
 const bins=days===7?7:6,step=days/bins
 const series=Array.from({length:bins},(_,i)=>{
 const start=day(days-1-Math.floor(i*step)),end=day(days-Math.floor((i+1)*step))
 return [(d.long?fmt(start).slice(3):fmt(start).slice(0,5))+(step===1?'':' – '+(d.long?fmt(end).slice(3):fmt(end).slice(0,5))),out(expenses.filter(t=>t.date>=start&&t.date<=end))]
 })
 const peak=Math.max(1,...series.map(a=>a[1]))
 for(const [title,value] of series)bar(trend,title,value,value/peak,'#247564')
 if(!d.monthDays){
 const recurring=add(body,'finCard')
 make(recurring,'h2','Paiements mensuels possibles')
 make(recurring,'small','Sur 90 jours · Même libellé simplifié et même montant à 26–35 jours d’intervalle.')
 let count=0
 for(const [key,items] of groups(rows.filter(t=>t.cents<0),t=>norm(t.label).replace(/[^a-z]+/g,' ').trim()+'|'+t.cents)){
 if(key.split('|')[0].length<3||!items.some((t,i)=>{const gap=(Date.parse(t.date)-Date.parse(items[i+1]?.date))/86400000;return gap>=26&&gap<=35}))continue
 count++
 const line=add(recurring,'finLine');make(line,'span',items[0].label+' · '+items.length+' fois');make(line,'b',euro(-items[0].cents))
 }
 if(!count)make(recurring,'p','Aucune répétition détectée avec ces critères.')
 }
 make(body,'h2','Opérations')
 const filters=add(body,'finFilters'),input=make(filters,'input'),select=make(filters,'select')
 input.type='search';input.placeholder='Rechercher un libellé';input.setAttribute('aria-label',input.placeholder)
 select.setAttribute('aria-label','Catégorie')
 for(const cat of ['Toutes les catégories','Sorties','Entrées','À classer',...cats.map(x=>x[0])])select.append(new Option(cat,cat))
 input.value=query
 if(filter&&[...select.children].some(o=>o.value===filter))select.value=filter
 const results=add(body,'finResults')
 function render(limit=20){
 results.replaceChildren()
 const filtered=list.filter(t=>(!select.selectedIndex||select.value==='À classer'&&!t.manual&&!t.suggestion&&t.cat==='Autres'||select.value===t.cat||select.value==='Sorties'&&t.cents<0)&&norm(t.label).includes(norm(input.value.trim())))
 make(results,'small',filtered.length+' opération(s) · Net '+euro(sum(filtered)))
 for(const t of filtered.slice(0,limit)){
 const line=add(results,'finLine'),left=add(line,'')
 make(left,'small',fmt(t.date)+' · '+t.cat);make(left,'div',t.label)
 if(t.cents<0&&t.id&&d.saved){
 const pick=make(left,'select','','finEdit')
 pick.setAttribute('aria-label','Catégorie de '+t.label+' du '+fmt(t.date))
 pick.append(new Option(t.suggestion&&!t.manual?'Libellé · '+t.suggestion:t.manual?'Retirer ma correction':'Auto · '+auto(t),''))
 const options=new Set([...rules.map(r=>r[0]),'Logement','Loisirs','Animaux','Vacances','Impôts','Habillement','Autres',...rows.map(r=>r.manual||r.suggestion).filter(Boolean)])
 for(const value of options)pick.append(new Option(value,value))
 pick.append(new Option('＋ Nouvelle catégorie…','__new__'))
 pick.value=t.manual||''
 const status=make(left,'small','')
 status.setAttribute('role','status')
 pick.onchange=async()=>{
 const restore=()=>{pick.value=t.manual||''}
 if(busy)return restore()
 let category=pick.value
 if(category==='__new__'){
 category=window.prompt('Nom de la catégorie (40 caractères maximum)')?.trim()
 if(!category)return restore()
 if(category.length>40||['__new__','Toutes les catégories','À classer','Entrées','Sorties'].includes(category)){status.textContent='Choisis un autre nom.';return restore()}
 }
 busy=true;pick.disabled=true;status.textContent='Enregistrement…'
 try{
 const res=await invoke({action:'category',operation:t.id,category:category||null})
 if(!res.data?.ok)throw Error()
 t.manual=category||null
 const linked=new Map((res.data.affected||[]).map(r=>[r.id,r.suggestion]))
 for(const row of rows){
 if(linked.has(row.id))row.suggestion=linked.get(row.id)
 row.cat=row.manual||row.suggestion||auto(row)
 }
 busy=false
 const top=window.scrollY
 show(days,input.value,select.value,limit)
 window.scrollTo(0,top)
 }catch{restore();status.textContent='Échec de l’enregistrement. Réessaie.'}
 finally{busy=false;pick.disabled=false}
 }
 }
 make(line,'b',(t.cents>0?'+':'')+euro(t.cents),t.cents>0?'finPlus':'')
 }
 if(filtered.length>limit)make(results,'button','Voir la suite').onclick=()=>render(limit+20)
 }
 input.oninput=select.onchange=()=>render();render(limitRows)
 make(body,'small','En euros, hors opérations en attente. Les sorties comprennent les virements. Tes corrections priment sur les estimations automatiques. Les analyses dépendent de l’historique fourni par la banque.')
 }
 if(!d.monthDays)for(const days of [7,30,90]){
 const b=make(tabs,'button',days+' jours');b.value=days;b.onclick=()=>show(days)
 }
 show(d.monthDays||30)
}

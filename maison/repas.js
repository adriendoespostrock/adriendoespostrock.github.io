const food={
 nou:['Nouilles de blé',250,1.1,1.8,2.9],boeuf:['Bœuf haché 5 % MG',250,3.8,4.9,6.5],soja:['Sauce soja réduite en sel',150,1.9,2.9,4.2],
 riz:['Riz complet',500,1.3,2,3.4],lent:['Lentilles vertes',500,1.5,2.4,3.6],pois:['Pois chiches égouttés',240,.8,1.15,1.8],rouge:['Haricots rouges égouttés',250,.85,1.3,2],
 tom:['Tomates concassées',400,.8,1.2,2],car:['Carottes',1000,1.2,1.9,3],oig:['Oignons',500,1,1.5,2.2],bro:['Brocolis surgelés',1000,2.2,3.3,5],ep:['Épinards surgelés',1000,1.9,3,4.8],
 oeuf:['Œufs',6,1.6,2.3,3.3],pou:['Filets de poulet',400,4,5.9,8.5],pat:['Pommes de terre',1000,1.6,2.4,3.6],ya:['Yaourt nature',500,1,1.6,2.5],feta:['Feta',150,1.9,2.6,3.9],sem:['Semoule complète',500,1.35,2.1,3],pen:['Penne complètes',500,1.1,1.9,3],cit:['Citron',1,.4,.65,1],huile:['Huile d’olive',750,6,8.5,13],cur:['Curry',40,1,1.8,3],cum:['Cumin',40,1,1.8,3],truite:['Filets de truite',250,4.9,6.5,9]
}
const recipes=[
 ['Poulet citron & brocolis',30,{pou:300,bro:400,riz:130,cit:1,huile:10},'Fais cuire le riz selon le paquet. Fais cuire les brocolis à la vapeur 8 min. Dore les dés de poulet dans l’huile jusqu’à cuisson complète à cœur. Ajoute le jus et le zeste, puis les brocolis.'],
 ['Curry de pois chiches',25,{pois:240,ep:300,tom:400,oig:80,cur:4,riz:120,huile:10},'Lance le riz. Fais revenir l’oignon émincé dans l’huile avec le curry. Ajoute les tomates, les pois chiches rincés et les épinards. Laisse mijoter 15 min à couvert et sers sur le riz.'],
 ['Lentilles tièdes, carottes et feta',35,{lent:140,car:300,feta:80,cit:1,huile:15,cum:2},'Fais cuire les lentilles dans l’eau selon le paquet. Rôtis les carottes en bâtonnets avec l’huile et le cumin 25 min à 200 °C. Mélange avec les lentilles égouttées, le citron pressé et la feta émiettée.'],
 ['Chili sin carne',25,{rouge:250,car:150,oig:100,tom:400,cum:4,riz:110,huile:10},'Fais cuire le riz. Fais revenir l’oignon et la carotte râpée dans l’huile 5 min. Ajoute le cumin, les tomates et les haricots rincés. Laisse réduire 15 min puis sers avec le riz.'],
 ['Penne aux épinards et à la feta',20,{pen:160,ep:350,feta:100,ya:100},'Fais cuire les penne al dente. Fais cuire les épinards à la poêle et laisse évaporer l’eau. Hors du feu, lie avec le yaourt et la feta écrasée. Ajoute les pâtes égouttées.'],
 ['Poulet au curry, sauce yaourt',30,{pou:300,car:300,oig:100,cur:4,ya:125,sem:130,huile:10},'Dore les morceaux de poulet et l’oignon dans l’huile. Ajoute les carottes émincées, le curry et un fond d’eau. Couvre et cuis jusqu’à cuisson complète du poulet. Prépare la semoule et incorpore le yaourt à la sauce hors du feu.'],
 ['Œufs à la tomate et aux pois chiches',25,{oeuf:4,tom:400,pois:240,oig:80,cum:3,huile:10},'Fais suer l’oignon dans l’huile. Ajoute le cumin, les pois chiches et la tomate. Réduis 10 min. Forme quatre creux, casse les œufs dedans et couvre jusqu’à cuisson.'],
 ['Parmentier de lentilles',50,{pat:450,lent:120,car:200,oig:80,tom:200,huile:15},'Cuis les lentilles et les pommes de terre séparément. Fais revenir oignon et carotte râpée dans la moitié de l’huile. Ajoute tomates et lentilles égouttées. Recouvre de pommes de terre écrasées avec le reste d’huile et gratine 12 min à 210 °C.'],
 ['Truite rôtie et pommes vapeur',30,{truite:250,pat:400,bro:350,cit:1,ya:100},'Fais cuire les pommes de terre à la vapeur et ajoute le brocoli pour les 8 dernières minutes. Enfourne la truite à 180 °C environ 15 min selon l’épaisseur, jusqu’à cuisson à cœur. Sers avec le yaourt citronné.'],
 ['Semoule aux légumes rôtis',35,{sem:130,pois:240,car:300,oig:100,huile:15,cum:3,cit:1},'Rôtis les carottes et les oignons avec l’huile et le cumin 25 min à 200 °C. Ajoute les pois chiches à mi-cuisson. Fais gonfler la semoule, mélange et arrose de citron.'],
 ['Nouilles sautées au bœuf haché et aux légumes',25,{nou:150,boeuf:250,car:150,bro:200,oig:80,huile:10,soja:20},'Émince l’oignon et taille les carottes en fins bâtonnets. Fais cuire les brocolis selon les indications du sachet et égoutte-les. Prépare les nouilles en gardant un peu d’eau de cuisson. Dans une grande poêle, fais revenir l’oignon et les carottes 5 min dans l’huile. Ajoute le bœuf, émiette-le et fais-le cuire à cœur. Ajoute les brocolis, les nouilles, la sauce soja et un peu d’eau de cuisson. Fais sauter 2 min en mélangeant.']
]
const tiers=['Prix mini','Intermédiaire','Qualité'],unit=k=>['oeuf','cit'].includes(k)?' pièce(s)':['huile','soja'].includes(k)?' ml':' g'
const money=n=>n.toLocaleString('fr-FR',{style:'currency',currency:'EUR'})
export function basket(p){
 const needs={}
 for(const [i,n] of Object.entries(p.plan||{}))for(const [k,q] of Object.entries(recipes[i][2]))needs[k]=(needs[k]||0)+q*n/2
 return Object.entries(needs).map(([k,q])=>{
 const [name,size,...prices]=food[k],count=Math.ceil(q/size),tier=p.tiers?.[k]??p.tier??1
 const cost=[0,1].map(s=>p.prices?.[[s,k,tier]]??prices[tier])
 return {name,k,q,count,size,tier,cost,skip:p.stock?.[k],done:p.done?.[k],shop:p.shop===2?Number(cost[1]<cost[0]):p.shop||0}
 })
}
export function driveURL(r){
 if(!r||![0,1].includes(r.s)||typeof r.path!=='string'||!/^\/(?![\/\\])/.test(r.path)||r.path.length>800)return null
 const base=r.s?'https://www.carrefour.fr':'https://www.auchan.fr'
 const u=new URL(r.path,base)
 return u.origin===base&&(r.s?u.pathname.startsWith('/p/'):u.pathname.includes('/pr-'))?u.href:null
}
export function meals(root,getDb){
 let pending
 document.addEventListener('maison-liste',async e=>{
 const {id,token,items}=JSON.parse(e.detail)
 let ok=false
 try{
 if(!user||busy||!pending||pending.token!==token||pending.version!==row.version||!items?.length||items.length>50)return
 const active=basket(row.panier).filter(i=>!i.done&&!i.skip)
 const picks={}
 for(const r of items){
 if(!active.some(i=>i.k===r.k&&i.q===r.q)||!driveURL(r)||!Number.isInteger(r.qty)||r.qty<1||r.qty>20||!Number.isInteger(r.price)||r.price<=0||typeof r.title!=='string'||r.title.length>180)return
 picks[r.k]=r
 }
 tab=1
 ok=!!await load(a=>{a.refs={...a.refs,...picks}})
 if(ok){pending=null;root.querySelector('#driveList')?.scrollIntoView({block:'start'})}
 }finally{document.dispatchEvent(new CustomEvent(id,{detail:ok}))}
 })

 let user=null,token=0,row,busy=false,tab=0,filter=0
 const el=(parent,tag,text,cls)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!=null)a.textContent=text;parent.append(a);return a}
 const btn=(p,label,fn,on=false)=>{const b=el(p,'button',label);b.type='button';b.onclick=fn;b.setAttribute('aria-pressed',String(on));return b}
 const line=p=>el(p,'div',null,'mline')
 function select(p,list,index,fn,label){const a=el(p,'select');a.setAttribute('aria-label',label);list.forEach(v=>el(a,'option',v));a.selectedIndex=index;a.onchange=()=>fn(a.selectedIndex);return a}
 function check(p,label,val,fn){const l=el(p,'label'),a=el(l,'input');a.type='checkbox';a.checked=!!val;l.append(' '+label);a.onchange=()=>fn(a.checked)}
 async function load(change){
 if(busy)return
 const id=token;busy=true;root.inert=true
 const expanded=[...root.querySelectorAll('details[open]')].map(a=>a.id)
 try{
 let q=getDb().from('maison_repas')
 if(change){
 const panier=structuredClone(row.panier);change(panier)
 q=q.update({panier,version:row.version+1}).eq('version',row.version)
 }
 const {data,error}=await q.select('panier,version').eq('id',1).maybeSingle()
 if(id!==token)return
 if(error)throw error
 if(!data&&change){busy=false;await load();if(id===token)root.prepend('Le panier a changé sur un autre appareil. Refais ta modification.');return}
 if(!data)throw Error()
 row=data;render()
 root.querySelectorAll('details').forEach(a=>a.open=expanded.includes(a.id))
 return true
 }catch{if(id===token){root.replaceChildren();el(root,'p','Chargement ou enregistrement impossible. Vérifie le panier avant de recommencer.');btn(root,'Recharger',()=>load())}}
 finally{if(id===token){busy=false;root.inert=false}}
 }
 function render(){
 root.replaceChildren()
 const p=row.panier,items=basket(p),shops=p.shops,plan=p.plan||{}
 const top=line(root);el(top,'h1','Repas & courses');btn(top,'Actualiser',()=>load())
 const nav=line(root)
 btn(nav,'Recettes',()=>{tab=0;render()},!tab)
 btn(nav,'Liste · '+items.filter(i=>!i.skip&&!i.done).length,()=>{tab=1;render()},!!tab)
 const ref=i=>p.refs?.[i.k]?.q===i.q&&driveURL(p.refs[i.k])?p.refs[i.k]:null
 const total=s=>items.reduce((a,i)=>{const r=ref(i);return a+(i.skip?0:r&&(s==null||s===r.s)?r.qty*r.price/100:i.count*i.cost[s??i.shop])},0)
 const net=s=>money(total(s)*(p.discount ? 0.95 : 1))
 el(nav,'strong',Object.values(plan).reduce((a,n)=>a+n,0)+' portions · ≈ '+net()+(p.discount?' après remise':''))
 if(!tab){
 const filters=line(root)
 ;['Tout','Végétarien','Volaille','Bœuf','Poisson','30 min ou moins','Mes repas'].forEach((v,i)=>btn(filters,v,()=>{filter=i;render()},filter===i))
 const grid=el(root,'div',null,'mgrid')
 recipes.forEach(([title,min,ing,steps],i)=>{
 const n=plan[i]||0
 if(![true,!ing.pou&&!ing.truite&&!ing.boeuf,ing.pou,ing.boeuf,ing.truite,min<=30,n][filter])return
 const box=el(grid,'article',null,n?'picked':'')
 el(box,'small',min+' min  ·  '+(ing.boeuf?'Bœuf':ing.pou?'Volaille':ing.truite?'Poisson':'Végétarien'))
 el(box,'h2',title)
 const d=el(box,'details');d.id='recipe'+i;el(d,'summary','Préparation pour '+(n||2)+' personnes')
 const list=el(d,'ul');for(const [k,v] of Object.entries(ing))el(list,'li',food[k][0]+' · '+v*(n||2)/2+unit(k))
 el(d,'p',steps)
 const adjust=x=>load(a=>{a.plan??={};if(x)a.plan[i]=x;else delete a.plan[i];for(const k in ing){if(a.done)delete a.done[k];if(a.refs)delete a.refs[k]}})
 const l=line(box)
 if(n){btn(l,'−',()=>adjust(n-1));el(l,'strong',n+' portion'+(n>1?'s':''));btn(l,'+',()=>adjust(n+1));btn(l,'Retirer',()=>adjust(0))}
 else btn(l,'Ajouter pour deux',()=>adjust(2),true)
 })
 if(!grid.children.length)el(grid,'p','Ajoute un plat depuis l’onglet Tout.')
 return
 }
 if(!items.length){el(root,'p','Choisis une recette pour préparer la liste de courses.');return}
 const options=line(root)
 select(options,[...shops,'Répartir au moins cher'],p.shop||0,v=>load(a=>{a.shop=v}),'Enseigne')
 select(options,tiers,p.tier??1,v=>load(a=>{a.tier=v;a.tiers={}}),'Gamme pour tout le panier')
 check(options,'Simuler −5 % BoursoBank',p.discount,v=>load(a=>a.discount=v))
 const stats=el(root,'div',null,'mgrid')
 ;[...shops,'Panier choisi'].forEach((s,i)=>{const c=el(stats,'article',null,i===2?'picked':'');el(c,'small',s);el(c,'h2','≈ '+net(i===2?undefined:i));if(p.discount)el(c,'small',money(total(i===2?undefined:i))+' avant remise')})
 el(root,'p','Les références enregistrées utilisent le prix relevé. Les autres prix sont estimés par paquet. Saisis les prix du drive pour affiner la comparaison. À égalité, la répartition privilégie Auchan. Les articles cochés restent inclus, ceux déjà en stock sont déduits.')
 el(root,'small','Prix mini · premier prix   /   Intermédiaire · marque du distributeur   /   Qualité · bio ou label selon disponibilité. Changer la gamme globale réinitialise les choix individuels.')
 const drive=el(root,'article',null,'picked')
 el(drive,'h2','Préparer mes Drives')
 const ready=document.documentElement.dataset.maisonDrive==='2'
 const send=items.filter(a=>!a.skip&&!a.done).map(({name,q,k,count,tier})=>({k,name,q,unit:unit(k),tier,count}))
 if(!ready){
 el(drive,'p','Sur Chrome pour ordinateur, décompresse le ZIP puis ouvre chrome://extensions. Active le mode développeur, charge le dossier non empaqueté et recharge Maison.')
 const dl=el(drive,'a','Télécharger Maison Drive 1.1.0');dl.href='./Maison-Drive.zip?v=1.1.0';dl.download='Maison-Drive.zip'
 }else if(send.length){
 el(drive,'p','Recherche les articles restants, puis enregistre ta sélection ici. Aucun ajout automatique.')
 const actions=line(drive)
 ;[...shops,'Optimiser sur les deux Drives'].forEach((label,mode)=>{
 const token=crypto.randomUUID()
 const b=btn(actions,label,()=>{pending={token,version:row.version}},mode===2)
 b.dataset.course=JSON.stringify({mode,token,shops,items:send,discount:!!p.discount})
 })
 }else el(drive,'p','Tous les ingrédients sont cochés ou déjà en stock.')
 const links=line(root)
 shops.forEach((s,i)=>{const a=el(links,'a',s);a.href=['https://www.auchan.fr/magasins/drive/auchan-drive-villebon/s-977','https://www.carrefour.fr/magasin/massy'][i];a.target='_blank';a.rel='noopener noreferrer'})
 const panel=el(root,'article',null,'picked');panel.id='driveList'
 const active=items.filter(i=>!i.skip),doneCount=active.filter(i=>i.done).length
 el(panel,'h2','Ma liste de courses')
 el(panel,'strong',doneCount+' / '+active.length+' ajoutés au panier · '+(active.length-doneCount)+' à faire')
 const bar=el(panel,'progress');bar.max=active.length||1;bar.value=doneCount;bar.style.width='100%'
 el(panel,'small','Ouvre la fiche, ajoute le produit sur le Drive puis reviens cocher « Ajouté au panier ». Les coches sont partagées. Décocher ne retire rien du Drive.')
 const group=i=>i.skip?2:i.done?1:0
 for(const {k,name,shop,tier,count,size,cost,q,skip,done} of items.sort((a,b)=>group(a)-group(b)||(ref(a)?.s??a.shop)-(ref(b)?.s??b.shop))){
 const r=ref({k,q})
 const box=el(root,'article',null,skip||done?'dim':'')
 const l=line(box),set=(key,v)=>load(a=>{a[key]??={};a[key][k]=v})
 el(l,'strong',name+' · '+q+unit(k))
 if(!skip){
 if(r){
 const a=el(box,'a',r.title+' ↗');a.href=driveURL(r);a.target='_blank';a.rel='noopener noreferrer'
 el(box,'span',shops[r.s]+' · '+r.qty+' × '+money(r.price/100)+' · '+money(r.qty*r.price/100)+' au relevé')
 }else{
 const searches=line(box)
 shops.forEach((v,i)=>{const a=el(searches,'a','Chercher chez '+v+' ↗');a.href=(i?'https://www.carrefour.fr/s?q=':'https://www.auchan.fr/recherche?text=')+encodeURIComponent(name);a.target='_blank';a.rel='noopener noreferrer'})
 el(box,'small','Estimation · '+count+' × '+size+unit(k)+' · '+money(count*cost[shop]))
 }
 check(box,done?'Ajouté au panier ✓':'Ajouté au panier',done,v=>set('done',v))
 }
 const sub=line(box)
 if(!done)check(sub,'Déjà en stock',skip,v=>set('stock',v))
 select(sub,tiers,tier,v=>set('tiers',v),'Gamme pour '+name)
 const d=el(box,'details');d.id='item'+k;el(d,'summary','Chercher et ajuster les prix')
 shops.forEach((s,i)=>{
 const r=line(d),a=el(r,'a',s+' ↗')
 const query=name.replace(' égouttés','')+(tier===2?' bio':tier===1?(i?' Carrefour':' Auchan'):'')
 a.href=(i?'https://www.carrefour.fr/s?q=':'https://www.auchan.fr/recherche?text=')+encodeURIComponent(query);a.target='_blank';a.rel='noopener noreferrer'
 const key=[i,k,tier],price=p.prices?.[key]
 el(r,'span',(price==null?'Estimé':'Saisi')+' · '+money(cost[i])+' / '+size+unit(k))
 const input=el(r,'input');input.type='number';input.inputMode='decimal';input.min='0.01';input.step='0.01';input.placeholder='Prix €';input.value=price??'';input.setAttribute('aria-label','Prix du paquet chez '+s)
 btn(r,'Valider',()=>{if(input.reportValidity())load(a=>{a.prices??={};if(input.value)a.prices[key]=+input.value;else delete a.prices[key]})})
 })
 }
 btn(root,'Terminer les courses',()=>{if(confirm('Vider les repas et les coches pour vous deux ? Les prix saisis seront conservés.'))load(a=>{a.plan={};a.done={};a.stock={};a.refs={}})})
 }
 return id=>{if(id===user)return;pending=null;user=id;token++;busy=false;root.inert=false;row=null;tab=filter=0;root.replaceChildren();if(id){el(root,'p','Chargement du panier partagé…');load()}}
}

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
 nodigits:'Compte reçu sans fin d’IBAN ni numéro de compte reconnaissable. Le test s’arrête avant la lecture du solde.',
 metadata:'Impossible de récupérer les identifiants complémentaires auprès d’Enable Banking. Réessaie plus tard.',
 empty:'Aucun compte transmis. Vérifie les comptes liés à Maison dans Enable Banking.',
 ambiguous:'Les identifiants visibles sont identiques. Impossible de distinguer les comptes. Vérifie les comptes liés dans Enable Banking.',
 selection:'La sélection du compte est invalide. Relance le test.',
 invalid:'Impossible de vérifier le compte et son IBAN. Le test a été interrompu.',
 missing:'Configuration bancaire incomplète.',pem:'Clé de signature indisponible.',
 bank:'BoursoBank est indisponible pour le moment.',redirect:'L’adresse de retour est à vérifier.',
 http429:'Limite de consultation atteinte. Réessaie plus tard.',
 http401:'Autorisation refusée ou expirée.',http403:'Accès refusé par le service bancaire.'
}
export function bankScreen(root,invoke){
 let owner,active,seq=0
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
 button('Revenir au test',()=>run('status'),false)
 }
 async function run(action,choice){
 const n=++seq
 clear()
 put('p',action==='read'?'Consultation ponctuelle en cours…':'Vérification de la connexion…').role='status'
 try{
 if(action==='start')sessionStorage.setItem(key,crypto.randomUUID())
 const nonce=sessionStorage.getItem(key)
 if(!nonce&&!['status','error'].includes(action))throw Error('expired')
 if(action==='error')throw Error('return')
 const {data:d,error}=await invoke({action,nonce,choice})
 if(n!==seq)return
 if(error||!d)throw Error('service')
 if(d.error)throw Error(d.error)
 clear()
 if(d.restricted){put('p','Ce test est réservé au membre du foyer qui a configuré la connexion.');return}
 if(action==='status'){
 put('h2','Tester la connexion')
 put('p','Autorise la consultation chez BoursoBank. Si la banque propose une sélection, limite-la au compte joint. Au retour, choisis le compte dans Maison en vérifiant les derniers caractères indiqués sur ton RIB.')
 put('p','Ce test est personnel. Maison ne conserve aucun historique de tes opérations. Aucun paiement ni suivi automatique ne sera lancé.')
 button('Autoriser la consultation',()=>run('start'))
 }else if(action==='start'){
 const url=new URL(d.url)
 if(!validBankLink(url.href))throw Error('authlink')
 put('p','Redirection vers Enable Banking…')
 location.assign(url.href)
 }else if(action==='exchange'){
 if(!Array.isArray(d.choices)||!d.choices.length)throw Error('empty')
 put('h2','Quel est le compte joint ?')
 put('p','Compare la fin de l’IBAN, du RIB complet ou du numéro de compte avec la rubrique correspondante de ton RIB BoursoBank. Maison consultera uniquement le compte que tu confirmes.')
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
 const confirm=button('Confirmer le compte et lancer le test',()=>{if(select.value)return run('read',select.value)})
 confirm.disabled=true
 select.onchange=()=>{
 const item=d.choices.find(x=>x.choice===select.value)
 confirm.disabled=!item
 confirm.textContent=item?'Consulter le compte •••• '+item.ending:'Confirmer le compte et lancer le test'
 }
 button('Annuler et fermer la session',()=>run('cancel'),false)
 }else{
 if(action==='read'){
 put('h2',d.balance==null?'Solde indisponible':d.balance.toLocaleString('fr-FR',{style:'currency',currency:'EUR'}))
 put('p',d.type==='CLAV'?'Solde disponible':d.type==='CLBD'?'Solde comptabilisé':'Solde communiqué par la banque')
 put('p',d.operations==null?'Lecture des opérations indisponible.':(d.more?'Au moins ':'')+d.operations+' opération(s) reçue(s) sur les 7 derniers jours, aujourd’hui inclus (UTC).')
 }
 put('small',d.closed?'Session Enable Banking fermée.':'Fermeture de session non confirmée. Maison a supprimé sa référence de connexion.')
 reset()
 }
 }catch(e){
 if(n!==seq)return
 clear()
 put('p',messages[e.message]||(e.message==='return'?'Autorisation annulée ou retour invalide.':'Connexion impossible pour le moment. Réessaie depuis Maison.')).role='alert'
 reset()
 }
 }
 return (user,hash)=>{
 if(user===owner&&hash===active)return
 owner=user;active=hash;seq++;root.replaceChildren()
 if(!user)return
 const action=hash==='#banque-retour'?'exchange':hash==='#banque-erreur'?'error':'status'
 if(action!=='status'){history.replaceState(null,'','#finances');active='#finances'}
 run(action)
 }
}

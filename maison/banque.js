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
 multiple:'Le service n’a pas renvoyé un compte unique. Sélectionne uniquement le compte joint.',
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
 const b=put('button',label,primary?'solid':'');b.type='button';b.onclick=fn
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
 async function run(action){
 const n=++seq
 clear()
 put('p',action==='read'?'Consultation ponctuelle en cours…':'Vérification de la connexion…').role='status'
 try{
 if(action==='start')sessionStorage.setItem(key,crypto.randomUUID())
 const nonce=sessionStorage.getItem(key)
 if(!nonce&&!['status','error'].includes(action))throw Error('expired')
 if(action==='error')throw Error('return')
 const {data:d,error}=await invoke({action,nonce})
 if(n!==seq)return
 if(error||!d)throw Error('service')
 if(d.error)throw Error(d.error)
 clear()
 if(d.restricted){put('p','Ce test est réservé au membre du foyer qui a configuré la connexion.');return}
 if(action==='status'){
 put('h2','Tester la connexion')
 put('p','Sélectionne uniquement le compte joint sur la page de ta banque. De retour ici, vérifie la fin de l’IBAN avant de consulter le solde et le nombre d’opérations récentes.')
 put('p','Ce test est personnel. Maison ne conserve aucun historique de tes opérations. Aucun paiement ni suivi automatique ne sera lancé.')
 button('Autoriser la consultation',()=>run('start'))
 }else if(action==='start'){
 const url=new URL(d.url)
 if(!validBankLink(url.href))throw Error('authlink')
 put('p','Redirection vers Enable Banking…')
 location.assign(url.href)
 }else if(action==='exchange'){
 if(!/^[a-z0-9]{4}$/i.test(d.ending))throw Error('invalid')
 put('h2','IBAN se terminant par '+d.ending)
 put('p','Vérifie ces quatre caractères dans BoursoBank. En cas de doute, annule la consultation.')
 button('C’est le compte joint · Lancer le test',()=>run('read'))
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

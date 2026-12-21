// Compagnon — Rappels quotidiens par le compte Google qui installe ce script.
// Projet Apps Script PRIVÉ. Renseigner les propriétés du script avant l'installation.
// Aucun compte de service Supabase ni clé service_role.

const PAGE_URL = 'https://adriendoespostrock.github.io/suivi-chien/';
const ZONE = 'Europe/Paris';
const NAMES = {drontal:'Drontal',simparica:'Simparica'};

function configuration_() {
  const props = PropertiesService.getScriptProperties();
  const url = (props.getProperty('SUPABASE_URL') || '').replace(/\/$/,'');
  const key = props.getProperty('SUPABASE_PUBLIC_KEY') || '';
  const token = props.getProperty('REMINDER_TOKEN') || '';
  const recipients = [...new Set((props.getProperty('RECIPIENTS') || '').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean))];
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !key || !/^[a-f0-9]{64}$/.test(token) || recipients.length !== 2 ||
      recipients.some(s => !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(s))) {
    throw new Error('Vérifier SUPABASE_URL, SUPABASE_PUBLIC_KEY, REMINDER_TOKEN et RECIPIENTS (deux e-mails séparés par une virgule).');
  }
  return {props,url,key,token,recipients};
}
function due_(cfg) {
  const response = UrlFetchApp.fetch(cfg.url+'/rest/v1/rpc/dog_med_reminder_status',{
    method:'post',contentType:'application/json',
    headers:{apikey:cfg.key},payload:JSON.stringify({p_token:cfg.token}),muteHttpExceptions:true
  });
  const code=response.getResponseCode();
  if (code!==200) throw new Error('Vérification Supabase impossible (HTTP '+code+'). Aucun rappel envoyé.');
  const result=JSON.parse(response.getContentText());
  if(!Array.isArray(result))throw new Error('Réponse Supabase inattendue.');
  return result.filter(r=>Object.prototype.hasOwnProperty.call(NAMES,r.medication));
}
function fr_(date) {
  if(!date)return '';
  const p=date.split('-'); return p[2]+'/'+p[1]+'/'+p[0];
}
function verifierEtRappeler() {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(20000))return;
  try {
    const cfg=configuration_(), today=Utilities.formatDate(new Date(),ZONE,'yyyy-MM-dd');
    const due=due_(cfg);
    if(!due.length){console.log('Aucune échéance à rappeler.');return}
    const lines=due.map(r=>r.due_on
      ? '• '+NAMES[r.medication]+' : échéance prévue le '+fr_(r.due_on)+' (dernière prise consignée : '+fr_(r.last_taken)+').'
      : '• '+NAMES[r.medication]+' : aucune date de prise renseignée. À vérifier et consigner.');
    const body='Bonjour,\n\nVoici les échéances qui restent à vérifier dans Compagnon :\n\n'+lines.join('\n')+
      '\n\nVérifiez ensemble les prises réellement données avant toute nouvelle administration, puis consignez la date dans le carnet :\n'+PAGE_URL+'\n\nCe rappel reflète uniquement les dates enregistrées dans le carnet.';
    for(let i=0;i<cfg.recipients.length;i++){
      const to=cfg.recipients[i],mark='LAST_SENT_'+i;
      if(cfg.props.getProperty(mark)===today)continue;
      MailApp.sendEmail({to,subject:'Compagnon — Échéance de traitement à vérifier',body,name:'Compagnon'});
      cfg.props.setProperty(mark,today);
    }
    console.log('Vérification terminée.');
  }finally{lock.releaseLock()}
}
// À lancer manuellement une seule fois après configuration. Ne crée pas de doublon.
function installerRappel() {
  const cfg=configuration_();
  due_(cfg); // vérifie l'accès avant de planifier
  for(const trigger of ScriptApp.getProjectTriggers()){
    if(trigger.getHandlerFunction()==='verifierEtRappeler')ScriptApp.deleteTrigger(trigger);
  }
  ScriptApp.newTrigger('verifierEtRappeler').timeBased().everyDays(1).atHour(9).inTimezone(ZONE).create();
  console.log('Rappel installé chaque matin, entre 9 h et 10 h environ (heure de Paris).');
}
// Test de connexion sans envoi et sans création de déclencheur.
function testerConnexion() {
  const due=due_(configuration_());
  console.log('Connexion réussie. Nombre de traitements à vérifier : '+due.length);
}
// Test volontaire : un e-mail de test à chacun, sans modifier l'historique.
function testerEmail() {
  const cfg=configuration_();
  for(const to of cfg.recipients) MailApp.sendEmail({to,subject:'Compagnon — Test des rappels',body:'Le système d’e-mails de Compagnon est opérationnel.\n'+PAGE_URL,name:'Compagnon'});
}

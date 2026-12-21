export const MEDS = [
  {id:'drontal', name:'Drontal', months:3, interval:'Tous les 3 mois', icon:'D'},
  {id:'simparica', name:'Simparica', months:1, interval:'Tous les mois', icon:'S'}
];
function ymd(d){return d.toISOString().slice(0,10)}
function toDate(value){return new Date(value+'T00:00:00Z')}
export function todayParis(now=new Date()){
  const parts=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris', year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(now);
  const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;
}
export function plusMonths(value,months){
  const d=toDate(value), day=d.getUTCDate();
  const first=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+months,1));
  const last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
  first.setUTCDate(Math.min(day,last));return ymd(first);
}
export function daysBetween(a,b){return Math.round((toDate(b)-toDate(a))/86400000)}
export function formatDate(v){if(!v)return '—';return new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(toDate(v))}
export function dueInfo(latest,med,today=todayParis()){
  if(!latest)return {label:'À renseigner',cls:'pending',date:null,caption:'Consignez une première date.',progress:0};
  const date=plusMonths(latest.taken_on,med.months),delta=daysBetween(today,date);
  const progress=Math.max(0,Math.min(100, daysBetween(latest.taken_on,today)/daysBetween(latest.taken_on,date)*100));
  if(delta<0)return {date,delta,progress,label:'En retard',cls:'overdue',caption:Math.abs(delta)+' jour'+(delta===-1?'':'s')+' de retard'};
  if(delta===0)return {date,delta,progress,label:'Aujourd’hui',cls:'soon',caption:'Échéance prévue aujourd’hui'};
  return {date,delta,progress,label:delta<=7?'À venir':'À jour',cls:delta<=7?'soon':'ok',caption:'Dans '+delta+' jour'+(delta===1?'':'s')};
}

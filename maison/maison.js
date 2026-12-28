import { SUPABASE_URL, SUPABASE_PUBLIC_KEY } from '../suivi-chien/config.js?v=2';
import { MEDS, dueInfo, formatDate } from '../suivi-chien/dates.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
let db, current = null, version = 0, calendars = [], selection = 'all';
let tracker;
const googleAgenda = 'https://calendar.google.com/calendar/';
let useDefaultAccount = false;
let reloadAfterGoogle = false;
function resetAgendaLinks() {
  $('open').href = googleAgenda;
  $('openBoth').hidden = true;
  $('openBoth').removeAttribute('href');
  $('useDefault').hidden = true;
  useDefaultAccount = false;
  reloadAfterGoogle = false;
}
function route() {
  const jobs = !!current && location.hash === '#candidatures';
  $('sections').hidden = !current;
  $('home').hidden = !current || jobs;
  $('jobs').hidden = !jobs;
  document.title = jobs ? 'Candidatures · Maison' : 'Maison';
  for (const link of $('sections').children) {
    if ((link.hash === '#candidatures') === jobs) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  if (!jobs) { tracker?.clear(); return; }
  const owner = current.id;
  import('./candidatures.js').then(({createTracker}) => {
    if (owner !== current?.id || $('jobs').hidden) return;
    tracker ??= createTracker(db);
    tracker.start(owner);
  }).catch(() => { $('jobNotice').textContent = 'Suivi indisponible. Recharge la page.'; });
}
window.addEventListener('hashchange', route);
const paris = {timeZone:'Europe/Paris'};
function clearHome() {
  current = null;
  route();
  calendars = [];
  selection = 'all';
  $('home').hidden = true;
  $('warning').hidden = true;
  $('portrait').hidden = true;
  $('portrait').removeAttribute('src');
  $('mode').value = 'AGENDA';
  resetAgendaLinks();
  $('agenda').querySelector('details').open = false;
  for (const id of ['viewer','filters','meds','greeting','today']) $(id).replaceChildren();
}
function lock(message = '', signedIn = false) {
  ++version;
  clearHome();
  $('gate').hidden = false;
  $('private').hidden = signedIn;
  $('logout').hidden = !signedIn;
  $('login').hidden = signedIn;
  $('password').value = '';
  $('message').textContent = message;
  $('retry').hidden = !signedIn;
}

function agendaUrl(filter, account) {
  const url = new URL('embed',googleAgenda);
  const params = new URLSearchParams({
    mode:$('mode').value, hl:'fr', ctz:'Europe/Paris', wkst:'2', showTitle:'0',
    showCalendars:'0', showTabs:'0', showPrint:'0', showTz:'0', showNav:'1', showDate:'1'
  });
  if (account) params.set('authuser',account);
  calendars.forEach(({calendar_id,member_id},index) => {
    if (filter !== 'all' && member_id !== filter) return;
    params.append('src',calendar_id);
    params.append('color',index === 0 ? '#4285DE' : '#E78439');
  });
  url.search = params.toString();
  return url.href;
}
function renderAgenda() {
  if (!current || !calendars.length) return;
  // The account opening the view stays the same when switching calendars.
  const account = useDefaultAccount ? null : calendars.find(c => c.member_id === current.id)?.calendar_id;
  const direct = new URL(googleAgenda);
  if (account) direct.searchParams.set('authuser',account);
  $('open').href = direct.href;
  $('openBoth').href = agendaUrl('all',account);
  $('openBoth').hidden = false;
  $('useDefault').hidden = false;
  $('useDefault').setAttribute('aria-pressed',String(useDefaultAccount));
  $('useDefault').textContent = useDefaultAccount ? 'Revenir au compte associé à Maison' : 'Essayer le compte Google par défaut';
  const frame = el('iframe');
  frame.title = 'Google Agenda du foyer';
  frame.referrerPolicy = 'no-referrer';
  frame.src = agendaUrl(selection,account);
  $('viewer').replaceChildren(frame);
  for (const button of $('filters').children) {
    button.setAttribute('aria-pressed',String(button.value === selection));
  }
}
async function loadCalendars(members, token) {
  try {
    const { data, error } = await db.rpc('maison_calendars');
    if (token !== version) return;
    if (error || data?.length !== 2 || !data.every(c => c.calendar_id && members.has(c.member_id))) throw Error();
    calendars = data.slice().sort((a,b) => members.get(a.member_id).localeCompare(members.get(b.member_id),'fr'));
    if (!calendars.some(c => c.member_id === selection)) selection = 'all';
    const items = [['all','Ensemble'],...calendars.map(c => [c.member_id,members.get(c.member_id)])];
    $('filters').replaceChildren(...items.map(([id,label]) => {
      const button = el('button',label);
      button.value = id;
      button.onclick = () => {selection = id; renderAgenda()};
      return button;
    }));
    renderAgenda();
  } catch {
    if (token !== version) return;
    calendars = [];
    $('filters').replaceChildren();
    $('viewer').replaceChildren(el('p','Agendas indisponibles. Utilise le bouton d’actualisation pour réessayer.'));
    resetAgendaLinks();
  }
}

function medicationCard({med,last,due}) {
  const section = el('div',undefined,'dose');
  const row = el('div',undefined,'row');
  const badge = due.delta > 0 ? due.caption : due.label;
  row.append(el('strong',med.name),el('span',badge,'badge '+due.cls));
  const short = date => new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',timeZone:'UTC'})
    .format(new Date(date+'T00:00:00Z'));
  const date = el('div',due.date ? short(due.date) : 'Aucune prise','date');
  if (due.date) date.title = formatDate(due.date);
  section.append(row,date,el('p',last ? 'Dernière prise le '+formatDate(last.taken_on) : 'À compléter dans le carnet'));
  return section;
}
async function loadMeds(token) {
  try {
    const doses = await Promise.all(MEDS.map(async med => {
      const {data,error} = await db.from('dog_med_doses').select('taken_on')
        .eq('medication',med.id).order('taken_on',{ascending:false}).limit(1);
      if (error) throw error;
      return {med,last:data[0],due:dueInfo(data[0],med)};
    }));
    if (token !== version) return;
    doses.sort((a,b) => (a.due.delta ?? Infinity) - (b.due.delta ?? Infinity));
    $('meds').replaceChildren(...doses.map(medicationCard));
  } catch {
    if (token === version) $('meds').replaceChildren(el('p','Échéances indisponibles. Consulte le carnet pour vérifier les prises.','problem'));
  }
}
async function enter(user, force = false) {
  if (!user) return lock();
  const token = ++version;
  if (current?.id !== user.id) clearHome();
  $('logout').hidden = false;
  $('private').hidden = true;
  $('login').hidden = true;
  $('message').textContent = 'Vérification de l’accès…';
  try {
    const {data,error} = await db.from('dog_med_members').select('user_id,display_name');
    if (token !== version) return;
    if (error) throw error;
    const members = new Map(data.map(m => [m.user_id,m.display_name]));
    if (!members.has(user.id)) return lock('Ce compte ne fait pas partie du foyer.',true);
    current = {id:user.id,members};
    $('gate').hidden = true;
    route();
    $('warning').hidden = true;
    $('email').value = '';
    $('password').value = '';
    const now = new Date();
    const hour = Number(new Intl.DateTimeFormat('fr-FR',{...paris,hour:'2-digit',hourCycle:'h23'}).format(now));
    $('today').textContent = now.toLocaleDateString('fr-FR',{...paris,dateStyle:'full'});
    $('greeting').textContent = (hour >= 18 ? 'Bonsoir ' : 'Bonjour ')+members.get(user.id)+' !';
    $('portrait').src = '../suivi-chien/icon-192.png';
    $('portrait').hidden = false;
    if (force || !calendars.length) loadCalendars(members,token);
    loadMeds(token);
  } catch {
    if (token === version) lock('Impossible de vérifier l’accès. Vérifie ta connexion et réessaie.',true);
  }
}
$('mode').onchange = renderAgenda;
$('useDefault').onclick = () => {
  useDefaultAccount = !useDefaultAccount;
  renderAgenda();
};
for (const id of ['open','openBoth']) {
  $(id).addEventListener('click',() => {reloadAfterGoogle = true;});
}
$('refresh').onclick = () => {if (current) loadCalendars(current.members,version)};
$('retry').onclick = () => location.reload();
$('login').onsubmit = async event => {
  event.preventDefault();
  if (!db || $('submit').disabled) return;
  $('submit').disabled = true;
  $('message').textContent = 'Connexion…';
  try {
    const {data,error} = await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});
    if (error) throw error;
    await enter(data.user);
  } catch {
    lock('Connexion impossible. Vérifie ton adresse e-mail et ton mot de passe.');
  } finally { $('submit').disabled = false; }
};
let leaving = false;
$('logout').onclick = async () => {
  leaving = true;
  lock('Déconnexion…',true);
  $('logout').disabled = true;
  try {
    const {error} = await db.auth.signOut({scope:'local'});
    if (error) throw error;
    lock();
  } catch {
    lock('La déconnexion n’a pas abouti. Reconnecte cet appareil à Internet et réessaie.',true);
  } finally {
    leaving = false;
    $('logout').disabled = false;
  }
};
async function restore(force = false) {
  if (!db || leaving) return;
  const token = version;
  try {
    const {data,error} = await db.auth.getSession();
    if (token !== version || leaving) return;
    if (error) throw error;
    await enter(data.session?.user,force);
  } catch {
    if (token === version) lock('Session indisponible. Reconnecte-toi.');
  }
}
async function init() {
  try {
    const {createClient} = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
    db = createClient(SUPABASE_URL,SUPABASE_PUBLIC_KEY,{auth:{
      storageKey:'compagnon-suivi-chien-auth',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false
    }});
    db.auth.onAuthStateChange((event,session) => {
      if (event === 'SIGNED_OUT') lock();
      if (event === 'SIGNED_IN' && session?.user) setTimeout(() => {
        if (!leaving && !$('submit').disabled && session.user.id !== current?.id) restore();
      },0);
    });
    await restore();
  } catch {
    $('message').textContent = 'Service indisponible. Vérifie ta connexion et réessaie.';
    $('retry').hidden = false;
  }
}
document.addEventListener('visibilitychange',() => {
  if (!document.hidden && (current || !$('logout').hidden)) {
    const refresh = reloadAfterGoogle;
    reloadAfterGoogle = false;
    restore(refresh);
  }
});
window.addEventListener('pagehide',() => { ++version; clearHome(); });
window.addEventListener('pageshow',e => { if(e.persisted) restore(true); });
window.addEventListener('online',() => {if (current) restore(true)});
setInterval(() => {if (!document.hidden && current) restore()},60000);
init();

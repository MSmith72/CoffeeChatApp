/* ============================================================
   Coffee Chat — store.js
   Data layer for the whole app. Everything persists through
   Claude's artifact storage (window.storage) so profiles, logins
   and messages survive closing the tab. If window.storage isn't
   present (e.g. opening the file outside Claude.ai), it quietly
   falls back to an in-memory store for that page load so the UI
   still works while you're testing.
   ============================================================ */

const _memory = { personal: new Map(), shared: new Map() };

function _storageAvailable(){
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch (e) {
    return false;
  }
}

async function _get(key, shared = false) {
  if (window.storage) {
    try {
      const res = await window.storage.get(key, shared);
      return res ? res.value : null;
    } catch (e) {
      return null;
    }
  }
  if (_storageAvailable()) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw !== null ? raw : null;
    } catch (e) {
      return null;
    }
  }
  const bucket = shared ? _memory.shared : _memory.personal;
  return bucket.has(key) ? bucket.get(key) : null;
}

async function _set(key, value, shared = false) {
  if (window.storage) {
    try { await window.storage.set(key, value, shared); return; }
    catch (e) { /* fall through */ }
  }
  if (_storageAvailable()) {
    try {
      window.localStorage.setItem(key, value);
      return;
    } catch (e) { /* fall through */ }
  }
  const bucket = shared ? _memory.shared : _memory.personal;
  bucket.set(key, value);
}

async function _del(key, shared = false) {
  if (window.storage) {
    try { await window.storage.delete(key, shared); return; }
    catch (e) { /* ignore */ }
  }
  if (_storageAvailable()) {
    try {
      window.localStorage.removeItem(key);
      return;
    } catch (e) { /* ignore */ }
  }
  const bucket = shared ? _memory.shared : _memory.personal;
  bucket.delete(key);
}

async function _list(prefix, shared = false) {
  if (window.storage) {
    try {
      const res = await window.storage.list(prefix, shared);
      return res ? res.keys : [];
    } catch (e) { return []; }
  }
  if (_storageAvailable()) {
    try {
      return Object.keys(window.localStorage)
        .filter(k => !prefix || k.startsWith(prefix));
    } catch (e) { return []; }
  }
  const bucket = shared ? _memory.shared : _memory.personal;
  return Array.from(bucket.keys()).filter(k => !prefix || k.startsWith(prefix));
}

function normEmail(e){ return (e || '').trim().toLowerCase(); }
function initials(name, email){
  const src = (name || email || '?').trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0,2).toUpperCase();
}
function timeAgo(ts){
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s/60); if (m < 60) return `${m}m ago`;
  const h = Math.floor(m/60); if (h < 24) return `${h}h ago`;
  const d = Math.floor(h/24); if (d < 7) return `${d}d ago`;
  return new Date(ts).toLocaleDateString();
}
function escapeHtml(str){
  return (str || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

let pendingProfilePicture = null;

function renderAvatar(user, inlineStyles = '') {
  if (user && user.profilePicture) {
    return `<img src="${escapeHtml(user.profilePicture)}" alt="${escapeHtml(user.name || '')}" class="avatar-img" style="${inlineStyles}">`;
  }
  const fallbackName = (user && (user.name || user.email)) ? user.name || user.email : '';
  return `<div class="mentor-avatar" style="${inlineStyles}">${initials(fallbackName)}</div>`;
}

function bindProfilePictureUpload(inputId = 'profile-pic-upload', previewContainerId = 'avatar-preview-container') {
  const input = document.getElementById(inputId);
  const preview = document.getElementById(previewContainerId);
  if (!input || !preview) return;

  input.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(event) {
      pendingProfilePicture = event.target.result;
      preview.innerHTML = `<img src="${pendingProfilePicture}" class="avatar-img" style="width:80px;height:80px;">`;
    };
    reader.readAsDataURL(file);
  });
}

/* ---------------- Users ---------------- */
async function getUser(email){
  const raw = await _get(`users:${normEmail(email)}`, true);
  return raw ? JSON.parse(raw) : null;
}
async function saveUser(user){
  user.email = normEmail(user.email);
  await _set(`users:${user.email}`, JSON.stringify(user), true);
}
async function deleteUser(email){
  await _del(`users:${normEmail(email)}`, true);
}
async function listUsers(roleFilter){
  const keys = await _list('users:', true);
  const out = [];
  for (const k of keys){
    const raw = await _get(k, true);
    if (!raw) continue;
    const u = JSON.parse(raw);
    if (!roleFilter || u.role === roleFilter) out.push(u);
  }
  return out.sort((a,b) => (a.name||'').localeCompare(b.name||''));
}

/* ---------------- Admins ---------------- */
async function getAdmin(email){
  const raw = await _get(`admins:${normEmail(email)}`, true);
  return raw ? JSON.parse(raw) : null;
}
async function saveAdmin(admin){
  admin.email = normEmail(admin.email);
  await _set(`admins:${admin.email}`, JSON.stringify(admin), true);
}

/* ---------------- Session (current browser tab) ---------------- */
async function setSession(email, role){
  const value = JSON.stringify({ email: normEmail(email), role });
  let storedInSessionStorage = false;
  try {
    window.sessionStorage.setItem('session:current', value);
    storedInSessionStorage = true;
  } catch (e) {
    _memory.personal.set('session:current', value);
  }
  // Remove sessions created by older versions that persisted across browser restarts.
  if (storedInSessionStorage) await _del('session:current', false);
}
async function getSession(){
  let raw = null;
  try {
    raw = window.sessionStorage.getItem('session:current');
  } catch (e) {
    raw = _memory.personal.get('session:current') || null;
  }
  if (!raw) await _del('session:current', false);
  return raw ? JSON.parse(raw) : null;
}
async function clearSession(){
  try {
    window.sessionStorage.removeItem('session:current');
  } catch (e) {
    _memory.personal.delete('session:current');
  }
  await _del('session:current', false);
}

/* ---------------- Messages ---------------- */
function convoId(a, b){ return [normEmail(a), normEmail(b)].sort().join('__'); }

async function getBlockedUsers(blockerEmail){
  const raw = await _get(`blocks:${normEmail(blockerEmail)}`, true);
  return raw ? JSON.parse(raw) : [];
}

async function isBlocked(blockerEmail, blockedEmail){
  const blocked = await getBlockedUsers(blockerEmail);
  return blocked.includes(normEmail(blockedEmail));
}

async function blockUser(blockerEmail, blockedEmail){
  const blocker = normEmail(blockerEmail);
  const blocked = normEmail(blockedEmail);
  const users = await getBlockedUsers(blocker);
  if (!users.includes(blocked)) users.push(blocked);
  await _set(`blocks:${blocker}`, JSON.stringify(users), true);
}

async function unblockUser(blockerEmail, blockedEmail){
  const blocker = normEmail(blockerEmail);
  const blocked = normEmail(blockedEmail);
  const users = (await getBlockedUsers(blocker)).filter(email => email !== blocked);
  await _set(`blocks:${blocker}`, JSON.stringify(users), true);
}

async function sendMessage(from, to, text){
  if (await isBlocked(to, from)){
    throw new Error('BLOCKED_RECIPIENT');
  }
  const key = `messages:${convoId(from, to)}`;
  const raw = await _get(key, true);
  const list = raw ? JSON.parse(raw) : [];
  list.push({ from: normEmail(from), to: normEmail(to), text, ts: Date.now() });
  await _set(key, JSON.stringify(list), true);
}

async function getConversation(a, b){
  const raw = await _get(`messages:${convoId(a,b)}`, true);
  return raw ? JSON.parse(raw) : [];
}

async function listConversationsFor(email, includeBlocked = false){
  const me = normEmail(email);
  const blockedUsers = await getBlockedUsers(me);
  const keys = await _list('messages:', true);
  const mine = keys.filter(k => k.replace('messages:','').split('__').includes(me));
  const convos = [];
  for (const k of mine){
    const raw = await _get(k, true);
    const list = raw ? JSON.parse(raw) : [];
    if (!list.length) continue;
    const parts = k.replace('messages:','').split('__');
    const other = parts.find(p => p !== me);
    const hidden = blockedUsers.includes(other);
    if (hidden && !includeBlocked) continue;
    const last = list[list.length - 1];
    convos.push({ other, last, count: list.length, unread: false, hidden });
  }
  convos.sort((a,b) => b.last.ts - a.last.ts);
  return convos;
}

/* ---------------- Reports ---------------- */
async function fileReport(report){
  const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2,7);
  const full = { id, status: 'open', ts: Date.now(), ...report };
  await _set(`reports:${id}`, JSON.stringify(full), true);
  return full;
}
async function listReports(){
  const keys = await _list('reports:', true);
  const out = [];
  for (const k of keys){
    const raw = await _get(k, true);
    if (raw) out.push(JSON.parse(raw));
  }
  return out.sort((a,b) => b.ts - a.ts);
}
async function updateReport(id, patch){
  const raw = await _get(`reports:${id}`, true);
  if (!raw) return;
  const rep = { ...JSON.parse(raw), ...patch };
  await _set(`reports:${id}`, JSON.stringify(rep), true);
}

/* ---------------- Admin manual matches ---------------- */
async function createMatch(studentEmail, mentorEmail, note){
  const id = 'm' + Date.now().toString(36);
  const match = { id, student: normEmail(studentEmail), mentor: normEmail(mentorEmail), note: note || '', ts: Date.now() };
  await _set(`matches:${id}`, JSON.stringify(match), true);
  return match;
}
async function listMatches(){
  const keys = await _list('matches:', true);
  const out = [];
  for (const k of keys){
    const raw = await _get(k, true);
    if (raw) out.push(JSON.parse(raw));
  }
  return out.sort((a,b) => b.ts - a.ts);
}
async function listMatchesFor(email){
  const me = normEmail(email);
  const all = await listMatches();
  return all.filter(m => m.student === me || m.mentor === me);
}
async function deleteMatch(id){
  await _del(`matches:${id}`, true);
}

/* ---------------- First-run demo seed ----------------
   Populates a handful of mentors + one admin account so the app
   is explorable immediately. Only runs if no users exist yet. */
async function seedIfEmpty(){
  const existing = await _list('users:', true);
  if (existing.length > 0) return;

  const mentors = [
    { name:'Priya Nandakumar', title:'Software Engineer II', company:'Blueharbor Tech', industry:'Technology', major:'Computer Science', college:'UT Austin', years:'3-5', bio:'I build backend systems and love talking through how to break into swe internships without a big-name school on your resume.', career:'Started as a data-entry intern → QA intern → SWE new-grad → SWE II. Learned most of my actual coding on the job.', tags:['software engineering','internships','resume tips','leetcode','imposter syndrome'] },
    { name:'Marcus Ojo', title:'Brand Marketing Manager', company:'Fielding & Co.', industry:'Marketing', major:'Communications', college:'University of Michigan', years:'6-10', bio:'Ex-agency, now in-house. Happy to talk portfolios, informational interviews, and how marketing careers actually branch out.', career:'Agency intern → Jr. copywriter → Brand strategist → Marketing Manager.', tags:['marketing','branding','networking','portfolios','career switch'] },
    { name:'Dana Whitfield', title:'Registered Nurse, ICU', company:'St. Elias Medical Center', industry:'Healthcare', major:'Nursing (BSN)', college:'Ohio State University', years:'3-5', bio:'ICU nurse who remembers exactly how overwhelming nursing school felt. Ask me about clinicals, NCLEX, or burnout.', career:'BSN → Med-surg floor nurse → ICU nurse.', tags:['nursing','healthcare','nclex','work-life balance','grad school'] },
    { name:'Ethan Cole', title:'Product Manager', company:'Northstar Finance', industry:'Product', major:'Economics', college:'UC Berkeley', years:'6-10', bio:'PM in fintech. I did not study CS — happy to talk about non-technical paths into product.', career:'Finance analyst → APM program → PM → Senior PM.', tags:['product management','fintech','career switch','apm programs','interviews'] },
    { name:'Sofia Reyes', title:'Data Scientist', company:'Lumen Analytics', industry:'Technology', major:'Statistics', college:'University of Washington', years:'1-2', bio:'Recent-ish grad in data science. I remember the internship search stress vividly, ask me anything.', career:'Stats major → analytics internship → new-grad data scientist.', tags:['data science','statistics','internships','grad school','python'] },
    { name:'Jordan Blake', title:'Financial Analyst', company:'Carrow Capital Partners', industry:'Finance', major:'Finance', college:'NYU Stern', years:'1-2', bio:'On the buy-side now. Can talk through recruiting timelines, networking coffee chats (the irony), and technical interviews.', career:'Finance internship sophomore year → IB summer analyst → full-time analyst.', tags:['finance','investment banking','networking','technical interviews','recruiting'] }
  ];

  for (const m of mentors){
    const email = m.name.toLowerCase().replace(/[^a-z]+/g,'.') + '@example.com';
    await saveUser({
      email, password:'demo1234', role:'mentor', name:m.name, profileComplete:true, status:'active', warnings:0,
      createdAt: Date.now(),
      title:m.title, company:m.company, industry:m.industry, major:m.major, college:m.college, years:m.years,
      bio:m.bio, career:m.career, tags:m.tags, linkedin:''
    });
  }

  await saveUser({
    email:'you@example.com', password:'demo1234', role:'student', name:'Alex Rivera', profileComplete:true, status:'active', warnings:0,
    createdAt: Date.now(),
    school:'Colorado State University', year:'Junior', major:'Undecided (leaning Business)',
    tags:['product management','marketing','internships'], goals:'Trying to figure out what I actually want to do after graduation — open to a lot of fields.', bio:'Junior exploring career options, big coffee enthusiast (fitting, I know).'
  });

  await saveAdmin({ email:'admin@coffeechat.app', password:'admin123', name:'Site Admin', createdAt: Date.now() });
}
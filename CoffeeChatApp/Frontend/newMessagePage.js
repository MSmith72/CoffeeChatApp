/* ============================================================
   Coffee Chat — new-message.js
   Renders a searchable "pick someone to message" list into any
   modal body element. Shared by dashboard.js (New Message tile)
   and messages.js (+ New Message button on the inbox).
   ============================================================ */

async function renderRecipientPicker(bodyEl, { session, isStudent }, onPicked){
  const recipients = (await listUsers(isStudent ? 'mentor' : 'student'))
    .filter(u => u.status !== 'banned' && u.email !== session.email);

  function rowHtml(u){
    const sub = isStudent
      ? `${escapeHtml(u.title || '')} · ${escapeHtml(u.company || '')}`
      : `${escapeHtml(u.year || '')} · ${escapeHtml(u.major || '')}`;
    return `
      <button type="button" class="pick-list-item" data-email="${escapeHtml(u.email)}">
        <div class="mentor-avatar" style="width:40px;height:40px;font-size:0.85rem;">${initials(u.name)}</div>
        <div>
          <div class="pick-name">${escapeHtml(u.name)}</div>
          <div class="pick-sub">${sub}</div>
        </div>
      </button>`;
  }

  bodyEl.innerHTML = `
    <h3>New message</h3>
    <p class="muted">Pick ${isStudent ? 'a mentor' : 'a student'} to start a conversation with.</p>
    <input type="search" class="pick-search" id="pick-search-input" placeholder="Search by name, ${isStudent ? 'job title, or company' : 'school, or major'}…">
    <div class="pick-list" id="pick-list">${recipients.map(rowHtml).join('') || `<p class="muted">No one to message yet.</p>`}</div>`;

  function wireClicks(){
    bodyEl.querySelectorAll('[data-email]').forEach(btn => {
      btn.addEventListener('click', () => onPicked(btn.dataset.email));
    });
  }
  wireClicks();

  bodyEl.querySelector('#pick-search-input').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    const filtered = recipients.filter(u => {
      const haystack = [u.name, u.title, u.company, u.major, u.school].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(q);
    });
    bodyEl.querySelector('#pick-list').innerHTML = filtered.map(rowHtml).join('') || `<p class="muted">No matches.</p>`;
    wireClicks();
  });
}
(async function(){
  const session = await requireAdmin();
  if (!session) return;
  await renderNav('admin');

  // ---------- tabs ----------
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
      document.getElementById(`tab-${btn.dataset.tab}`).classList.remove('hidden');
    });
  });

  function statusBadge(status){
    const map = { active:'badge-active', warned:'badge-warned', banned:'badge-banned' };
    return `<span class="badge ${map[status] || 'badge-role'}">${status}</span>`;
  }

  // ---------- users ----------
  async function loadUsers(){
    const users = await listUsers();
    const tbody = document.querySelector('#users-table tbody');
    if (!users.length){
      tbody.innerHTML = `<tr><td colspan="6" class="text-center muted">No users yet.</td></tr>`;
      return;
    }
    tbody.innerHTML = users.map(u => `
      <tr data-email="${escapeHtml(u.email)}">
        <td>${escapeHtml(u.name)}</td>
        <td>${escapeHtml(u.email)}</td>
        <td><span class="badge badge-role">${u.role}</span></td>
        <td>${statusBadge(u.status)}</td>
        <td>${u.warnings || 0}</td>
        <td class="action-btns">
          <button class="btn btn-outline btn-sm" data-action="warn">Warn</button>
          ${u.status === 'banned'
            ? `<button class="btn btn-outline btn-sm" data-action="reinstate">Reinstate</button>`
            : `<button class="btn btn-danger btn-sm" data-action="ban">Suspend</button>`}
          <button class="btn btn-danger btn-sm" data-action="delete">Delete</button>
        </td>
      </tr>`).join('');

    tbody.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', async () => {
        const row = btn.closest('tr');
        const email = row.dataset.email;
        const user = await getUser(email);
        if (!user) return;

        if (btn.dataset.action === 'warn'){
          const reason = prompt(`Warning reason for ${user.name}:`);
          if (reason === null) return;
          user.warnings = (user.warnings || 0) + 1;
          user.status = 'warned';
          user.lastWarning = reason.trim();
          await saveUser(user);
        } else if (btn.dataset.action === 'ban'){
          if (!confirm(`Suspend ${user.name}? They won't be able to log in.`)) return;
          user.status = 'banned';
          await saveUser(user);
        } else if (btn.dataset.action === 'reinstate'){
          user.status = 'active';
          await saveUser(user);
        } else if (btn.dataset.action === 'delete'){
          if (!confirm(`Permanently delete ${user.name}'s account? This can't be undone.`)) return;
          await deleteUser(email);
        }
        await loadUsers();
        await loadMatchOptions();
      });
    });
  }

  // ---------- reports ----------
  async function loadReports(){
    const reports = await listReports();
    document.getElementById('reports-badge').textContent = reports.filter(r => r.status === 'open').length || '';
    const tbody = document.querySelector('#reports-table tbody');
    if (!reports.length){
      tbody.innerHTML = `<tr><td colspan="6" class="text-center muted">No reports filed.</td></tr>`;
      return;
    }
    tbody.innerHTML = reports.map(r => `
      <tr data-id="${r.id}" data-reported="${escapeHtml(r.reported)}">
        <td>${escapeHtml(r.reported)}</td>
        <td>${escapeHtml(r.reporter)}</td>
        <td style="max-width:220px;">${escapeHtml(r.reason)}${r.messageText ? `<br><span class="muted" style="font-size:0.78rem;">"${escapeHtml(r.messageText.slice(0,60))}${r.messageText.length>60?'…':''}"</span>` : ''}</td>
        <td>${escapeHtml(r.context || '—')}</td>
        <td>${statusBadge(r.status === 'open' ? 'warned' : (r.status === 'actioned' ? 'banned' : 'active'))}<div class="muted" style="font-size:0.72rem;margin-top:2px;">${r.status}</div></td>
        <td class="action-btns">
          ${r.status === 'open' ? `
            <button class="btn btn-outline btn-sm" data-action="dismiss">Dismiss</button>
            <button class="btn btn-outline btn-sm" data-action="warn">Warn User</button>
            <button class="btn btn-danger btn-sm" data-action="ban">Ban User</button>
          ` : `<span class="muted" style="font-size:0.78rem;">Resolved</span>`}
        </td>
      </tr>`).join('');

    tbody.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', async () => {
        const row = btn.closest('tr');
        const id = row.dataset.id;
        const reportedEmail = row.dataset.reported;

        if (btn.dataset.action === 'dismiss'){
          await updateReport(id, { status:'dismissed' });
        } else if (btn.dataset.action === 'warn'){
          const user = await getUser(reportedEmail);
          if (user){
            user.warnings = (user.warnings || 0) + 1;
            user.status = 'warned';
            await saveUser(user);
          }
          await updateReport(id, { status:'actioned' });
        } else if (btn.dataset.action === 'ban'){
          const user = await getUser(reportedEmail);
          if (user){ user.status = 'banned'; await saveUser(user); }
          await updateReport(id, { status:'actioned' });
        }
        await loadReports();
        await loadUsers();
      });
    });
  }

  // ---------- manual matching ----------
  async function loadMatchOptions(){
    const students = await listUsers('student');
    const mentors = await listUsers('mentor');
    const studentSel = document.getElementById('match-student');
    const mentorSel = document.getElementById('match-mentor');
    studentSel.innerHTML = `<option value="">Choose a student…</option>` +
      students.map(s => `<option value="${escapeHtml(s.email)}">${escapeHtml(s.name)} (${escapeHtml(s.email)})</option>`).join('');
    mentorSel.innerHTML = `<option value="">Choose a mentor…</option>` +
      mentors.map(m => `<option value="${escapeHtml(m.email)}">${escapeHtml(m.name)} — ${escapeHtml(m.title)} (${escapeHtml(m.email)})</option>`).join('');
  }

  async function loadMatches(){
    const matches = await listMatches();
    const tbody = document.querySelector('#matches-table tbody');
    if (!matches.length){
      tbody.innerHTML = `<tr><td colspan="5" class="text-center muted">No matches created yet.</td></tr>`;
      return;
    }
    const rows = await Promise.all(matches.map(async m => {
      const student = await getUser(m.student);
      const mentor = await getUser(m.mentor);
      return `
        <tr data-id="${m.id}">
          <td>${escapeHtml(student ? student.name : m.student)}</td>
          <td>${escapeHtml(mentor ? mentor.name : m.mentor)}</td>
          <td>${escapeHtml(m.note || '—')}</td>
          <td>${timeAgo(m.ts)}</td>
          <td><button class="btn btn-danger btn-sm" data-action="remove">Remove</button></td>
        </tr>`;
    }));
    tbody.innerHTML = rows.join('');
    tbody.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', async () => {
        await deleteMatch(btn.closest('tr').dataset.id);
        await loadMatches();
      });
    });
  }

  document.getElementById('match-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const student = document.getElementById('match-student').value;
    const mentor = document.getElementById('match-mentor').value;
    const note = document.getElementById('match-note').value.trim();
    if (!student || !mentor) return;
    await createMatch(student, mentor, note);
    e.target.reset();
    await loadMatches();
  });

  await loadUsers();
  await loadReports();
  await loadMatchOptions();
  await loadMatches();
})();
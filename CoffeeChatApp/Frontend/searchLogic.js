(async function(){
  const session = await requireAuth(['student']);
  if (!session) return;
  await renderNav('search');

  const allMentors = (await listUsers('mentor')).filter(m => m.status !== 'banned');
  const state = { q:'', major:'', industry:'', tags: new Set() };

  // populate major / industry dropdowns from the actual data
  const majors = [...new Set(allMentors.map(m => m.major).filter(Boolean))].sort();
  const industries = [...new Set(allMentors.map(m => m.industry).filter(Boolean))].sort();
  const allTags = [...new Set(allMentors.flatMap(m => m.tags || []))].sort();

  const majorSel = document.getElementById('major-filter');
  const industrySel = document.getElementById('industry-filter');
  majors.forEach(m => majorSel.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`));
  industries.forEach(i => industrySel.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(i)}">${escapeHtml(i)}</option>`));

  const tagRow = document.getElementById('tag-filter-row');
  tagRow.innerHTML = allTags.map(t => `<button type="button" class="filter-chip" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</button>`).join('');

  const qInput = document.getElementById('q');
  const resultsGrid = document.getElementById('results-grid');
  const resultCount = document.getElementById('result-count');

  // arriving from the dashboard's quick-search bar (?q=...)
  const initialQ = new URLSearchParams(window.location.search).get('q');
  if (initialQ){
    qInput.value = initialQ;
    state.q = initialQ;
  }

  function applyFilters(){
    const tokens = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const filtered = allMentors.filter(m => {
      if (state.major && m.major !== state.major) return false;
      if (state.industry && m.industry !== state.industry) return false;
      if (state.tags.size && !(m.tags || []).some(t => state.tags.has(t))) return false;
      if (tokens.length){
        const haystack = [m.name, m.title, m.company, m.major, m.industry, m.college, m.bio, m.career, ...(m.tags||[])]
          .filter(Boolean).join(' ').toLowerCase();
        // every typed word must appear somewhere in the profile — order-independent,
        // so "software engineer" and "engineer software" both match, and
        // partial words like "market" still find "Marketing".
        if (!tokens.every(t => haystack.includes(t))) return false;
      }
      return true;
    });
    render(filtered);
  }

  function render(list){
    resultCount.textContent = `${list.length} mentor${list.length === 1 ? '' : 's'} found`;
    resultsGrid.innerHTML = list.map(m => `
      <div class="mentor-card">
        <div class="mentor-head">
          <div class="mentor-avatar">${initials(m.name)}</div>
          <div>
            <div class="mentor-name">${escapeHtml(m.name)}</div>
            <div class="mentor-role">${escapeHtml(m.title)} · ${escapeHtml(m.company)}</div>
          </div>
        </div>
        <div class="muted" style="font-size:0.82rem;">Majored in ${escapeHtml(m.major)}${m.college ? ' · ' + escapeHtml(m.college) : ''}</div>
        <p class="mentor-bio">${escapeHtml(m.bio || '')}</p>
        <div class="tag-row">${(m.tags||[]).slice(0,4).map(t => `<span class="tag-stamp">${escapeHtml(t)}</span>`).join('')}</div>
        <button class="btn btn-outline btn-sm" style="align-self:flex-start;" data-view="${escapeHtml(m.email)}">View Profile</button>
      </div>`).join('') || `<p class="muted">No mentors match those filters yet — try clearing a few.</p>`;

    resultsGrid.querySelectorAll('[data-view]').forEach(btn => {
      btn.addEventListener('click', () => openProfile(btn.dataset.view));
    });
  }

  qInput.addEventListener('input', () => { state.q = qInput.value; applyFilters(); });
  majorSel.addEventListener('change', () => { state.major = majorSel.value; applyFilters(); });
  industrySel.addEventListener('change', () => { state.industry = industrySel.value; applyFilters(); });
  tagRow.addEventListener('click', (e) => {
    const chip = e.target.closest('.filter-chip'); if (!chip) return;
    const tag = chip.dataset.tag;
    if (state.tags.has(tag)) state.tags.delete(tag); else state.tags.add(tag);
    chip.classList.toggle('active');
    applyFilters();
  });
  document.getElementById('clear-filters').addEventListener('click', () => {
    state.q = ''; state.major = ''; state.industry = ''; state.tags.clear();
    qInput.value = ''; majorSel.value = ''; industrySel.value = '';
    tagRow.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
    applyFilters();
  });

  const modal = document.getElementById('profile-modal');
  const modalBody = document.getElementById('modal-body');
  function openProfile(email){
    const m = allMentors.find(x => x.email === email);
    if (!m) return;
    modalBody.innerHTML = `
      <div class="mentor-head" style="margin-bottom:14px;">
        <div class="mentor-avatar" style="width:64px;height:64px;font-size:1.4rem;">${initials(m.name)}</div>
        <div>
          <h3 style="margin-bottom:2px;">${escapeHtml(m.name)}</h3>
          <div class="muted">${escapeHtml(m.title)} · ${escapeHtml(m.company)}</div>
        </div>
      </div>
      <p>${escapeHtml(m.bio || '')}</p>
      <p class="muted" style="font-size:0.86rem;"><strong>Major:</strong> ${escapeHtml(m.major)}${m.college ? ' — ' + escapeHtml(m.college) : ''}</p>
      ${m.career ? `<p class="muted" style="font-size:0.86rem;"><strong>Career path:</strong> ${escapeHtml(m.career)}</p>` : ''}
      ${m.availability ? `<p class="muted" style="font-size:0.86rem;"><strong>Availability:</strong> ${escapeHtml(m.availability)}</p>` : ''}
      ${m.linkedin ? `<p style="font-size:0.86rem;"><a href="${escapeHtml(m.linkedin)}" target="_blank" rel="noopener">LinkedIn profile →</a></p>` : ''}
      <div class="tag-row" style="margin:14px 0 22px;">${(m.tags||[]).map(t => `<span class="tag-stamp">${escapeHtml(t)}</span>`).join('')}</div>
      <div class="row gap-sm">
        <a href="messagesPage.html?to=${encodeURIComponent(m.email)}" class="btn btn-primary">Send Message</a>
        <button class="btn btn-outline" id="report-user-btn">Report User</button>
      </div>`;
    modal.classList.remove('hidden');

    document.getElementById('report-user-btn').addEventListener('click', () => {
      renderReportForm(modalBody, {
        reporterEmail: session.email,
        reportedEmail: m.email,
        reportedName: m.name,
        context: 'profile'
      }, () => modal.classList.add('hidden'));
    });
  }
  document.getElementById('modal-close').addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });

  applyFilters();
})();
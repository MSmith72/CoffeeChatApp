(async function(){
  const session = await requireAuth(['student','mentor']);
  if (!session) return;
  await renderNav('dashboard');

  const user = await getUser(session.email);
  const root = document.getElementById('dashboard-content');

  if (!user.profileComplete){
    window.location.href = 'onboarding.html';
    return;
  }

  const matches = await listMatchesFor(session.email);
  const convos = await listConversationsFor(session.email);
  const isStudent = session.role === 'student';

  /* ---------- matches (admin suggestions) ---------- */
  let matchesHtml = '';
  if (matches.length){
    const rows = await Promise.all(matches.map(async m => {
      const otherEmail = isStudent ? m.mentor : m.student;
      const other = await getUser(otherEmail);
      if (!other) return '';
      return `
        <div class="match-card">
          <div>
            <strong style="color:var(--coffee-espresso);">☕ Admin thinks you two should connect</strong>
            <div class="muted" style="font-size:0.86rem;">${escapeHtml(other.name)} — ${escapeHtml(isStudent ? (other.title + ' at ' + other.company) : (other.major + ', ' + other.school))}
            ${m.note ? `<br><em>"${escapeHtml(m.note)}"</em>` : ''}</div>
          </div>
          <a href="messagesPage.html?to=${encodeURIComponent(otherEmail)}" class="btn btn-secondary btn-sm">Say Hello</a>
        </div>`;
    }));
    matchesHtml = `<h3 style="margin-top:34px;">Suggested for you</h3>${rows.join('')}`;
  }

  /* ---------- quick actions hub ---------- */
  const tiles = [
    { href:'profile.html', icon:'👤', title:'My Profile', sub:'View or edit your info' },
    { href:'messagesPage.html', icon:'💬', title:'Messages', sub: convos.length ? `${convos.length} conversation${convos.length===1?'':'s'}` : 'No conversations yet' },
  ];
  if (isStudent){
    tiles.push({ href:'search.html', icon:'🔍', title:'Find a Mentor', sub:'Search by major, industry, interest' });
  }
  tiles.push({ id:'new-message-tile', icon:'✏️', title:'New Message', sub: isStudent ? 'Message a mentor directly' : 'Reach out to a student' });
  tiles.push({ id:'starters-tile', icon:'☕', title:'Conversation Starters', sub:'Icebreaker ideas to ask about' });

  const quickActionsHtml = `
    <div class="quick-actions">
      ${tiles.map(t => t.href
        ? `<a href="${t.href}" class="action-tile">
            <div class="tile-icon">${t.icon}</div>
            <div class="tile-title">${t.title}</div>
            <div class="tile-sub">${t.sub}</div>
          </a>`
        : `<button type="button" class="action-tile" id="${t.id}">
            <div class="tile-icon">${t.icon}</div>
            <div class="tile-title">${t.title}</div>
            <div class="tile-sub">${t.sub}</div>
          </button>`
      ).join('')}
    </div>`;

  /* ---------- role-specific banner + body ---------- */
  if (isStudent){
    const allMentors = await listUsers('mentor');
    const featured = allMentors.filter(m => m.status !== 'banned').sort(() => Math.random() - 0.5).slice(0,3);

    root.innerHTML = `
      <div class="welcome-banner">
        <h2>Welcome back, ${escapeHtml(user.name.split(' ')[0])} 👋</h2>
        <p>Ready to grab a virtual coffee? Search for a mentor who's doing what you're curious about.</p>
        <form class="dashboard-search" id="dash-search-form">
          <input type="search" id="dash-search-input" placeholder="Search mentors by job, major, or interest…">
          <button type="submit" class="btn btn-secondary">Search</button>
        </form>
      </div>
      ${quickActionsHtml}
      <div class="stat-row">
        <div class="stat-card"><div class="num">${convos.length}</div><div class="label">Conversations</div></div>
        <div class="stat-card"><div class="num">${allMentors.length}</div><div class="label">Mentors on Coffee Chat</div></div>
        <div class="stat-card"><div class="num">${user.tags.length}</div><div class="label">Your interests</div></div>
      </div>
      ${matchesHtml}
      <div class="row-between" style="margin-top:34px;">
        <h3 style="margin:0;">Featured mentors</h3>
        <a href="searchPage.html" class="btn btn-outline btn-sm">See all →</a>
      </div>
      <div class="grid-cards" style="margin-top:16px;" id="featured-grid"></div>`;

    const grid = document.getElementById('featured-grid');
    grid.innerHTML = featured.map(mentorCardHtml).join('') || `<p class="muted">No mentors yet — check back soon.</p>`;
    grid.querySelectorAll('[data-msg-email]').forEach(btn => {
      btn.addEventListener('click', () => { window.location.href = `messagesPage.html?to=${encodeURIComponent(btn.dataset.msgEmail)}`; });
    });

    document.getElementById('dash-search-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = document.getElementById('dash-search-input').value.trim();
      window.location.href = q ? `searchPage.html?q=${encodeURIComponent(q)}` : 'searchPage.html';
    });

  } else {
    const recent = convos.slice(0,3);
    const recentHtml = await Promise.all(recent.map(async c => {
      const other = await getUser(c.other);
      return `
        <a href="messagesPage.html?to=${encodeURIComponent(c.other)}" class="match-card" style="border-style:solid;border-color:var(--border-soft);text-decoration:none;">
          <div>
            <strong style="color:var(--coffee-espresso);">${escapeHtml(other ? other.name : c.other)}</strong>
            <div class="muted" style="font-size:0.86rem;">${escapeHtml(c.last.text.slice(0,70))}${c.last.text.length>70?'…':''}</div>
          </div>
          <span class="muted" style="font-size:0.78rem;">${timeAgo(c.last.ts)}</span>
        </a>`;
    }));

    root.innerHTML = `
      <div class="welcome-banner">
        <h2>Welcome back, ${escapeHtml(user.name.split(' ')[0])} ☕</h2>
        <p>Thanks for giving your time to students figuring out their path. Check your messages for new questions.</p>
      </div>
      ${quickActionsHtml}
      <div class="stat-row">
        <div class="stat-card"><div class="num">${convos.length}</div><div class="label">Conversations</div></div>
        <div class="stat-card"><div class="num">${user.tags.length}</div><div class="label">Topics you cover</div></div>
        <div class="stat-card"><div class="num">${user.years || '—'}</div><div class="label">Years experience</div></div>
      </div>
      ${matchesHtml}
      <div class="row-between" style="margin-top:34px;">
        <h3 style="margin:0;">Recent conversations</h3>
        <a href="messagesPage.html" class="btn btn-outline btn-sm">Open inbox →</a>
      </div>
      <div class="stack gap-sm" style="margin-top:16px;">
        ${recentHtml.join('') || `<p class="muted">No messages yet — once a student reaches out, you'll see it here.</p>`}
      </div>`;
  }

  /* ---------- shared modal wiring ---------- */
  document.getElementById('new-message-tile').addEventListener('click', () => openNewMessageModal(session, isStudent));
  
  /* Pass isStudent here so the modal knows which list to pull from */
  document.getElementById('starters-tile').addEventListener('click', () => openStartersModal(isStudent));

  const dashModal = document.getElementById('dash-modal');
  document.getElementById('dash-modal-close').addEventListener('click', () => dashModal.classList.add('hidden'));
  dashModal.addEventListener('click', (e) => { if (e.target === dashModal) dashModal.classList.add('hidden'); });
})();

function mentorCardHtml(m){
  return `
    <div class="mentor-card">
      <div class="mentor-head">
        <div class="mentor-avatar">${initials(m.name)}</div>
        <div>
          <div class="mentor-name">${escapeHtml(m.name)}</div>
          <div class="mentor-role">${escapeHtml(m.title)} · ${escapeHtml(m.company)}</div>
        </div>
      </div>
      <p class="mentor-bio">${escapeHtml(m.bio || '')}</p>
      <div class="tag-row">${(m.tags||[]).slice(0,3).map(t => `<span class="tag-stamp">${escapeHtml(t)}</span>`).join('')}</div>
      <button class="btn btn-secondary btn-sm" style="align-self:flex-start;" data-msg-email="${escapeHtml(m.email)}">Message</button>
    </div>`;
}

/* ---------- New Message modal: pick a recipient and jump to a thread ---------- */
async function openNewMessageModal(session, isStudent){
  const modal = document.getElementById('dash-modal');
  const body = document.getElementById('dash-modal-body');
  const recipients = (await listUsers(isStudent ? 'mentor' : 'student')).filter(u => u.status !== 'banned' && u.email !== session.email);

  function rowHtml(u){
    const sub = isStudent ? `${escapeHtml(u.title)} · ${escapeHtml(u.company)}` : `${escapeHtml(u.year || '')} · ${escapeHtml(u.major || '')}`;
    return `
      <button type="button" class="pick-list-item" data-email="${escapeHtml(u.email)}">
        <div class="mentor-avatar" style="width:40px;height:40px;font-size:0.85rem;">${initials(u.name)}</div>
        <div>
          <div class="pick-name">${escapeHtml(u.name)}</div>
          <div class="pick-sub">${sub}</div>
        </div>
      </button>`;
  }

  body.innerHTML = `
    <h3>New message</h3>
    <p class="muted">Pick ${isStudent ? 'a mentor' : 'a student'} to start a conversation with.</p>
    <input type="search" class="pick-search" id="pick-search-input" placeholder="Search by name, ${isStudent ? 'job title, or company' : 'school, or major'}…">
    <div class="pick-list" id="pick-list">${recipients.map(rowHtml).join('') || `<p class="muted">No one to message yet.</p>`}</div>`;

  function wireClicks(){
    body.querySelectorAll('[data-email]').forEach(btn => {
      btn.addEventListener('click', () => { window.location.href = `messagesPage.html?to=${encodeURIComponent(btn.dataset.email)}`; });
    });
  }
  wireClicks();

  document.getElementById('pick-search-input').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    const filtered = recipients.filter(u => {
      const haystack = [u.name, u.title, u.company, u.major, u.school].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(q);
    });
    document.getElementById('pick-list').innerHTML = filtered.map(rowHtml).join('') || `<p class="muted">No matches.</p>`;
    wireClicks();
  });

  modal.classList.remove('hidden');
}

/* ---------- Conversation Starters modal ---------- */
const STUDENT_STARTER_QUESTIONS = [
  "What does a normal day look like for you right now?",
  "What's one skill you wish you'd built earlier in your career?",
  "How did you know this was the right field for you?",
  "What's something people misunderstand about your job?",
  "What was your internship or first-job search actually like?",
  "If you started over, what would you do differently?",
  "What's a small win from this week you're proud of?",
  "What's one piece of advice you'd give your college self?",
  "What does career growth actually look like in your field?",
  "What's a project or moment that made you love this work?"
];

const MENTOR_STARTER_QUESTIONS = [
  "What classes or subjects are you enjoying the most right now?",
  "What are you hoping to get out of our conversations?",
  "Are there any specific skills you're trying to build right now?",
  "What are you most excited (or nervous) about when thinking about your career?",
  "What kind of projects or hobbies do you enjoy outside of school?",
  "How can I best support you in your current goals?",
  "What's a project you've worked on recently that you're proud of?",
  "Are there any specific roles or industries you're curious about?",
  "What's the biggest challenge you're facing this semester?",
  "What's a small win you've had recently?"
];

/* Now accepts isStudent parameter */
function openStartersModal(isStudent){
  const modal = document.getElementById('dash-modal');
  const body = document.getElementById('dash-modal-body');

  const questions = isStudent ? STUDENT_STARTER_QUESTIONS : MENTOR_STARTER_QUESTIONS;

  function pick(){ return questions[Math.floor(Math.random() * questions.length)]; }

  function render(question){
    body.innerHTML = `
      <h3>Conversation starters ☕</h3>
      <p class="muted">Not sure what to ask? Try one of these in your next message.</p>
      <div class="starter-card">
        <span class="tag-stamp">Icebreaker</span>
        <div class="starter-question">"${escapeHtml(question)}"</div>
        <button type="button" class="btn btn-outline btn-sm" id="shuffle-starter">Give me another →</button>
      </div>`;
    document.getElementById('shuffle-starter').addEventListener('click', () => render(pick()));
  }
  render(pick());
  modal.classList.remove('hidden');
}
(async function(){
  const session = await requireAuth(['student','mentor']);
  if (!session) return;
  await renderNav('messages');

  const isStudent = session.role === 'student';
  const listEl = document.getElementById('chat-list');
  const threadEl = document.getElementById('chat-thread');
  const params = new URLSearchParams(window.location.search);
  const preselect = params.get('to') ? normEmail(params.get('to')) : null;

  let activeEmail = preselect;
  let lastMsgCount = -1;
  let pollTimer = null;

  const globalModal = document.getElementById('global-modal');
  const globalModalBody = document.getElementById('global-modal-body');
  function openGlobalModal(){ globalModal.classList.remove('hidden'); }
  function closeGlobalModal(){ globalModal.classList.add('hidden'); }
  document.getElementById('global-modal-close').addEventListener('click', closeGlobalModal);
  globalModal.addEventListener('click', (e) => { if (e.target === globalModal) closeGlobalModal(); });

  document.getElementById('new-message-btn').addEventListener('click', async () => {
    await renderRecipientPicker(globalModalBody, { session, isStudent }, (email) => {
      closeGlobalModal();
      openThread(email);
    });
    openGlobalModal();
  });

  async function loadConversations(){
    const convos = await listConversationsFor(session.email);
    const emails = new Set(convos.map(c => c.other));
    if (preselect && !emails.has(preselect)) {
      convos.unshift({ other: preselect, last: null, count: 0 });
    }
    return convos;
  }

  async function renderList(){
    const convos = await loadConversations();
    if (!convos.length){
      listEl.innerHTML = `<div class="empty-state" style="height:100%;"><p class="muted">No conversations yet.${session.role === 'student' ? ' Find a mentor to start one!' : ''}</p></div>`;
      return;
    }
    const rows = await Promise.all(convos.map(async c => {
      const other = await getUser(c.other);
      const name = other ? other.name : c.other;
      const preview = c.last ? c.last.text : 'Say hello 👋';
      return `
        <div class="chat-list-item ${c.other === activeEmail ? 'active' : ''}" data-email="${escapeHtml(c.other)}">
          ${renderAvatar(other || { name, email: c.other }, 'width:38px;height:38px;font-size:0.85rem;')}
          <div style="min-width:0;">
            <div class="name">${escapeHtml(name)}</div>
            <div class="preview">${escapeHtml(preview)}</div>
          </div>
        </div>`;
    }));
    listEl.innerHTML = rows.join('');
    listEl.querySelectorAll('.chat-list-item').forEach(item => {
      item.addEventListener('click', () => openThread(item.dataset.email));
    });
  }

  async function openThread(email){
    activeEmail = normEmail(email);
    lastMsgCount = -1;
    await renderList();
    await renderThread(true);
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(() => renderThread(false), 4000);
  }

  async function renderThread(scrollDown){
    if (!activeEmail) return;
    const other = await getUser(activeEmail);
    const msgs = await getConversation(session.email, activeEmail);
    if (msgs.length === lastMsgCount) return; // nothing new, skip re-render (avoids input flicker)
    lastMsgCount = msgs.length;

    const name = other ? other.name : activeEmail;
    const subtitle = other
      ? (other.role === 'mentor' ? `${other.title} · ${other.company}` : `${other.school}`)
      : '';

    threadEl.innerHTML = `
      <div class="chat-thread-header">
        <div style="display:flex;align-items:center;gap:12px;">
          ${renderAvatar(other || { name, email: activeEmail }, 'width:48px;height:48px;font-size:1rem;')}
          <div>
            <strong style="color:var(--coffee-espresso);">${escapeHtml(name)}</strong>
            <div class="muted" style="font-size:0.8rem;">${escapeHtml(subtitle)}</div>
          </div>
        </div>
        <button class="btn btn-ghost btn-sm" id="report-user-btn">Report User</button>
      </div>
      <div class="chat-thread-body" id="thread-body">
        ${msgs.length ? msgs.map(m => bubbleHtml(m, other)).join('') : `<div class="empty-state"><p>No messages yet — say hello and ask what you're curious about.</p></div>`}
      </div>
      <div class="chat-compose">
        <div id="compose-alert"></div>
        <form id="compose-form" class="row gap-sm" style="align-items:flex-end;">
          <textarea id="compose-input" placeholder="Ask about their day-to-day, career path, or suggest a time to chat…" style="flex:1;"></textarea>
          <button type="submit" class="btn btn-primary">Send</button>
        </form>
      </div>`;

    const body = document.getElementById('thread-body');
    if (scrollDown) body.scrollTop = body.scrollHeight;

    body.querySelectorAll('[data-report-msg]').forEach(link => {
      link.addEventListener('click', () => {
        renderReportForm(globalModalBody, {
          reporterEmail: session.email,
          reportedEmail: activeEmail,
          reportedName: name,
          context: 'message',
          messageText: link.dataset.reportMsg
        }, closeGlobalModal);
        openGlobalModal();
      });
    });

    document.getElementById('report-user-btn').addEventListener('click', () => {
      renderReportForm(globalModalBody, {
        reporterEmail: session.email,
        reportedEmail: activeEmail,
        reportedName: name,
        context: 'conversation'
      }, closeGlobalModal);
      openGlobalModal();
    });

    document.getElementById('compose-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('compose-input');
      const alertBox = document.getElementById('compose-alert');
      const text = input.value.trim();
      const check = checkMessage(text);
      if (!check.ok){
        alertBox.innerHTML = `<div class="alert alert-warn">${escapeHtml(check.reason)}</div>`;
        return;
      }
      alertBox.innerHTML = '';
      await sendMessage(session.email, activeEmail, text);
      input.value = '';
      lastMsgCount = -1;
      await renderThread(true);
      await renderList();
    });
  }

  function bubbleHtml(m, chatUser){
    const mine = m.from === session.email;
    const sender = mine ? null : (chatUser || { name: activeEmail, email: activeEmail });
    return `
      <div class="bubble ${mine ? 'bubble-mine' : 'bubble-theirs'}">
        ${!mine ? `${renderAvatar(sender, 'width:30px;height:30px;font-size:0.72rem;')}` : ''}
        <div>${escapeHtml(m.text)}</div>
        <span class="meta">${timeAgo(m.ts)}${!mine ? `<span class="report-link" data-report-msg="${escapeHtml(m.text)}">Report</span>` : ''}</span>
      </div>`;
  }

  await renderList();
  if (activeEmail) await openThread(activeEmail);
})();
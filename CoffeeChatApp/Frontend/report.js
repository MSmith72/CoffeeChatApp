/* ============================================================
   Coffee Chat — report.js
   Renders a proper in-app "report this" form (reason + details)
   into any modal body element, instead of a native prompt().
   Used from the messages thread (report a message or a user) and
   from a mentor's profile card in search.
   ============================================================ */

const REPORT_REASONS = [
  'Inappropriate content',
  'Harassment or bullying',
  'Spam or scam',
  'Safety concern',
  'Other'
];

/**
 * @param bodyEl        element to render the form into
 * @param opts.reporterEmail
 * @param opts.reportedEmail
 * @param opts.reportedName  display name, falls back to email
 * @param opts.context        'message' | 'conversation' | 'profile'
 * @param opts.messageText    optional — the specific message being reported
 * @param onDone        called after the person closes the "submitted" state
 */
function renderReportForm(bodyEl, { reporterEmail, reportedEmail, reportedName, context, messageText }, onDone){
  bodyEl.innerHTML = `
    <h3>Report ${escapeHtml(reportedName || reportedEmail)}</h3>
    <p class="muted">Help us keep Coffee Chat safe and respectful — our team reviews every report.</p>
    ${messageText ? `
      <div class="card-flat" style="margin-bottom:18px;">
        <p class="muted" style="font-size:0.8rem;margin:0 0 4px;">Reported message:</p>
        <p style="margin:0;font-style:italic;">"${escapeHtml(messageText.slice(0,200))}${messageText.length > 200 ? '…' : ''}"</p>
      </div>` : ''}
    <form id="report-form">
      <div class="field">
        <label for="report-reason">Reason</label>
        <select id="report-reason">${REPORT_REASONS.map(r => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('')}</select>
      </div>
      <div class="field">
        <label for="report-details">Details (optional)</label>
        <textarea id="report-details" placeholder="Anything else our team should know?"></textarea>
      </div>
      <div id="report-alert"></div>
      <button type="submit" class="btn btn-danger btn-block">Submit Report</button>
    </form>`;

  bodyEl.querySelector('#report-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const reason = bodyEl.querySelector('#report-reason').value;
    const details = bodyEl.querySelector('#report-details').value.trim();

    await fileReport({
      reporter: reporterEmail,
      reported: reportedEmail,
      reason: details ? `${reason}: ${details}` : reason,
      context: context || 'other',
      ...(messageText ? { messageText } : {})
    });

    bodyEl.innerHTML = `
      <h3>Report submitted</h3>
      <p>Thanks — our team will review this and follow up if needed. You don't need to do anything else.</p>
      <button type="button" class="btn btn-primary" id="report-done-btn">Close</button>`;
    bodyEl.querySelector('#report-done-btn').addEventListener('click', () => { if (onDone) onDone(); });
  });
}
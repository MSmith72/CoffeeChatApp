(async function(){
  const session = await requireAuth(['student','mentor']);
  if (!session) return;
  await renderNav('profile');

  const user = await getUser(session.email);
  const card = document.getElementById('profile-card');

  const industries = ['Technology','Marketing','Finance','Healthcare','Product','Engineering','Design','Consulting','Education','Nonprofit','Other'];
  const years = [['0-2','0–2 years'],['3-5','3–5 years'],['6-10','6–10 years'],['10+','10+ years']];
  const schoolYears = ['Freshman','Sophomore','Junior','Senior','Grad Student'];
  function opts(list, current){ return list.map(v => `<option value="${v}" ${v===current?'selected':''}>${v}</option>`).join(''); }
  function optPairs(list, current){ return list.map(([v,l]) => `<option value="${v}" ${v===current?'selected':''}>${l}</option>`).join(''); }

  renderView();

  function renderView(){
    const isMentor = user.role === 'mentor';
    card.innerHTML = `
      <div class="row-between">
        <div class="row gap-md">
          ${renderAvatar(user, 'width:56px;height:56px;font-size:1.2rem;')}
          <div>
            <h2 style="margin-bottom:2px;">${escapeHtml(user.name)}</h2>
            <div class="muted">${isMentor ? escapeHtml(user.title + ' · ' + user.company) : escapeHtml(user.school)}</div>
          </div>
        </div>
        <button class="btn btn-outline btn-sm" id="edit-btn">Edit Profile</button>
      </div>
      <hr style="border:none;border-top:1.5px solid var(--border-soft);margin:22px 0;">
      ${isMentor ? `
        <p><strong>Major:</strong> ${escapeHtml(user.major)}${user.college ? ' — ' + escapeHtml(user.college) : ''}</p>
        <p><strong>Industry:</strong> ${escapeHtml(user.industry || '—')} &nbsp;·&nbsp; <strong>Experience:</strong> ${escapeHtml(user.years || '—')}</p>
        <p><strong>Bio:</strong> ${escapeHtml(user.bio || '—')}</p>
        ${user.career ? `<p><strong>Career path:</strong> ${escapeHtml(user.career)}</p>` : ''}
        ${user.availability ? `<p><strong>Availability:</strong> ${escapeHtml(user.availability)}</p>` : ''}
        ${user.linkedin ? `<p><a href="${escapeHtml(user.linkedin)}" target="_blank" rel="noopener">LinkedIn profile →</a></p>` : ''}
      ` : `
        <p><strong>Year:</strong> ${escapeHtml(user.year || '—')}</p>
        <p><strong>Planned major / interest:</strong> ${escapeHtml(user.major || '—')}</p>
        <p><strong>Goals:</strong> ${escapeHtml(user.goals || '—')}</p>
        ${user.bio ? `<p><strong>Bio:</strong> ${escapeHtml(user.bio)}</p>` : ''}
      `}
      <p><strong>${isMentor ? 'Topics you advise on' : 'Interests'}:</strong></p>
      <div class="tag-row">${(user.tags||[]).map(t => `<span class="tag-stamp">${escapeHtml(t)}</span>`).join('') || '<span class="muted">None added yet</span>'}</div>
    `;
    document.getElementById('edit-btn').addEventListener('click', renderEdit);
  }

  function renderEdit(){
    const isMentor = user.role === 'mentor';
    let pendingProfilePicture = null; // Declared here so the upload and save blocks can both access it

    card.innerHTML = `
      <h2>Edit your profile</h2>
      <form id="edit-form">
        ${isMentor ? `
          <div class="field"><label for="title">Current job title</label><input type="text" id="title" value="${escapeHtml(user.title||'')}" required></div>
          <div class="field"><label for="company">Company</label><input type="text" id="company" value="${escapeHtml(user.company||'')}" required></div>
          <div class="field"><label for="industry">Industry</label><select id="industry">${opts(industries, user.industry)}</select></div>
          <div class="field"><label for="major">Major</label><input type="text" id="major" value="${escapeHtml(user.major||'')}" required></div>
          <div class="field"><label for="college">College</label><input type="text" id="college" value="${escapeHtml(user.college||'')}"></div>
          <div class="field"><label for="years">Years of experience</label><select id="years">${optPairs(years, user.years)}</select></div>
          <div class="field"><label for="career">Career path</label><textarea id="career">${escapeHtml(user.career||'')}</textarea></div>
          <div class="field"><label for="bio">Bio</label><textarea id="bio" required>${escapeHtml(user.bio||'')}</textarea></div>
          <div class="field">
            <label>Profile Picture (JPG/PNG)</label>
            <div class="upload-preview">
              <div id="avatar-preview-container">
                ${user.profilePicture ? `<img src="${escapeHtml(user.profilePicture)}" class="avatar-img" style="width:80px;height:80px;">` : `<div class="mentor-avatar" style="width:80px;height:80px;font-size:2rem;">${initials(user.name)}</div>`}
              </div>
              <div>
                <label for="profile-pic-upload" class="btn btn-outline btn-sm" style="cursor:pointer;">Choose Image</label>
                <input type="file" id="profile-pic-upload" accept="image/png, image/jpeg" style="display:none;">
              </div>
            </div>
          </div>
          <div class="field"><label for="availability">Availability to meet</label><textarea id="availability" placeholder="e.g. Tuesdays 6–8pm ET, or Friday mornings">${escapeHtml(user.availability||'')}</textarea></div>
          <div class="field"><label>Topics you can advise on</label><div class="tag-input-wrap" id="tag-wrap"></div></div>
          <div class="field"><label for="linkedin">LinkedIn URL</label><input type="url" id="linkedin" value="${escapeHtml(user.linkedin||'')}"></div>
        ` : `
          <div class="field"><label for="school">School</label><input type="text" id="school" value="${escapeHtml(user.school||'')}" required></div>
          <div class="field"><label for="year">Year in school</label><select id="year">${opts(schoolYears, user.year)}</select></div>
          <div class="field"><label for="major">Planned major / field of interest</label><input type="text" id="major" value="${escapeHtml(user.major||'')}" required></div>
          <div class="field">
            <label>Profile Picture (JPG/PNG)</label>
            <div class="upload-preview">
              <div id="avatar-preview-container">
                ${user.profilePicture ? `<img src="${escapeHtml(user.profilePicture)}" class="avatar-img" style="width:80px;height:80px;">` : `<div class="mentor-avatar" style="width:80px;height:80px;font-size:2rem;">${initials(user.name)}</div>`}
              </div>
              <div>
                <label for="profile-pic-upload" class="btn btn-outline btn-sm" style="cursor:pointer;">Choose Image</label>
                <input type="file" id="profile-pic-upload" accept="image/png, image/jpeg" style="display:none;">
              </div>
            </div>
          </div>
          <div class="field"><label>Interests</label><div class="tag-input-wrap" id="tag-wrap"></div></div>
          <div class="field"><label for="goals">Goals</label><textarea id="goals" required>${escapeHtml(user.goals||'')}</textarea></div>
          <div class="field"><label for="bio">Bio (optional)</label><textarea id="bio">${escapeHtml(user.bio||'')}</textarea></div>
        `}
        <div id="form-alert"></div>
        <div class="row gap-sm">
          <button type="submit" class="btn btn-primary">Save Changes</button>
          <button type="button" class="btn btn-outline" id="cancel-btn">Cancel</button>
        </div>
      </form>`;

    const tagCtrl = createTagInput(document.getElementById('tag-wrap'), user.tags || []);
    document.getElementById('cancel-btn').addEventListener('click', renderView);

    // This is the new function that handles the picture upload
    function bindProfilePictureUpload() {
      const uploadInput = document.getElementById('profile-pic-upload');
      if (!uploadInput) return; // Safety check
      
      uploadInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function(event) {
          pendingProfilePicture = event.target.result; 
          
          // Update the preview UI immediately
          document.getElementById('avatar-preview-container').innerHTML = 
            `<img src="${pendingProfilePicture}" class="avatar-img" style="width: 80px; height: 80px;">`;
        };
        reader.readAsDataURL(file);
      });
    }

    // Call it right after generating the form
    bindProfilePictureUpload();

    document.getElementById('edit-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const tags = tagCtrl.getTags();
      if (!tags.length){
        document.getElementById('form-alert').innerHTML = `<div class="alert alert-danger">Add at least one tag.</div>`;
        return;
      }
      if (isMentor){
        Object.assign(user, {
          title: document.getElementById('title').value.trim(),
          company: document.getElementById('company').value.trim(),
          industry: document.getElementById('industry').value,
          major: document.getElementById('major').value.trim(),
          college: document.getElementById('college').value.trim(),
          years: document.getElementById('years').value,
          career: document.getElementById('career').value.trim(),
          bio: document.getElementById('bio').value.trim(),
          availability: document.getElementById('availability').value.trim(),
          linkedin: document.getElementById('linkedin').value.trim(),
          profilePicture: pendingProfilePicture || user.profilePicture, // Uses pending if changed, otherwise keeps old
          tags
        });
      } else {
        Object.assign(user, {
          school: document.getElementById('school').value.trim(),
          year: document.getElementById('year').value,
          major: document.getElementById('major').value.trim(),
          goals: document.getElementById('goals').value.trim(),
          bio: document.getElementById('bio').value.trim(),
          profilePicture: pendingProfilePicture || user.profilePicture, // Uses pending if changed, otherwise keeps old
          tags
        });
      }
      await saveUser(user);
      pendingProfilePicture = null;
      renderView(); // Re-render the view state to show the new picture
    });
  }
})();
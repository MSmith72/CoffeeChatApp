(async function(){
  const session = await requireAuth(['student','mentor']);
  if (!session) return;
  await renderNav(null);

  const user = await getUser(session.email);
  const card = document.getElementById('onboarding-card');

  const industries = ['Technology','Marketing','Finance','Healthcare','Product','Engineering','Design','Consulting','Education','Nonprofit','Other'];
  const years = [['0-2','0–2 years'],['3-5','3–5 years'],['6-10','6–10 years'],['10+','10+ years']];
  const schoolYears = ['Freshman','Sophomore','Junior','Senior','Grad Student'];

  function opts(list){ return list.map(v => `<option value="${v}">${v}</option>`).join(''); }
  function optPairs(list){ return list.map(([v,l]) => `<option value="${v}">${l}</option>`).join(''); }

  if (session.role === 'mentor'){
    card.innerHTML = `
      <h2>Build your mentor profile</h2>
      <p class="muted">This is what students will see when they search for someone to chat with. The more specific, the better.</p>
      <form id="onboard-form">
        <div class="field"><label for="title">Current job title</label>
          <input type="text" id="title" placeholder="Software Engineer II" required></div>
        <div class="field"><label for="company">Company</label>
          <input type="text" id="company" placeholder="Blueharbor Tech" required></div>
        <div class="field"><label for="industry">Industry</label>
          <select id="industry" required><option value="">Select one…</option>${opts(industries)}</select></div>
        <div class="field"><label for="major">What did you major in?</label>
          <input type="text" id="major" placeholder="Computer Science" required></div>
        <div class="field"><label for="college">College attended</label>
          <input type="text" id="college" placeholder="UT Austin"></div>
        <div class="field"><label for="years">Years of experience</label>
          <select id="years" required><option value="">Select one…</option>${optPairs(years)}</select></div>
        <div class="field"><label for="career">Your career path</label>
          <textarea id="career" placeholder="e.g. QA intern → SWE new-grad → SWE II. A quick timeline helps students see the path isn't always a straight line."></textarea></div>
        <div class="field"><label for="bio">Short bio</label>
          <textarea id="bio" placeholder="A couple sentences about what you do and what you like to talk about." required></textarea></div>
        <div class="field">
          <label>Profile Picture (JPG/PNG)</label>
          <div class="upload-preview">
            <div id="avatar-preview-container">
              <div class="mentor-avatar" style="width:80px;height:80px;font-size:2rem;">?</div>
            </div>
            <div>
              <label for="profile-pic-upload" class="btn btn-outline btn-sm" style="cursor:pointer;">Choose Image</label>
              <input type="file" id="profile-pic-upload" accept="image/png, image/jpeg" style="display:none;">
            </div>
          </div>
        </div>
        <div class="field"><label>Topics you can advise on</label>
          <div class="tag-input-wrap" id="tag-wrap"></div>
          <p class="hint">e.g. resume tips, internships, technical interviews, career switch</p></div>
        <div class="field"><label for="linkedin">LinkedIn URL (optional)</label>
          <input type="url" id="linkedin" placeholder="https://linkedin.com/in/…"></div>
        <div class="field"><label for="availability">Availability to meet (optional)</label>
          <textarea id="availability" placeholder="e.g. Tuesdays 6–8pm ET, or Friday mornings"></textarea></div>
        <div id="form-alert"></div>
        <button type="submit" class="btn btn-primary btn-block btn-lg">Save &amp; Continue</button>
      </form>`;
  } else {
    card.innerHTML = `
      <h2>Build your student profile</h2>
      <p class="muted">Tell mentors a little about where you're headed — this helps them know if they're a good fit to chat.</p>
      <form id="onboard-form">
        <div class="field"><label for="school">School</label>
          <input type="text" id="school" placeholder="Colorado State University" required></div>
        <div class="field"><label for="year">Year in school</label>
          <select id="year" required><option value="">Select one…</option>${opts(schoolYears)}</select></div>
        <div class="field"><label for="major">Planned major / field of interest</label>
          <input type="text" id="major" placeholder="Undecided (leaning Business)" required></div>
        <div class="field"><label>Interests / topics you'd like to explore</label>
          <div class="tag-input-wrap" id="tag-wrap"></div>
          <p class="hint">e.g. product management, marketing, internships, grad school</p></div>
        <div class="field"><label for="goals">What are you hoping to get from Coffee Chat?</label>
          <textarea id="goals" placeholder="e.g. I'm trying to figure out what career fits me before I pick a major." required></textarea></div>
        <div class="field"><label for="bio">Short bio (optional)</label>
          <textarea id="bio" placeholder="A sentence or two about you."></textarea></div>
        <div class="field">
          <label>Profile Picture (JPG/PNG)</label>
          <div class="upload-preview">
            <div id="avatar-preview-container">
              <div class="mentor-avatar" style="width:80px;height:80px;font-size:2rem;">?</div>
            </div>
            <div>
              <label for="profile-pic-upload" class="btn btn-outline btn-sm" style="cursor:pointer;">Choose Image</label>
              <input type="file" id="profile-pic-upload" accept="image/png, image/jpeg" style="display:none;">
            </div>
          </div>
        </div>
        <div id="form-alert"></div>
        <button type="submit" class="btn btn-primary btn-block btn-lg">Save &amp; Continue</button>
      </form>`;
  }

  const tagWrap = document.getElementById('tag-wrap');
  const tagCtrl = createTagInput(tagWrap, user.tags || []);
  bindProfilePictureUpload();

  document.getElementById('onboard-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById('form-alert');
    const tags = tagCtrl.getTags();
    if (tags.length === 0){
      alertBox.innerHTML = `<div class="alert alert-danger">Add at least one interest/topic tag so people can find you.</div>`;
      return;
    }

    if (session.role === 'mentor'){
      Object.assign(user, {
        title: document.getElementById('title').value.trim(),
        company: document.getElementById('company').value.trim(),
        industry: document.getElementById('industry').value,
        major: document.getElementById('major').value.trim(),
        college: document.getElementById('college').value.trim(),
        years: document.getElementById('years').value,
        career: document.getElementById('career').value.trim(),
        bio: document.getElementById('bio').value.trim(),
        linkedin: document.getElementById('linkedin').value.trim(),
        availability: document.getElementById('availability').value.trim(),
        profilePicture: pendingProfilePicture || user.profilePicture,
        tags
      });
    } else {
      Object.assign(user, {
        school: document.getElementById('school').value.trim(),
        year: document.getElementById('year').value,
        major: document.getElementById('major').value.trim(),
        goals: document.getElementById('goals').value.trim(),
        bio: document.getElementById('bio').value.trim(),
        profilePicture: pendingProfilePicture || user.profilePicture,
        tags
      });
    }

    user.profileComplete = true;
    await saveUser(user);
    pendingProfilePicture = null;
    redirectTo('dashboard.html');
  });
})();
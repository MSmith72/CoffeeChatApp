(async function(){
  await seedIfEmpty();
  await renderNav('login');

  // if already logged in, skip straight to the right place
  const existing = await getSession();
  if (existing){
    const existingUser = await getUser(existing.email);
    if (existingUser && existingUser.status !== 'banned'){
      redirectTo(existingUser.profileComplete ? 'dashboard.html' : 'onboarding.html');
    } else {
      await clearSession();
    }
    return;
  }

  const params = new URLSearchParams(window.location.search);
  let role = params.get('role') === 'mentor' ? 'mentor' : 'student';
  let mode = 'login';

  const roleToggle = document.getElementById('role-toggle');
  const modeToggle = document.getElementById('mode-toggle');
  const nameField = document.getElementById('name-field');
  const submitBtn = document.getElementById('submit-btn');
  const alertBox = document.getElementById('form-alert');
  const demoHint = document.getElementById('demo-hint');
  const form = document.getElementById('auth-form');

  function paintToggles(){
    roleToggle.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.role === role));
    modeToggle.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
    nameField.classList.toggle('hidden', mode !== 'signup');
    demoHint.classList.toggle('hidden', mode === 'signup');
    submitBtn.textContent = mode === 'signup'
      ? `Create ${role === 'student' ? 'Student' : 'Mentor'} Account`
      : 'Log In';
    alertBox.innerHTML = '';
  }

  roleToggle.addEventListener('click', e => {
    const btn = e.target.closest('button'); if (!btn) return;
    role = btn.dataset.role; paintToggles();
  });
  modeToggle.addEventListener('click', e => {
    const btn = e.target.closest('button'); if (!btn) return;
    mode = btn.dataset.mode; paintToggles();
  });

  paintToggles();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.innerHTML = '';
    const email = normEmail(document.getElementById('email').value);
    const password = document.getElementById('password').value;
    const name = document.getElementById('name').value.trim();

    if (!email || !password){
      alertBox.innerHTML = `<div class="alert alert-danger">Please fill in both email and password.</div>`;
      return;
    }

    submitBtn.disabled = true;

    if (mode === 'signup'){
      if (!name){
        alertBox.innerHTML = `<div class="alert alert-danger">Please tell us your name.</div>`;
        submitBtn.disabled = false; return;
      }
      const already = await getUser(email);
      if (already){
        alertBox.innerHTML = `<div class="alert alert-danger">An account with that email already exists — try logging in instead.</div>`;
        submitBtn.disabled = false; return;
      }
      await saveUser({
        email, password, name, role, profileComplete:false, status:'active', warnings:0, createdAt: Date.now(),
        tags: []
      });
      await setSession(email, role);
      redirectTo('onboarding.html');
      return;
    }

    // login
    const user = await getUser(email);
    if (!user || user.password !== password){
      alertBox.innerHTML = `<div class="alert alert-danger">We couldn't find a matching account. Check your email/password, or sign up.</div>`;
      submitBtn.disabled = false; return;
    }
    if (user.status === 'banned'){
      alertBox.innerHTML = `<div class="alert alert-danger">This account has been suspended. Contact the Coffee Chat team if you think this is a mistake.</div>`;
      submitBtn.disabled = false; return;
    }
    await setSession(user.email, user.role);
    redirectTo(user.profileComplete ? 'dashboard.html' : 'onboarding.html');
  });
})();
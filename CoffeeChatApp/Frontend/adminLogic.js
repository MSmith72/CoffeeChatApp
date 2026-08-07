(async function(){
  await seedIfEmpty();

  const existing = await getSession();
  if (existing && existing.role === 'admin'){
    window.location.href = 'adminConsole.html';
    return;
  }

  document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById('form-alert');
    const email = normEmail(document.getElementById('email').value);
    const password = document.getElementById('password').value;

    const admin = await getAdmin(email);
    if (!admin || admin.password !== password){
      alertBox.innerHTML = `<div class="alert alert-danger">Incorrect admin email or password.</div>`;
      return;
    }
    await setSession(admin.email, 'admin');
    window.location.href = 'adminConsole.html';
  });
})();
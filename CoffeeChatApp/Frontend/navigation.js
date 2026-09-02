/* ============================================================
   Coffee Chat — nav.js
   Renders the top nav (role-aware) into #site-nav, and provides
   small auth-guard helpers used at the top of protected pages.
   ============================================================ */

function cupIconSvg(size = 24){
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M17 9.2h1.3a2.4 2.4 0 0 1 0 4.8H17" stroke="currentColor" stroke-width="1.7"/>
    <path d="M8 4c0 .7-.7 1-.7 1.8S8 7 8 7M12 4c0 .7-.7 1-.7 1.8S12 7 12 7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`;
}

function redirectTo(path){
  if (!path) return;
  const current = window.location.pathname.split('/').pop();
  if (current === path) return;
  window.location.replace(path);
}

async function renderNav(activePage){
  const container = document.getElementById('site-nav');
  if (!container) return null;

  const session = await getSession();
  let linksHtml = '';
  let userHtml = '';

  if (session && session.role !== 'admin'){
    const user = await getUser(session.email);
    const badgeInitials = initials(user ? user.name : '', session.email);

    if (session.role === 'student'){
      linksHtml = `
        <a href="dashboard.html" class="nav-link ${activePage==='dashboard'?'active':''}">Dashboard</a>
        <a href="searchPage.html" class="nav-link ${activePage==='search'?'active':''}">Find Mentors</a>
        <a href="messagesPage.html" class="nav-link ${activePage==='messages'?'active':''}">Messages</a>
        <a href="profile.html" class="nav-link ${activePage==='profile'?'active':''}">My Profile</a>`;
    } else if (session.role === 'mentor'){
      linksHtml = `
        <a href="dashboard.html" class="nav-link ${activePage==='dashboard'?'active':''}">Dashboard</a>
        <a href="messagesPage.html" class="nav-link ${activePage==='messages'?'active':''}">Messages</a>
        <a href="profile.html" class="nav-link ${activePage==='profile'?'active':''}">My Profile</a>`;
    }

    userHtml = `
      <div class="nav-user">
        <a href="profile.html" class="avatar-badge" title="View my profile" aria-label="View my profile">
          ${renderAvatar(user || { name: user?.name || session.email, email: session.email }, 'width:36px;height:36px;font-size:0.85rem;')}
        </a>
        <button class="btn btn-outline btn-sm" id="logout-btn" type="button">Log Out</button>
      </div>`;
  } else if (session && session.role === 'admin'){
    linksHtml = `
      <a href="adminConsole.html" class="nav-link active">Admin Console</a>`;
    userHtml = `<button class="btn btn-outline btn-sm" id="logout-btn" type="button">Log Out</button>`;
  } else {
    linksHtml = '';
    userHtml = `<div class="nav-user nav-guest">
      <a href="loginPage.html" class="nav-link">Log In</a>
      <a href="loginPage.html" class="btn btn-primary btn-sm">Get Started</a>
    </div>`;
  }

  const home = session ? (session.role === 'admin' ? 'adminConsole.html' : 'dashboard.html') : 'index.html';

  container.innerHTML = `
    <nav class="site-nav">
      <a href="${home}" class="nav-brand">${cupIconSvg(26)}<span>Coffee Chat</span></a>
      <div class="nav-links">${linksHtml}</div>
      ${userHtml}
    </nav>`;

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn){
    logoutBtn.addEventListener('click', async () => {
      await clearSession();
      redirectTo(session.role === 'admin' ? 'adminLogin.html' : 'index.html');
    });
  }

  return session;
}

/** Redirects to login if not signed in as one of allowedRoles. Returns the session or null (after redirecting). */
async function requireAuth(allowedRoles){
  const session = await getSession();
  if (!session || (allowedRoles && !allowedRoles.includes(session.role))){
      redirectTo('loginPage.html');
    return null;
  }
  return session;
}

async function requireAdmin(){
  const session = await getSession();
  if (!session || session.role !== 'admin'){
    redirectTo('adminLogin.html');
    return null;
  }
  return session;
}
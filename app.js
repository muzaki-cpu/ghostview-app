const loginView = document.getElementById('loginView');
const dashboardView = document.getElementById('dashboardView');
const loginForm = document.getElementById('loginForm');
const passwordInput = document.getElementById('passwordInput');
const loginError = document.getElementById('loginError');
const logoutBtn = document.getElementById('logoutBtn');

const searchForm = document.getElementById('searchForm');
const usernameInput = document.getElementById('usernameInput');
const profileBox = document.getElementById('profileBox');

const videoForm = document.getElementById('videoForm');
const videoUrlInput = document.getElementById('videoUrlInput');
const videoResult = document.getElementById('videoResult');

function setAuth(isAuth) {
  loginView.hidden = isAuth;
  dashboardView.hidden = !isAuth;
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.textContent = '';
  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: passwordInput.value })
  });
  const data = await res.json();
  if (!res.ok) {
    loginError.textContent = data.message || 'Login gagal';
    return;
  }
  passwordInput.value = '';
  setAuth(true);
});

logoutBtn.addEventListener('click', async () => {
  await fetch('/api/logout', { method: 'POST' });
  setAuth(false);
});

searchForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const clean = usernameInput.value.replace(/^@+/, '').trim();
  if (!clean) return;
  const res = await fetch(`/api/profile/${encodeURIComponent(clean)}`);
  const data = await res.json();
  if (!res.ok) {
    profileBox.textContent = data.message || 'Profil tidak ditemukan';
    return;
  }
  profileBox.innerHTML = `
    <p><strong>${data.nickname || '@' + data.username}</strong> (@${data.username})</p>
    <p>${data.bio || '-'}</p>
    <p>Followers: ${data.followers ?? '-'} | Following: ${data.following ?? '-'}</p>
    <p><a href="${data.profileUrl}" target="_blank" rel="noopener noreferrer">Open Profile</a></p>
  `;
});

videoForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await fetch(`/api/oembed?url=${encodeURIComponent(videoUrlInput.value)}`);
  const data = await res.json();
  if (!res.ok) {
    videoResult.textContent = data.message || 'Gagal memuat video';
    return;
  }
  videoResult.innerHTML = data.html || 'Pratinjau tidak tersedia';
});

(async () => {
  const res = await fetch('/api/session');
  const data = await res.json();
  setAuth(Boolean(data.authenticated));
})();

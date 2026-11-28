// ===== Skill Evolution — API client (shared by every page) =====
// Same-origin when served by the backend (http://localhost:5000); otherwise falls back to localhost:5000.
const API_BASE = window.location.port === '5000' ? '' : 'http://localhost:5000';
const API_URL = API_BASE + '/api';

const Auth = {
  get token() { return localStorage.getItem('se-token'); },
  get user() { try { return JSON.parse(localStorage.getItem('se-user')); } catch { return null; } },
  save(data) {
    localStorage.setItem('se-token', data.token);
    localStorage.setItem('se-user', JSON.stringify({ _id: data._id, name: data.name, email: data.email, role: data.role }));
  },
  logout() {
    localStorage.removeItem('se-token');
    localStorage.removeItem('se-user');
    window.location.href = 'login.html';
  },
  // Call at the top of every protected page
  require(role = 'student') {
    if (!this.token || !this.user || this.user.role !== role) {
      document.documentElement.style.visibility = 'hidden'; // no flash of protected content
      sessionStorage.setItem('se-next', location.pathname.split('/').pop() || 'dashboard.html');
      window.location.href = 'login.html';
      return false;
    }
    return true;
  },
  // Where to go after login (the page they originally tried to open)
  nextPage() {
    const n = sessionStorage.getItem('se-next');
    sessionStorage.removeItem('se-next');
    return n && n !== 'login.html' && n !== 'register.html' && n !== 'index.html' ? n : 'dashboard.html';
  },
};

// api('/student/dashboard')  |  api('/auth/login', { method:'POST', body:{email,password} })
// For file uploads pass a FormData as body (no JSON header is set then).
async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (Auth.token) headers.Authorization = 'Bearer ' + Auth.token;
  const isForm = body instanceof FormData;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(API_URL + path, { method, headers, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
  } catch (e) {
    throw new Error('Cannot reach the server. Is the backend running on port 5000?');
  }
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && Auth.token) { Auth.logout(); return; } // token expired
  if (!res.ok || json.success === false) throw new Error(json.message || 'Something went wrong');
  return json.data;
}

// Uploaded files come back as relative paths like /uploads/videos/x.mp4
const fileUrl = (p) => (!p ? '' : /^https?:\/\//i.test(p) ? p : API_BASE + p);

// ---- Shared topbar: real name + coins on every page, and a Log out button ----
document.addEventListener('DOMContentLoaded', () => {
  const topbar = document.querySelector('.topbar');
  if (!topbar || !Auth.token) return;

  const first = (n) => (n || '').split(' ')[0];
  const setName = (name) => document.querySelectorAll('.profile-chip .name').forEach((el) => (el.textContent = 'Hi, ' + first(name)));
  const setCoins = (c) => document.querySelectorAll('.coin-pill').forEach((p) => {
    [...p.childNodes].filter((n) => n.nodeType === 3).forEach((n) => n.remove());
    p.append(' ' + Number(c || 0).toLocaleString());
  });
  if (Auth.user) setName(Auth.user.name);
  api('/auth/me').then((me) => { if (me) { setName(me.name); setCoins(me.skillCoins); } }).catch(() => {});

  // ---- Notifications bell: dropdown list + mark as read ----
  const bell = topbar.querySelector('.icon-btn[aria-label="Notifications"]');
  if (bell) {
    const wrap = document.createElement('div');
    wrap.style.position = 'relative';
    bell.parentNode.insertBefore(wrap, bell);
    wrap.appendChild(bell);
    const panel = document.createElement('div');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Notifications');
    panel.style.cssText = 'display:none;position:absolute;right:0;top:calc(100% + 10px);width:360px;max-width:calc(100vw - 32px);background:var(--card);border:1px solid var(--border);border-radius:16px;box-shadow:var(--shadow-lg);z-index:300;overflow:hidden;';
    panel.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid var(--border);"><strong style="font-size:14.5px;">Notifications</strong><button type="button" data-n-all class="small" style="background:none;border:none;color:var(--violet-600);font-weight:700;cursor:pointer;">Mark all read</button></div><div data-n-list style="max-height:380px;overflow-y:auto;"></div>';
    wrap.appendChild(panel);
    const list = panel.querySelector('[data-n-list]');
    let items = [];
    const dot = bell.querySelector('.dot');
    const ago = (d) => {
      const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 60000));
      return m < 60 ? m + 'm ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago';
    };
    const paint = () => {
      const unread = items.filter((n) => !n.isRead).length;
      if (dot) dot.style.display = unread ? '' : 'none';
      document.querySelectorAll('.nav-badge').forEach((b) => { if (b.closest('[data-open-notifications]')) { b.textContent = unread; b.style.display = unread ? '' : 'none'; } });
      list.innerHTML = items.length ? items.map((n) => `<button type="button" data-n-id="${SE.esc(n._id)}" style="display:block;width:100%;text-align:left;background:${n.isRead ? 'transparent' : 'var(--violet-50)'};border:none;border-bottom:1px solid var(--border);padding:12px 16px;cursor:pointer;color:inherit;font:inherit;">
          <div style="display:flex;justify-content:space-between;gap:8px;"><span style="font-size:13.5px;font-weight:${n.isRead ? 500 : 700};">${SE.esc(n.title)}</span><span class="small muted" style="white-space:nowrap;">${ago(n.createdAt)}</span></div>
          <div class="small muted" style="margin-top:3px;line-height:1.45;">${SE.esc(n.message)}</div></button>`).join('')
        : '<p class="small muted" style="padding:24px 16px;text-align:center;">You\'re all caught up 🎉</p>';
    };
    const load = () => api('/student/notifications').then((r) => { if (r) { items = r; paint(); } }).catch(() => {});
    const toggle = (open) => { panel.style.display = open ? 'block' : 'none'; if (open) load(); };
    bell.addEventListener('click', (e) => { e.stopPropagation(); toggle(panel.style.display !== 'block'); });
    document.querySelectorAll('[data-open-notifications]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      document.querySelector('.app')?.classList.remove('nav-open');
      window.scrollTo(0, 0); toggle(true);
    }));
    panel.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (e.target.closest('[data-n-all]')) {
        items.forEach((n) => (n.isRead = true)); paint();
        api('/student/notifications/read-all', { method: 'PUT' }).catch(() => load());
        return;
      }
      const row = e.target.closest('[data-n-id]');
      if (!row) return;
      const n = items.find((x) => x._id === row.dataset.nId);
      if (n && !n.isRead) { n.isRead = true; paint(); api('/student/notifications/' + n._id + '/read', { method: 'PUT' }).catch(() => load()); }
      if (n && /\.html/.test(n.link || '')) location.href = n.link.replace(/^\//, '');
    });
    document.addEventListener('click', () => toggle(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
    load();
  }

  const btn = document.createElement('button');
  btn.className = 'icon-btn';
  btn.title = 'Log out';
  btn.setAttribute('aria-label', 'Log out');
  btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>';
  btn.addEventListener('click', () => Auth.logout());
  topbar.appendChild(btn);
});

// ---- Small helpers shared by the data-driven pages ----
const SE = {
  esc: (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  param: (k) => new URLSearchParams(location.search).get(k),
  mmss: (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'),
  hm: (s) => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? h + 'h ' + String(m).padStart(2, '0') + 'm' : m + 'm'; },
  toast(msg) {
    const t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#1b1530;color:#fff;padding:12px 20px;border-radius:12px;font-size:13.5px;z-index:9999;box-shadow:0 8px 24px rgba(0,0,0,.25);';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2800);
  },
  // Tabs for markup that is generated by JS (main.js only binds tabs present at load)
  bindTabs(tabsEl, panelsEl) {
    tabsEl.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => {
      tabsEl.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      const target = tab.getAttribute('data-tab-target');
      panelsEl.querySelectorAll('[data-tab-panel]').forEach((p) => { p.style.display = p.getAttribute('data-tab-panel') === target ? '' : 'none'; });
    }));
  },
  setCoins(c) {
    document.querySelectorAll('.coin-pill').forEach((p) => {
      [...p.childNodes].filter((n) => n.nodeType === 3).forEach((n) => n.remove());
      p.append(' ' + Number(c || 0).toLocaleString());
    });
  },
};
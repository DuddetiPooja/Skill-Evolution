// ===== Skill Evolution — Mentor portal shared shell + helpers =====
// Each mentor page has:  <div id="page">...content...</div>  and  <script>MT.mount('dashboard')</script>
const MT = (() => {
  const NAV = [
    ['dashboard', 'mentor-dashboard.html', 'layout-dashboard', 'Dashboard'],
    ['content', 'mentor-content.html', 'video', 'Videos & Notes'],
    ['assignments', 'mentor-assignments.html', 'clipboard-check', 'Assignments'],
    ['attendance', 'mentor-attendance.html', 'calendar-check', 'Attendance'],
    ['quizzes', 'mentor-quizzes.html', 'check-square', 'Quizzes'],
    ['reports', 'mentor-reports.html', 'bar-chart-3', 'Student Reports'],
  ];
  const initials = (n) => (n || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  function mount(active) {
    const page = document.getElementById('page');
    const u = Auth.user || {};
    const root = document.createElement('div');
    root.className = 'app';
    root.innerHTML = `
      <aside class="sidebar">
        <a href="mentor-dashboard.html" class="brand">
          <span class="brand-mark"><i data-lucide="layers" style="color:#fff" width="22" height="22"></i></span>
          <span><div class="brand-name">Skill Evolution</div><div class="brand-tag">Mentor Portal</div></span>
        </a>
        <nav class="nav-group">
          ${NAV.map((n) => `<a href="${n[1]}" class="nav-item ${n[0] === active ? 'active' : ''}"><i data-lucide="${n[2]}"></i><span class="nav-label">${n[3]}</span></a>`).join('')}
        </nav>
      </aside>
      <div class="scrim" data-menu-toggle></div>
      <div class="main">
        <header class="topbar">
          <button class="icon-btn menu-toggle" data-menu-toggle aria-label="Open menu"><i data-lucide="menu"></i></button>
          <div class="topbar-spacer"></div>
          <button class="icon-btn" data-theme-toggle aria-label="Toggle dark mode"></button>
          <div class="profile-chip" style="cursor:default;">
            <span class="avatar" style="width:36px;height:36px;display:inline-flex;align-items:center;justify-content:center;background:var(--violet-50);color:var(--violet-700);font-size:12px;font-weight:700;border-radius:50%;">${SE.esc(initials(u.name))}</span>
            <span><div class="name">Hi, ${SE.esc((u.name || '').split(' ')[0])}</div><div class="role">Mentor</div></span>
          </div>
        </header>
        <main class="content" id="content-slot"></main>
      </div>`;
    document.body.insertBefore(root, document.body.firstChild);
    document.getElementById('content-slot').appendChild(page);
    page.style.display = '';
    document.title = (NAV.find((n) => n[0] === active) || [])[3] + ' · Mentor · Skill Evolution';
  }

  // Cached list of the mentor's courses: [{_id,title,enrolledStudents:[{_id,name,email}],...}]
  let _courses = null;
  async function courses() {
    if (!_courses) _courses = (await api('/mentor/courses')) || [];
    return _courses;
  }

  // Fill a <select> with the mentor's courses and call onChange(courseId, course) now and on change.
  async function courseSelect(sel, onChange) {
    try {
      const list = await courses();
      if (!list.length) {
        sel.innerHTML = '<option value="">No courses assigned to you yet</option>';
        sel.disabled = true;
        onChange && onChange('', null);
        return list;
      }
      sel.innerHTML = list.map((c) => `<option value="${SE.esc(c._id)}">${SE.esc(c.title)}</option>`).join('');
      const pick = SE.param('course');
      if (pick && list.some((c) => c._id === pick)) sel.value = pick;
      sel.addEventListener('change', () => onChange(sel.value, list.find((c) => c._id === sel.value)));
      onChange(sel.value, list.find((c) => c._id === sel.value));
      return list;
    } catch (e) {
      sel.innerHTML = '<option value="">Could not load courses</option>';
      SE.toast(e.message);
      return [];
    }
  }

  // File upload with progress (fetch cannot report upload progress). Resolves with json.data.
  function upload(path, formData, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', API_URL + path);
      xhr.setRequestHeader('Authorization', 'Bearer ' + Auth.token);
      xhr.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100)); };
      xhr.onerror = () => reject(new Error('Cannot reach the server. Is the backend running on port 5000?'));
      xhr.onload = () => {
        let json = {};
        try { json = JSON.parse(xhr.responseText); } catch (e) { /* ignore */ }
        if (xhr.status === 401) { Auth.logout(); return; }
        if (xhr.status >= 200 && xhr.status < 300 && json.success !== false) resolve(json.data);
        else reject(new Error(json.message || 'Upload failed'));
      };
      xhr.send(formData);
    });
  }

  const statusTag = (s) => ({ Submitted: 'tag-gold', Approved: 'tag-green', Rejected: 'tag-red', Reviewed: 'tag-blue', Pending: 'tag-gold', active: 'tag-green', closed: 'tag-red', published: 'tag-green', draft: 'tag-gold', archived: 'tag-red' }[s] || 'tag-blue');
  const empty = (msg) => `<p class="muted small" style="padding:14px 4px;">${SE.esc(msg)}</p>`;
  const err = (e) => `<p class="small" style="color:#D64545; padding:14px 4px;">${SE.esc(e.message || e)}</p>`;
  const icons = () => { if (window.lucide) lucide.createIcons(); };

  // Simple modal helpers: <div class="modal-overlay" id="x">…</div>
  const open = (id) => document.getElementById(id).classList.add('open');
  const close = (id) => document.getElementById(id).classList.remove('open');
  function bindModal(id) {
    const m = document.getElementById(id);
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) m.classList.remove('open'); });
  }

  return { mount, courses, courseSelect, upload, fmtDate, statusTag, empty, err, icons, open, close, bindModal, initials };
})();

(function () {
  const root = document.getElementById('adminRoot');
  let tab = 'students', q = '';
  root.innerHTML = AD.head('People', 'Manage student and mentor accounts') + '<div id="tabHost"></div><div id="panel"></div>';
  AD.tabs(document.getElementById('tabHost'), [['students', 'Students'], ['mentors', 'Mentors']], (t) => { tab = t; q = ''; draw(); });
  const panel = document.getElementById('panel');
  const statusTag = (s) => '<span class="tag ' + (s === 'active' ? 'tag-green' : s === 'suspended' ? 'tag-red' : 'tag-gold') + '">' + SE.esc(s) + '</span>';

  async function draw() {
    panel.innerHTML = '<p class="muted small">Loading...</p>';
    try {
      const isS = tab === 'students';
      const list = await api('/admin/' + (isS ? 'students' : 'mentors') + '?limit=100' + (q ? '&search=' + encodeURIComponent(q) : ''));
      const rows = (list || []).map((u) => {
        const courses = isS ? (u.coursesEnrolled || []).length : (u.coursesTeaching || []).length;
        const toggle = isS ? '<button class="btn btn-outline btn-sm" data-act="status" data-id="' + u._id + '">' + (u.status === 'active' ? 'Deactivate' : 'Activate') + '</button> ' : '';
        return [SE.esc(u.name), SE.esc(u.email), statusTag(u.status), courses, isS ? AD.num(u.skillCoins) : SE.esc(u.expertise && u.expertise.join ? u.expertise.join(', ') : u.expertise || '\u2014'), AD.fmt(u.createdAt),
          toggle + '<button class="btn btn-outline btn-sm" style="color:#D64545;" data-act="del" data-id="' + u._id + '">Delete</button>'];
      });
      panel.innerHTML =
        '<div class="flex-between mb-16" style="flex-wrap:wrap; gap:10px;"><input id="srch" type="text" placeholder="Search by name or email..." value="' + SE.esc(q) + '" style="border:1.5px solid var(--border); border-radius:12px; padding:10px 14px; font-size:13.5px; background:var(--paper); color:var(--ink-900); min-width:260px;">' +
        '<button class="btn btn-primary btn-sm" id="addBtn">+ Add ' + (isS ? 'student' : 'mentor') + '</button></div>' +
        '<div class="card">' + AD.table(['Name', 'Email', 'Status', isS ? 'Courses' : 'Courses taught', isS ? 'Coins' : 'Expertise', 'Joined', 'Actions'], rows, 'No ' + tab + ' found.') + '</div>';
      document.getElementById('srch').addEventListener('keydown', (e) => { if (e.key === 'Enter') { q = e.target.value.trim(); draw(); } });
      document.getElementById('addBtn').addEventListener('click', () => addModal(isS));
      panel.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', async () => {
        const u = list.find((x) => x._id === b.getAttribute('data-id'));
        try {
          if (b.getAttribute('data-act') === 'del') {
            if (!confirm('Delete ' + u.name + '? This cannot be undone.')) return;
            await api('/admin/' + (isS ? 'students' : 'mentors') + '/' + u._id, { method: 'DELETE' });
          } else {
            await api('/admin/students/' + u._id, { method: 'PUT', body: { name: u.name, phone: u.phone, status: u.status === 'active' ? 'inactive' : 'active' } });
          }
          draw();
        } catch (e) { SE.toast(e.message); }
      }));
    } catch (e) { AD.fail(panel, e); }
  }

  function addModal(isS) {
    const m = AD.modal('Add ' + (isS ? 'student' : 'mentor'),
      AD.errBox +
      AD.field('Full name', '<input id="f-name" type="text">') +
      AD.field('Email', '<input id="f-email" type="email">') +
      AD.field('Temporary password', '<input id="f-pass" type="text" placeholder="At least 6 characters">') +
      AD.field('Phone (optional)', '<input id="f-phone" type="text">') +
      (isS ? '' : AD.field('Expertise (optional)', '<input id="f-exp" type="text" placeholder="e.g. React, Node.js">') + AD.field('Bio (optional)', '<textarea id="f-bio" rows="2"></textarea>')) +
      '<button class="btn btn-primary btn-block" id="f-save">Create account</button>');
    m.$('#f-save').addEventListener('click', (e) => AD.run(e.target, m.$('.form-err'), async () => {
      const body = { name: m.$('#f-name').value.trim(), email: m.$('#f-email').value.trim(), password: m.$('#f-pass').value, phone: m.$('#f-phone').value.trim() };
      if (!body.name || !body.email || body.password.length < 6) throw new Error('Name, email and a password of 6+ characters are required');
      if (!isS) { const ex = m.$('#f-exp').value.trim(); body.expertise = ex ? ex.split(',').map((x) => x.trim()).filter(Boolean) : []; body.bio = m.$('#f-bio').value.trim(); }
      await api('/admin/' + (isS ? 'students' : 'mentors'), { method: 'POST', body });
      m.close(); SE.toast('Account created'); draw();
    }, 'Creating...'));
  }
  draw();
})();
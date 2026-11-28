(function () {
  const root = document.getElementById('adminRoot');
  let courses = [], mentors = [], students = [];
  root.innerHTML = AD.head('Courses', 'Create courses, assign mentors and enrol students', '<button class="btn btn-primary btn-sm" id="newCourse">+ New course</button>') + '<div class="card" id="list"><p class="small muted card-pad">Loading...</p></div>';
  const list = document.getElementById('list');
  const tag = (s) => '<span class="tag ' + (s === 'published' ? 'tag-green' : s === 'archived' ? 'tag-red' : 'tag-gold') + '">' + s + '</span>';

  async function load() {
    try {
      [courses, mentors, students] = await Promise.all([api('/admin/courses?limit=100'), api('/admin/mentors?limit=100'), api('/admin/students?limit=200')]);
      courses = courses || []; mentors = mentors || []; students = students || [];
      draw();
    } catch (e) { AD.fail(list, e); }
  }
  function draw() {
    list.innerHTML = AD.table(['Course', 'Mentor', 'Level', 'Price', 'Students', 'Status', 'Actions'],
      courses.map((c) => [
        '<strong>' + SE.esc(c.title) + '</strong><br><span class="small muted">' + SE.esc(c.category || '') + '</span>',
        SE.esc(c.mentor && c.mentor.name || '\u2014'), SE.esc(c.level || ''), c.isFree ? 'Free' : AD.money(c.price), (c.enrolledStudents || []).length,
        '<select data-st="' + c._id + '" style="border:1.5px solid var(--border); border-radius:10px; padding:6px 8px; background:var(--paper); color:var(--ink-900);">' + ['draft', 'published', 'archived'].map((s) => '<option' + (s === c.status ? ' selected' : '') + '>' + s + '</option>').join('') + '</select>',
        '<button class="btn btn-outline btn-sm" data-enr="' + c._id + '">Students</button> <button class="btn btn-outline btn-sm" style="color:#D64545;" data-del="' + c._id + '">Delete</button>']),
      'No courses yet. Click "New course" to create one.');
    list.querySelectorAll('[data-st]').forEach((s) => s.addEventListener('change', async () => {
      try { await api('/admin/courses/' + s.getAttribute('data-st'), { method: 'PUT', body: { status: s.value } }); SE.toast('Status updated'); } catch (e) { SE.toast(e.message); load(); }
    }));
    list.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      const c = courses.find((x) => x._id === b.getAttribute('data-del'));
      if (!confirm('Delete "' + c.title + '"? Students lose access to it.')) return;
      try { await api('/admin/courses/' + c._id, { method: 'DELETE' }); load(); } catch (e) { SE.toast(e.message); }
    }));
    list.querySelectorAll('[data-enr]').forEach((b) => b.addEventListener('click', () => enrolModal(b.getAttribute('data-enr'))));
  }

  document.getElementById('newCourse').addEventListener('click', () => {
    if (!mentors.length) return SE.toast('Create a mentor first (People page)');
    const m = AD.modal('New course',
      AD.errBox + AD.field('Title', '<input id="c-title" type="text">') +
      AD.field('Description', '<textarea id="c-desc" rows="3"></textarea>') +
      AD.field('Category', '<input id="c-cat" type="text" placeholder="e.g. Web Development">') +
      AD.field('Mentor', '<select id="c-mentor">' + AD.opts(mentors, (x) => x._id, (x) => x.name + ' (' + x.email + ')') + '</select>') +
      AD.field('Level', '<select id="c-level"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select>') +
      AD.field('Price in \u20B9 (0 = free)', '<input id="c-price" type="number" min="0" value="0">') +
      '<button class="btn btn-primary btn-block" id="c-save">Create course</button>');
    m.$('#c-save').addEventListener('click', (e) => AD.run(e.target, m.$('.form-err'), async () => {
      const price = Number(m.$('#c-price').value) || 0;
      const body = { title: m.$('#c-title').value.trim(), description: m.$('#c-desc').value.trim(), category: m.$('#c-cat').value.trim(), mentor: m.$('#c-mentor').value, level: m.$('#c-level').value, price, isFree: price === 0 };
      if (!body.title || !body.mentor) throw new Error('Title and mentor are required');
      await api('/admin/courses', { method: 'POST', body });
      m.close(); SE.toast('Course created (status: draft)'); load();
    }, 'Creating...'));
  });

  function enrolModal(id) {
    const c = courses.find((x) => x._id === id);
    const m = AD.modal('Students in "' + SE.esc(c.title) + '"', '<div id="enrBody"></div>');
    function paint() {
      const ids = new Set((c.enrolledStudents || []).map(String));
      const enrolled = students.filter((s) => ids.has(String(s._id)));
      const free = students.filter((s) => !ids.has(String(s._id)));
      m.$('#enrBody').innerHTML =
        '<div class="flex gap-8 mb-16"><select id="addSel" style="flex:1; border:1.5px solid var(--border); border-radius:12px; padding:10px; background:var(--paper); color:var(--ink-900);">' + AD.opts(free, (s) => s._id, (s) => s.name + ' (' + s.email + ')', free.length ? 'Choose a student...' : 'All students enrolled') + '</select><button class="btn btn-primary btn-sm" id="addBtn">Enrol</button></div>' +
        (enrolled.length ? enrolled.map((s) => '<div class="list-row"><div style="flex:1;"><h5 style="font-size:13.5px; font-weight:700;">' + SE.esc(s.name) + '</h5><p class="small muted">' + SE.esc(s.email) + '</p></div><button class="btn btn-outline btn-sm" style="color:#D64545;" data-rm="' + s._id + '">Remove</button></div>').join('') : '<p class="small muted">No students enrolled yet.</p>');
      m.$('#addBtn').addEventListener('click', async () => {
        const sid = m.$('#addSel').value; if (!sid) return;
        try { await api('/admin/courses/' + id + '/enroll', { method: 'POST', body: { studentId: sid } }); c.enrolledStudents = (c.enrolledStudents || []).concat(sid); paint(); draw(); } catch (e) { SE.toast(e.message); }
      });
      m.$$('[data-rm]').forEach((b) => b.addEventListener('click', async () => {
        const sid = b.getAttribute('data-rm');
        try { await api('/admin/courses/' + id + '/enroll/' + sid, { method: 'DELETE' }); c.enrolledStudents = c.enrolledStudents.filter((x) => String(x) !== sid); paint(); draw(); } catch (e) { SE.toast(e.message); }
      }));
    }
    paint();
  }
  load();
})();
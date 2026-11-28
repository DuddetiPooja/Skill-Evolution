(function () {
  const root = document.getElementById('adminRoot');
  const STAGES = ['Applied', 'Shortlisted', 'Onboarded', 'In Progress', 'Completed'];
  let items = [], students = [];
  root.innerHTML = AD.head('Internships', 'Track every student\'s internship pipeline', '<button class="btn btn-primary btn-sm" id="addI">+ Add internship</button>') + '<div class="card" id="list"><p class="small muted card-pad">Loading...</p></div>';
  const list = document.getElementById('list');

  async function load() {
    try { [items, students] = await Promise.all([api('/admin/internships'), api('/admin/students?limit=200')]); items = items || []; students = students || []; draw(); } catch (e) { AD.fail(list, e); }
  }
  function draw() {
    list.innerHTML = AD.table(['Student', 'Company', 'Role', 'Stage', 'Updated', 'Actions'], items.map((it) => [
      SE.esc(it.student && it.student.name || '\u2014'), SE.esc(it.company), SE.esc(it.role),
      '<select data-stage="' + it._id + '" style="border:1.5px solid var(--border); border-radius:10px; padding:6px 8px; background:var(--paper); color:var(--ink-900);">' + STAGES.map((s) => '<option' + (s === it.currentStage ? ' selected' : '') + '>' + s + '</option>').join('') + '</select>',
      AD.fmt(it.stageDates && it.stageDates[it.currentStage] || it.updatedAt),
      '<button class="btn btn-outline btn-sm" style="color:#D64545;" data-del="' + it._id + '">Delete</button>']), 'No internships tracked yet.');
    list.querySelectorAll('[data-stage]').forEach((s) => s.addEventListener('change', async () => {
      try { await api('/admin/internships/' + s.getAttribute('data-stage') + '/stage', { method: 'PUT', body: { stage: s.value } }); SE.toast('Stage updated, student notified'); load(); } catch (e) { SE.toast(e.message); load(); }
    }));
    list.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Delete this internship record?')) return;
      try { await api('/admin/internships/' + b.getAttribute('data-del'), { method: 'DELETE' }); load(); } catch (e) { SE.toast(e.message); }
    }));
  }
  document.getElementById('addI').addEventListener('click', () => {
    const m = AD.modal('Add internship', AD.errBox +
      AD.field('Student', '<select id="n-stu">' + AD.opts(students, (s) => s._id, (s) => s.name + ' (' + s.email + ')', 'Choose a student...') + '</select>') +
      AD.field('Company', '<input id="n-co" type="text">') + AD.field('Role', '<input id="n-role" type="text" placeholder="e.g. Frontend Intern">') +
      AD.field('Notes for the student (optional)', '<textarea id="n-notes" rows="3"></textarea>') +
      '<button class="btn btn-primary btn-block" id="n-go">Add</button>');
    m.$('#n-go').addEventListener('click', (e) => AD.run(e.target, m.$('.form-err'), async () => {
      const body = { studentId: m.$('#n-stu').value, company: m.$('#n-co').value.trim(), role: m.$('#n-role').value.trim(), notes: m.$('#n-notes').value.trim() };
      if (!body.studentId || !body.company || !body.role) throw new Error('Student, company and role are required');
      await api('/admin/internships', { method: 'POST', body });
      m.close(); SE.toast('Internship added'); load();
    }, 'Adding...'));
  });
  load();
})();
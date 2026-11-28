(function () {
  const root = document.getElementById('adminRoot');
  let tab = 'coins', students = [], courses = [];
  root.innerHTML = AD.head('Skill Coins & Certificates', 'Adjust balances and manage issued certificates') + '<div id="tabHost"></div><div id="panel"></div>';
  AD.tabs(document.getElementById('tabHost'), [['coins', 'Skill Coins'], ['certs', 'Certificates']], (t) => { tab = t; draw(); });
  const panel = document.getElementById('panel');
  const sel = 'border:1.5px solid var(--border); border-radius:12px; padding:10px 12px; background:var(--paper); color:var(--ink-900); font-size:13.5px;';

  async function people() {
    if (!students.length) students = (await api('/admin/students?limit=200')) || [];
    if (!courses.length) courses = (await api('/admin/courses?limit=100')) || [];
  }

  async function draw() {
    panel.innerHTML = '<p class="muted small">Loading...</p>';
    try { await people(); tab === 'coins' ? await coins() : await certs(); } catch (e) { AD.fail(panel, e); }
  }

  async function coins() {
    const full = await AD.full('/admin/skill-coins?limit=30');
    const tx = full.data || [], sum = full.summary || {};
    panel.innerHTML =
      '<div class="grid grid-3"><div class="card stat-card"><div><p>Total earned</p><h4>' + AD.num(sum.totalEarned) + '</h4></div></div><div class="card stat-card"><div><p>Total redeemed</p><h4>' + AD.num(sum.totalRedeemed) + '</h4></div></div><div class="card stat-card"><div><p>In circulation</p><h4>' + AD.num(sum.netInCirculation) + '</h4></div></div></div>' +
      '<div class="card card-pad mt-24"><h3 style="font-size:15px; margin-bottom:14px;">Adjust a student\'s balance</h3>' + AD.errBox +
      '<div class="flex gap-12" style="flex-wrap:wrap; align-items:flex-end;">' +
      '<div class="field" style="margin:0; min-width:220px; flex:1;"><label>Student</label><select id="a-stu" style="' + sel + '">' + AD.opts(students, (s) => s._id, (s) => s.name + ' \u00b7 ' + AD.num(s.skillCoins) + ' coins', 'Choose a student...') + '</select></div>' +
      '<div class="field" style="margin:0;"><label>Action</label><select id="a-type" style="' + sel + '"><option value="earn">Add coins</option><option value="redeem">Remove coins</option></select></div>' +
      '<div class="field" style="margin:0; width:110px;"><label>Amount</label><input id="a-amt" type="number" min="1" style="' + sel + '"></div>' +
      '<div class="field" style="margin:0; min-width:200px; flex:1;"><label>Reason (optional)</label><input id="a-note" type="text" style="' + sel + '"></div>' +
      '<button class="btn btn-primary btn-sm" id="a-go">Apply</button></div></div>' +
      '<div class="card mt-24"><div class="card-pad" style="padding-bottom:0;"><h3 style="font-size:15px;">Recent transactions</h3></div>' +
      AD.table(['Student', 'Type', 'Amount', 'Reason', 'Date'], tx.map((t) => [SE.esc(t.student && t.student.name || '\u2014'), '<span class="tag ' + (t.type === 'earn' ? 'tag-green' : 'tag-red') + '">' + (t.type === 'earn' ? 'Earned' : 'Spent') + '</span>', AD.num(t.amount), SE.esc(t.reason + (t.note ? ' \u00b7 ' + t.note : '')), AD.fmt(t.createdAt)]), 'No transactions yet.') + '</div>';
    document.getElementById('a-go').addEventListener('click', (e) => AD.run(e.target, panel.querySelector('.form-err'), async () => {
      const studentId = document.getElementById('a-stu').value, amount = Number(document.getElementById('a-amt').value);
      if (!studentId || !(amount > 0)) throw new Error('Choose a student and enter an amount above 0');
      const out = await api('/admin/skill-coins/adjust', { method: 'POST', body: { studentId, amount, type: document.getElementById('a-type').value, note: document.getElementById('a-note').value.trim() } });
      const st = students.find((s) => s._id === studentId); if (st) st.skillCoins = out.newBalance;
      SE.toast('Done. New balance: ' + AD.num(out.newBalance)); draw();
    }, 'Applying...'));
  }

  async function certs() {
    const list = (await api('/admin/certificates?limit=100')) || [];
    panel.innerHTML =
      '<div class="flex-between mb-16"><p class="muted small">' + list.length + ' certificate' + (list.length === 1 ? '' : 's') + ' issued</p><button class="btn btn-primary btn-sm" id="issue">+ Issue certificate</button></div>' +
      '<div class="card">' + AD.table(['Certificate ID', 'Student', 'Course', 'Issued', 'Actions'], list.map((c) => [SE.esc(c.certificateId), SE.esc(c.student && c.student.name || '\u2014'), SE.esc(c.course && c.course.title || '\u2014'), AD.fmt(c.issuedAt || c.createdAt), '<button class="btn btn-outline btn-sm" style="color:#D64545;" data-rev="' + c._id + '">Revoke</button>']), 'No certificates issued yet.') + '</div>';
    panel.querySelectorAll('[data-rev]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Revoke this certificate? The student will no longer see it.')) return;
      try { await api('/admin/certificates/' + b.getAttribute('data-rev'), { method: 'DELETE' }); draw(); } catch (e) { SE.toast(e.message); }
    }));
    document.getElementById('issue').addEventListener('click', () => {
      const m = AD.modal('Issue certificate', AD.errBox +
        AD.field('Student', '<select id="i-stu">' + AD.opts(students, (s) => s._id, (s) => s.name + ' (' + s.email + ')', 'Choose a student...') + '</select>') +
        AD.field('Course', '<select id="i-course">' + AD.opts(courses, (c) => c._id, (c) => c.title, 'Choose a course...') + '</select>') +
        AD.field('Certificate file link (optional)', '<input id="i-url" type="text" placeholder="https://... or /uploads/certificates/file.pdf">') +
        '<button class="btn btn-primary btn-block" id="i-go">Issue</button>');
      m.$('#i-go').addEventListener('click', (e) => AD.run(e.target, m.$('.form-err'), async () => {
        const body = { studentId: m.$('#i-stu').value, courseId: m.$('#i-course').value, fileUrl: m.$('#i-url').value.trim() };
        if (!body.studentId || !body.courseId) throw new Error('Choose a student and a course');
        await api('/admin/certificates', { method: 'POST', body });
        m.close(); SE.toast('Certificate issued'); draw();
      }, 'Issuing...'));
    });
  }
  draw();
})();
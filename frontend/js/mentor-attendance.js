(function () {
  const $ = (id) => document.getElementById(id);
  let course = null;
  $('date').value = new Date().toISOString().slice(0, 10);

  function drawStudents() {
    const box = $('student-rows');
    const students = (course && course.enrolledStudents) || [];
    $('save-btn').disabled = !students.length;
    box.innerHTML = students.length ? students.map((s) => `<div class="list-row" data-student="${SE.esc(s._id)}">
        <div class="list-ico" style="background:var(--violet-50); color:var(--violet-700); font-weight:700; font-size:12px;">${SE.esc(MT.initials(s.name))}</div>
        <div style="flex:1;"><h5 style="font-size:13.5px; font-weight:700;">${SE.esc(s.name)}</h5><p class="small muted">${SE.esc(s.email)}</p></div>
        <div class="flex gap-8">${['Present', 'Late', 'Absent'].map((st) => `<label class="filter-pill ${st === 'Present' ? 'active' : ''}" style="cursor:pointer;"><input type="radio" name="st-${SE.esc(s._id)}" value="${st}" ${st === 'Present' ? 'checked' : ''} style="display:none;">${st}</label>`).join('')}</div></div>`).join('')
      : MT.empty('No students are enrolled in this course yet.');
  }

  $('student-rows').addEventListener('change', (e) => {
    if (e.target.type !== 'radio') return;
    e.target.closest('.flex').querySelectorAll('.filter-pill').forEach((l) => l.classList.toggle('active', l.contains(e.target) && e.target.checked));
  });

  $('mark-all').addEventListener('click', () => {
    document.querySelectorAll('#student-rows input[value=Present]').forEach((r) => { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); });
  });

  $('att-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!course) return;
    const records = [...document.querySelectorAll('#student-rows [data-student]')].map((row) => ({
      student: row.dataset.student, status: row.querySelector('input:checked').value,
    }));
    if (!records.length) return;
    const btn = $('save-btn'); btn.disabled = true; btn.textContent = 'Saving…';
    try {
      await api('/mentor/attendance', { method: 'POST', body: { courseId: course._id, date: $('date').value, sessionTitle: $('title').value.trim(), records } });
      SE.toast('Attendance saved'); $('title').value = ''; loadHistory();
    } catch (err) { SE.toast(err.message); }
    btn.disabled = false; btn.textContent = 'Save attendance';
  });

  async function loadHistory() {
    const box = $('history');
    if (!course) { box.innerHTML = ''; return; }
    box.innerHTML = MT.empty('Loading…');
    try {
      const sessions = (await api('/mentor/attendance/' + course._id)) || [];
      box.innerHTML = sessions.length ? sessions.map((s) => {
        const c = { Present: 0, Late: 0, Absent: 0 };
        s.records.forEach((r) => { c[r.status] = (c[r.status] || 0) + 1; });
        return `<details class="list-row" style="display:block;">
          <summary style="cursor:pointer; display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <div style="flex:1;"><h5 style="font-size:13.5px; font-weight:700;">${SE.esc(s.sessionTitle || 'Class session')}</h5><p class="small muted">${MT.fmtDate(s.date)}</p></div>
            <span class="tag tag-green">${c.Present} present</span><span class="tag tag-gold">${c.Late} late</span><span class="tag tag-red">${c.Absent} absent</span></summary>
          <div class="small" style="margin-top:10px; display:grid; gap:4px;">${s.records.map((r) => `<div class="flex-between"><span>${SE.esc(r.student ? r.student.name : 'Removed student')}</span><span class="muted">${SE.esc(r.status)}</span></div>`).join('')}</div></details>`;
      }).join('') : MT.empty('No attendance has been marked for this course yet.');
    } catch (err) { box.innerHTML = MT.err(err); }
  }

  MT.courseSelect($('course'), (id, c) => { course = c; drawStudents(); loadHistory(); });
})();

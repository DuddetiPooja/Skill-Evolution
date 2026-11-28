(function () {
  const root = document.getElementById('attRoot');
  const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const tagOf = { Present: 'tag-green', Late: 'tag-gold', Absent: 'tag-red' };

  api('/student/courses').then(async (courses) => {
    courses = courses || [];
    const results = await Promise.all(courses.map((c) => api('/student/attendance/' + c._id).catch(() => ({ sessions: [] }))));
    let rows = [];
    courses.forEach((c, i) => ((results[i] && results[i].sessions) || []).forEach((s) => rows.push({ date: s.date, title: s.sessionTitle, course: c.title, status: s.status })));
    rows.sort((a, b) => new Date(b.date) - new Date(a.date));

    const total = rows.length;
    const n = (st) => rows.filter((r) => r.status === st).length;
    const present = n('Present'), late = n('Late'), absent = n('Absent');
    const pct = total ? Math.round((present / total) * 100) : 0;
    const w = (x) => (total ? (x / total) * 100 : 0).toFixed(1);

    root.innerHTML = `
      <div class="grid grid-4">
        <div class="card stat-card"><div class="stat-ico" style="background:var(--violet-50);"><i data-lucide="trending-up" style="color:var(--violet-600)"></i></div><div><p>Overall Attendance</p><h4>${pct}%</h4></div></div>
        <div class="card stat-card"><div class="stat-ico" style="background:var(--green-bg);"><i data-lucide="calendar-check" style="color:var(--green)"></i></div><div><p>Present</p><h4>${present}</h4></div></div>
        <div class="card stat-card"><div class="stat-ico" style="background:var(--red-bg);"><i data-lucide="calendar-x" style="color:var(--red)"></i></div><div><p>Absent</p><h4>${absent}</h4></div></div>
        <div class="card stat-card"><div class="stat-ico" style="background:var(--gold-bg);"><i data-lucide="clock-3" style="color:var(--gold)"></i></div><div><p>Late</p><h4>${late}</h4></div></div>
      </div>
      <div class="card card-pad mt-24">
        <div class="flex-between mb-16"><h3 style="font-size:15px;">Attendance breakdown</h3><p class="small muted">${present}/${total} classes attended</p></div>
        <div class="progress-track" style="display:flex; height:10px;">
          <div style="width:${w(present)}%; background:var(--green); height:100%;"></div>
          <div style="width:${w(late)}%; background:var(--gold); height:100%;"></div>
          <div style="width:${w(absent)}%; background:var(--red); height:100%;"></div>
        </div>
        <div class="flex gap-16 mt-16 small muted">
          <span><span class="legend-dot" style="background:var(--green);"></span>Present</span>
          <span><span class="legend-dot" style="background:var(--gold);"></span>Late</span>
          <span><span class="legend-dot" style="background:var(--red);"></span>Absent</span>
        </div>
      </div>
      <div class="card mt-24" style="overflow-x:auto;">
        <div class="card-pad" style="padding-bottom:0;"><h3 style="font-size:15px;">Recent history</h3></div>
        ${rows.length ? `<table class="table" style="padding:0 4px;">
          <thead><tr><th>Date</th><th>Course</th><th>Session</th><th>Status</th></tr></thead>
          <tbody>${rows.slice(0, 30).map((r) => `<tr><td>${fmt(r.date)}</td><td>${SE.esc(r.course)}</td><td>${SE.esc(r.title || '\u2014')}</td><td><span class="tag ${tagOf[r.status] || ''}">${SE.esc(r.status)}</span></td></tr>`).join('')}</tbody>
        </table>` : '<p class="small muted card-pad">No attendance has been recorded for you yet.</p>'}
      </div>`;
    if (window.lucide) lucide.createIcons();
  }).catch((e) => { root.innerHTML = `<p class="small" style="color:#D64545;">${SE.esc(e.message)}</p>`; });
})();
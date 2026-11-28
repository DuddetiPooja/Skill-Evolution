(function () {
  const $ = (id) => document.getElementById(id);
  const pctBar = (pct, color) => `<div style="display:flex; align-items:center; gap:8px; min-width:110px;"><div class="progress-track" style="flex:1;"><div class="progress-fill" style="width:${Math.min(100, pct)}%; background:${color};"></div></div><span class="small">${Math.round(pct)}%</span></div>`;
  const color = (p) => (p >= 75 ? 'var(--green)' : p >= 50 ? 'var(--gold)' : 'var(--red)');

  async function load(courseId) {
    const box = $('report-body');
    if (!courseId) { box.innerHTML = MT.empty('Select a course.'); return; }
    box.innerHTML = MT.empty('Loading…');
    try {
      const rows = (await api('/mentor/student-reports/' + courseId)) || [];
      if (!rows.length) { box.innerHTML = MT.empty('No students are enrolled in this course yet.'); return; }
      const avgAtt = rows.reduce((s, r) => s + r.attendancePercent, 0) / rows.length;
      $('summary').innerHTML = `<span class="tag tag-blue">${rows.length} students</span> <span class="tag tag-green">Avg attendance ${Math.round(avgAtt)}%</span>`;
      box.innerHTML = `<div style="overflow-x:auto;"><table class="table"><thead><tr><th>Student</th><th>Assignments</th><th>Avg marks</th><th>Attendance</th></tr></thead><tbody>${rows.map((r) => {
        const subPct = r.totalAssignments ? (r.assignmentsSubmitted / r.totalAssignments) * 100 : 0;
        return `<tr><td><strong>${SE.esc(r.student.name)}</strong><div class="small muted">${SE.esc(r.student.email)}</div></td>
          <td>${r.assignmentsSubmitted} / ${r.totalAssignments}${pctBar(subPct, color(subPct))}</td>
          <td>${r.avgMarks ? r.avgMarks.toFixed(1) : '—'}</td>
          <td>${pctBar(r.attendancePercent, color(r.attendancePercent))}</td></tr>`;
      }).join('')}</tbody></table></div>`;
    } catch (e) { box.innerHTML = MT.err(e); }
  }
  MT.courseSelect($('course'), (id) => { $('summary').innerHTML = ''; load(id); });
})();

(function () {
  const root = document.getElementById('adminRoot');
  root.innerHTML = AD.head('Reports', 'A snapshot of the whole platform', '<div class="flex gap-8"><button class="btn btn-outline btn-sm" id="csv">Download CSV</button><button class="btn btn-outline btn-sm" id="print">Print</button></div>') + '<div id="body"><p class="muted small">Loading...</p></div>';
  const body = document.getElementById('body');
  Promise.allSettled([api('/admin/reports/summary'), api('/admin/analytics/assignment-completion'), api('/admin/analytics/course-progress'), api('/admin/analytics/revenue')]).then((res) => {
    if (res[0].status !== 'fulfilled') return AD.fail(body, res[0].reason);
    const s = res[0].value, comp = res[1].value || [], prog = res[2].value || [], rev = res[3].value;
    const items = [['Students', s.totalStudents], ['Mentors', s.totalMentors], ['Courses', s.totalCourses], ['Assignments', s.totalAssignments], ['Submissions', s.totalSubmissions], ['Attendance sessions', s.attendanceSessions]];
    body.innerHTML = '<p class="small muted mb-16">Generated ' + AD.fmt(s.generatedAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + '</p>' +
      '<div class="grid grid-3">' + items.map((i) => '<div class="card stat-card"><div><p>' + i[0] + '</p><h4>' + AD.num(i[1]) + '</h4></div></div>').join('') + '</div>' +
      '<div class="card mt-24"><div class="card-pad" style="padding-bottom:0;"><h3 style="font-size:15px;">Course progress</h3></div>' + AD.table(['Course', 'Students', 'Lessons', 'Avg progress'], prog.map((c) => [SE.esc(c.course), c.enrolledStudents, c.totalLessons, c.avgProgressPercent + '%']), 'No courses yet.') + '</div>' +
      '<div class="card mt-24"><div class="card-pad" style="padding-bottom:0;"><h3 style="font-size:15px;">Assignment completion</h3></div>' + AD.table(['Assignment', 'Course', 'Due', 'Submitted', 'Reviewed', 'Rate'], comp.map((a) => [SE.esc(a.assignment), SE.esc(a.course), AD.fmt(a.dueDate), a.submittedCount + '/' + a.eligibleStudents, a.reviewedCount, a.completionRate + '%']), 'No assignments yet.') + '</div>' +
      (rev ? '<div class="card mt-24"><div class="card-pad" style="padding-bottom:0;"><h3 style="font-size:15px;">Revenue by course</h3></div>' + AD.table(['Course', 'Price', 'Enrolments', 'Revenue'], rev.byCourse.map((c) => [SE.esc(c.course), AD.money(c.price), c.enrollments, AD.money(c.revenue)]), 'No paid courses.') + '</div>' : '');
    document.getElementById('csv').addEventListener('click', () => {
      const rows = [['Metric', 'Value']].concat(items.map((i) => [i[0], i[1]])).concat([[], ['Course', 'Students', 'Lessons', 'Avg progress %']], prog.map((c) => [c.course, c.enrolledStudents, c.totalLessons, c.avgProgressPercent]), [[], ['Assignment', 'Course', 'Submitted', 'Eligible', 'Rate %']], comp.map((a) => [a.assignment, a.course, a.submittedCount, a.eligibleStudents, a.completionRate]));
      const csv = rows.map((r) => r.map((v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(',')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'skill-evolution-report.csv'; a.click();
    });
    document.getElementById('print').addEventListener('click', () => window.print());
  });
})();
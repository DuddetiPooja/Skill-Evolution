(function () {
  const $ = (id) => document.getElementById(id);
  const stats = [
    ['totalCourses', 'My Courses', 'book-open', 'var(--violet-50)', 'var(--violet-600)', 'mentor-content.html'],
    ['totalStudents', 'Enrolled Students', 'users', 'var(--green-bg)', 'var(--green)', 'mentor-reports.html'],
    ['pendingReviews', 'Pending Reviews', 'clipboard-check', 'var(--gold-bg)', 'var(--gold)', 'mentor-assignments.html'],
    ['lessonsUploaded', 'Lessons Uploaded', 'video', 'var(--blue-bg)', 'var(--blue)', 'mentor-content.html'],
  ];
  api('/mentor/dashboard').then((d) => {
    $('stat-grid').innerHTML = stats.map((s) => `<a href="${s[5]}" class="card stat-card">
      <div class="stat-ico" style="background:${s[3]};"><i data-lucide="${s[2]}" style="color:${s[4]}"></i></div>
      <div><p>${s[1]}</p><h4>${Number(d[s[0]] || 0).toLocaleString()}</h4></div></a>`).join('');
    $('assign-count').textContent = d.totalAssignments || 0;
    MT.icons();
  }).catch((e) => { $('stat-grid').innerHTML = MT.err(e); });

  MT.courses().then((list) => {
    $('course-list').innerHTML = list.length ? list.map((c) => `<div class="list-row">
        <div class="list-ico" style="background:var(--violet-50);"><i data-lucide="book-open" style="color:var(--violet-600)" width="19" height="19"></i></div>
        <div style="flex:1;"><h5 style="font-size:13.5px; font-weight:700;">${SE.esc(c.title)}</h5>
          <p class="small muted">${(c.enrolledStudents || []).length} students · ${c.totalLessons || 0} lessons</p></div>
        <span class="tag ${MT.statusTag(c.status)}">${SE.esc(c.status)}</span>
        <a class="btn btn-outline btn-sm" href="mentor-content.html?course=${SE.esc(c._id)}">Open</a></div>`).join('')
      : MT.empty('No courses are assigned to you yet. Ask an admin to assign you a course.');
    MT.icons();
  }).catch((e) => { $('course-list').innerHTML = MT.err(e); });
})();
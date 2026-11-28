(function () {
  const root = document.getElementById('adminRoot');
  root.innerHTML = AD.head('Admin Dashboard', 'Platform overview and analytics') + '<div id="statGrid" class="grid grid-4"></div><div id="rest"></div>';
  const ok = (r) => (r.status === 'fulfilled' ? r.value : null);

  Promise.allSettled([
    api('/admin/dashboard'),
    api('/admin/analytics/student-growth?range=30'),
    AD.full('/admin/analytics/active-students?range=30'),
    api('/admin/analytics/course-progress'),
    api('/admin/analytics/assignment-completion'),
    api('/admin/analytics/revenue'),
    api('/admin/leaderboard?limit=5'),
  ]).then((res) => {
    const [stats, growth, active, progress, completion, revenue, board] = res.map(ok);
    if (!stats) { AD.fail(root, res[0].reason); return; }
    const card = (icon, color, bg, label, val, sub) => '<div class="card stat-card"><div class="stat-ico" style="background:' + bg + ';"><i data-lucide="' + icon + '" style="color:' + color + '"></i></div><div><p>' + label + '</p><h4>' + val + '</h4>' + (sub ? '<span class="delta small">' + sub + '</span>' : '') + '</div></div>';
    document.getElementById('statGrid').innerHTML =
      card('users', 'var(--violet-600)', 'var(--violet-50)', 'Students', AD.num(stats.totalStudents), '+' + stats.newStudentsThisMonth + ' this month') +
      card('graduation-cap', 'var(--blue)', 'var(--blue-bg)', 'Mentors', AD.num(stats.totalMentors)) +
      card('book-open', 'var(--green)', 'var(--green-bg)', 'Courses', AD.num(stats.totalCourses), stats.publishedCourses + ' published') +
      card('clipboard-check', 'var(--gold)', 'var(--gold-bg)', 'Pending reviews', AD.num(stats.pendingReviews), stats.assignmentsThisWeek + ' new assignments') +
      card('coins', 'var(--gold)', 'var(--gold-bg)', 'Skill Coins issued', AD.num(stats.totalSkillCoinsIssued));

    const sec = document.getElementById('rest');
    sec.innerHTML =
      '<div class="grid grid-2 mt-24"><div class="card card-pad"><h3 style="font-size:15px; margin-bottom:12px;">New students (last 30 days)</h3><div id="chGrowth"></div></div>' +
      '<div class="card card-pad"><h3 style="font-size:15px; margin-bottom:4px;">Active students (last 30 days)</h3><p class="small muted mb-8" id="actSum"></p><div id="chActive"></div></div></div>' +
      '<div class="grid grid-2 mt-24"><div class="card card-pad"><h3 style="font-size:15px; margin-bottom:14px;">Average course progress</h3><div id="chProg"></div></div>' +
      '<div class="card card-pad"><h3 style="font-size:15px; margin-bottom:14px;">Assignment submission rate</h3><div id="chComp"></div></div></div>' +
      '<div class="grid grid-2 mt-24"><div class="card card-pad"><h3 style="font-size:15px; margin-bottom:6px;">Revenue</h3><p class="small muted mb-16" id="revSum"></p><div id="chRev"></div></div>' +
      '<div class="card card-pad"><h3 style="font-size:15px; margin-bottom:14px;">Top students</h3><div id="chBoard"></div></div></div>';

    if (growth) AD.line(document.getElementById('chGrowth'), growth.map((d) => d.date), [{ name: 'New students', color: 'var(--violet-600)', values: growth.map((d) => d.newStudents) }]);
    else document.getElementById('chGrowth').innerHTML = '<p class="small muted">Could not load.</p>';
    if (active && active.data) {
      document.getElementById('actSum').textContent = 'Today ' + active.summary.dau + ' \u00b7 last 7 days ' + active.summary.wau;
      AD.line(document.getElementById('chActive'), active.data.map((d) => d.date), [{ name: 'Active students', color: 'var(--green)', values: active.data.map((d) => d.activeStudents) }]);
    } else document.getElementById('chActive').innerHTML = '<p class="small muted">Could not load.</p>';
    AD.bars(document.getElementById('chProg'), (progress || []).map((c) => ({ label: c.course, value: c.avgProgressPercent, text: c.avgProgressPercent + '% \u00b7 ' + c.enrolledStudents + ' students' })));
    AD.bars(document.getElementById('chComp'), (completion || []).slice(0, 8).map((a) => ({ label: a.assignment, value: a.completionRate, text: a.submittedCount + '/' + a.eligibleStudents + ' (' + a.completionRate + '%)' })));
    if (revenue) {
      document.getElementById('revSum').textContent = AD.money(revenue.totalRevenue) + ' from ' + AD.num(revenue.totalEnrollments) + ' paid enrolments';
      const top = Math.max(1, ...revenue.byCourse.map((c) => c.revenue));
      AD.bars(document.getElementById('chRev'), revenue.byCourse.map((c) => ({ label: c.course, value: c.revenue, text: AD.money(c.revenue) })), top);
    } else document.getElementById('chRev').innerHTML = '<p class="small muted">Could not load.</p>';
    document.getElementById('chBoard').innerHTML = board && board.length ? board.map((s, i) => '<div class="list-row"><div class="list-ico" style="background:var(--violet-50); font-weight:800; color:var(--violet-600);">' + (i + 1) + '</div><div style="flex:1;"><h5 style="font-size:13.5px; font-weight:700;">' + SE.esc(s.name) + '</h5></div><span class="tag tag-gold">' + AD.num(s.skillCoins) + ' coins</span></div>').join('') : '<p class="small muted">No students yet.</p>';
    if (window.lucide) lucide.createIcons();
  });
})();
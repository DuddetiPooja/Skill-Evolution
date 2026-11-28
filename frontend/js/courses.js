(function () {
  const pal = [['#0B1220','#122036','#61DAFB'],['#1a0f08','#2b1c10','#E76F00'],['#0d1730','#131b3a','#3E8DF3'],['#2a1246','#3a1a5c','#D4A9FF'],['#071f14','#0f2e20','#67D389'],['#241606','#3a260c','#F0A93A'],['#160b2e','#221244','#7C4DF0'],['#2c0d0a','#3d130e','#F0553F']];
  const ico = ['atom','coffee','braces','palette','server','database','smartphone','shield-check'];
  let courses = [];

  const statusOf = (c) => {
    if (c.totalLessons > 0 && c.progressPercent >= 100) return { key: 'completed', label: 'Completed', tag: 'tag-green' };
    if (!c.progressPercent) return { key: 'new', label: 'Not Started', tag: 'tag-gold' };
    return { key: 'progress', label: 'In Progress', tag: 'tag-blue' };
  };

  function card(c, i) {
    const st = statusOf(c), p = pal[i % pal.length];
    const t = c.thumbnail ? (/^https?:/.test(c.thumbnail) ? c.thumbnail : fileUrl(c.thumbnail)).replace(/['"()]/g, '') : '';
    const bg = t ? `url('${t}') center/cover` : `linear-gradient(150deg,${p[0]},${p[1]})`;
    const icon = t ? '' : `<i data-lucide="${ico[i % ico.length]}" width="44" height="44" style="color:${p[2]}"></i>`;
    const meta = [c.category, c.mentor && c.mentor.name].filter(Boolean).map(SE.esc).join(' &middot; ');
    return `
      <a href="course-details.html?id=${c._id}" class="card course-card">
        <div class="course-thumb" style="background:${bg};">
          <span class="badge tag ${st.tag}">${st.label}</span>${icon}
        </div>
        <div class="course-body">
          <h4>${SE.esc(c.title)}</h4><p class="meta">${meta}</p>
          <div class="course-progress-row"><div class="progress-track" style="flex:1;"><div class="progress-fill" style="width:${c.progressPercent}%"></div></div><span>${c.progressPercent}%</span></div>
        </div>
      </a>`;
  }

  function render() {
    const q = ((document.getElementById('courseSearch') || {}).value || '').trim().toLowerCase();
    const list = courses.filter((c) => !q || (c.title + ' ' + (c.category || '')).toLowerCase().includes(q));
    const groups = {
      all: list,
      progress: list.filter((c) => statusOf(c).key === 'progress'),
      completed: list.filter((c) => statusOf(c).key === 'completed'),
      new: list.filter((c) => statusOf(c).key === 'new'),
    };
    Object.keys(groups).forEach((k) => {
      document.getElementById('p-' + k).innerHTML = groups[k].length
        ? groups[k].map((c) => card(c, courses.indexOf(c))).join('')
        : `<p class="muted small" style="grid-column:1/-1;">${courses.length ? 'No courses here.' : 'You are not enrolled in any course yet.'}</p>`;
      document.querySelector(`[data-n="${k}"]`).textContent = groups[k].length;
    });
    const done = courses.filter((c) => statusOf(c).key === 'completed').length;
    document.getElementById('coursesSummary').textContent = `${courses.length} course${courses.length === 1 ? '' : 's'} enrolled \u00b7 ${done} completed`;
    if (window.lucide) lucide.createIcons();
  }

  document.getElementById('courseSearch').addEventListener('input', render);
  api('/student/courses')
    .then((d) => { courses = d || []; render(); })
    .catch((e) => { document.getElementById('coursesSummary').textContent = e.message; });
})();
(function () {
  const root = document.getElementById('cdRoot');
  const id = SE.param('id');
  if (!id) { location.href = 'courses.html'; return; }
  const fail = (m) => {
    root.innerHTML = `<a href="courses.html" class="flex gap-8 small muted mb-16">&larr; Back to My Courses</a><div class="card card-pad"><p class="muted">${SE.esc(m)}</p></div>`;
  };

  Promise.all([api('/student/courses'), api('/student/courses/' + id + '/lessons')]).then(([courses, lessons]) => {
    const c = (courses || []).find((x) => x._id === id);
    if (!c) return fail('Course not found.');
    lessons = lessons || [];
    const videos = lessons.filter((l) => l.type === 'video');
    const notes = lessons.filter((l) => l.type === 'note');
    const totalSec = videos.reduce((s, l) => s + (l.duration || 0), 0);
    const doneVideos = videos.filter((l) => l.isCompleted).length;
    const pct = c.progressPercent || 0;
    const next = videos.find((l) => !l.isCompleted) || videos[0];
    const mentor = c.mentor || {};
    const vlink = (l) => `video-player.html?course=${id}&lesson=${l._id}`;

    const rows = lessons.length ? lessons.map((l, i) => {
      const isVideo = l.type === 'video';
      const href = isVideo ? vlink(l) : fileUrl(l.fileUrl);
      const bg = l.isCompleted ? 'var(--green-bg)' : 'var(--violet-50)';
      const icon = l.isCompleted ? 'check' : (isVideo ? 'play' : 'file-text');
      const color = l.isCompleted ? 'var(--green)' : 'var(--violet-600)';
      const meta = isVideo ? 'Video' + (l.duration ? ' &middot; ' + SE.mmss(l.duration) : '') : 'Notes / resource';
      const right = l.isCompleted ? '<span class="small muted">Completed</span>' : (isVideo ? '<span class="tag tag-blue">Start</span>' : '<span class="small muted">Open</span>');
      return `<a href="${href}" ${isVideo ? '' : 'target="_blank"'} class="list-row" style="cursor:pointer;">
        <div class="list-ico" style="background:${bg};"><i data-lucide="${icon}" style="color:${color}" width="18" height="18"></i></div>
        <div style="flex:1;"><h5 style="font-size:13.5px; font-weight:700;">${i + 1}. ${SE.esc(l.title)}</h5><p class="small muted">${meta}</p></div>${right}</a>`;
    }).join('') : '<p class="muted small">Your mentor has not added lessons yet.</p>';

    const resources = notes.length ? notes.map((l) => `
      <a href="${fileUrl(l.fileUrl)}" target="_blank" class="list-row">
        <div class="list-ico" style="background:var(--blue-bg);"><i data-lucide="file-text" style="color:var(--blue)" width="16" height="16"></i></div>
        <span class="small" style="flex:1;">${SE.esc(l.title)}</span><i data-lucide="download" width="15" height="15" class="muted"></i></a>`).join('')
      : '<p class="small muted">No resources yet.</p>';

    const avatar = mentor.avatar
      ? `<img src="${/^https?:/.test(mentor.avatar) ? mentor.avatar : fileUrl(mentor.avatar)}" class="avatar" style="width:54px;height:54px;">`
      : `<div style="width:54px;height:54px;border-radius:50%;background:var(--violet-500);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;">${SE.esc((mentor.name || '?').charAt(0).toUpperCase())}</div>`;

    root.innerHTML = `
      <a href="courses.html" class="flex gap-8 small muted mb-16"><i data-lucide="arrow-left" width="15" height="15"></i> Back to My Courses</a>
      <div class="card card-pad fade-up" style="background:linear-gradient(150deg,#0B1220,#122036); color:#fff; border:none;">
        <div class="flex-between">
          <div>
            <span class="tag" style="background:rgba(97,218,251,.15); color:#61DAFB;">${SE.esc(c.category || 'Course')}</span>
            <h2 style="font-size:26px; margin:14px 0 8px;">${SE.esc(c.title)}</h2>
            <div class="flex gap-16 mt-16 small" style="color:rgba(255,255,255,.7);">
              ${mentor.name ? `<span class="flex gap-8"><i data-lucide="user" width="15" height="15"></i> ${SE.esc(mentor.name)}</span>` : ''}
              ${totalSec ? `<span class="flex gap-8"><i data-lucide="clock" width="15" height="15"></i> ${SE.hm(totalSec)} total</span>` : ''}
              <span class="flex gap-8"><i data-lucide="layers" width="15" height="15"></i> ${lessons.length} lesson${lessons.length === 1 ? '' : 's'}</span>
            </div>
          </div>
          <div class="center" style="flex-direction:column; gap:10px;">
            <svg width="88" height="88" viewBox="0 0 88 88">
              <circle cx="44" cy="44" r="38" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="9"/>
              <circle cx="44" cy="44" r="38" fill="none" stroke="#9B6FF2" stroke-width="9" stroke-linecap="round" stroke-dasharray="238" stroke-dashoffset="${Math.round(238 * (1 - pct / 100))}" transform="rotate(-90 44 44)"/>
              <text x="44" y="50" text-anchor="middle" font-size="18" font-weight="800" fill="#fff" font-family="Plus Jakarta Sans">${pct}%</text>
            </svg>
            ${next ? `<a href="${vlink(next)}" class="btn" style="background:#fff; color:var(--ink-950);">${pct >= 100 ? 'Watch Again' : (pct > 0 ? 'Resume Learning' : 'Start Learning')}</a>` : ''}
          </div>
        </div>
      </div>
      <div class="grid grid-main-side mt-24">
        <div>
          <div class="tabs" id="cdTabs">
            <button class="tab active" data-tab-target="curriculum">Curriculum</button>
            <button class="tab" data-tab-target="overview">Overview</button>
          </div>
          <div id="cdPanels">
            <div data-tab-panel="curriculum" class="card card-pad">${rows}</div>
            <div data-tab-panel="overview" class="card card-pad" style="display:none;">
              <h4 style="font-size:15px; margin-bottom:10px;">Your progress</h4>
              <div class="grid grid-2 gap-12 small">
                <span class="flex gap-8"><i data-lucide="video" width="15" height="15" style="color:var(--violet-600)"></i> ${videos.length} video lesson${videos.length === 1 ? '' : 's'}</span>
                <span class="flex gap-8"><i data-lucide="file-text" width="15" height="15" style="color:var(--violet-600)"></i> ${notes.length} note${notes.length === 1 ? '' : 's'} / resource${notes.length === 1 ? '' : 's'}</span>
                <span class="flex gap-8"><i data-lucide="check" width="15" height="15" style="color:var(--green)"></i> ${doneVideos} of ${videos.length} videos completed</span>
                <span class="flex gap-8"><i data-lucide="tag" width="15" height="15" style="color:var(--violet-600)"></i> ${SE.esc(c.category || 'General')}</span>
              </div>
            </div>
          </div>
        </div>
        <div>
          <div class="card card-pad mb-16">
            <h4 style="font-size:14.5px; margin-bottom:14px;">Your Instructor</h4>
            <div class="flex gap-12">${avatar}<div><h5 style="font-size:14px; font-weight:700;">${SE.esc(mentor.name || 'Instructor')}</h5><p class="small muted">Course mentor</p></div></div>
          </div>
          <div class="card card-pad"><h4 style="font-size:14.5px; margin-bottom:14px;">Course Resources</h4>${resources}</div>
        </div>
      </div>`;
    SE.bindTabs(document.getElementById('cdTabs'), document.getElementById('cdPanels'));
    if (window.lucide) lucide.createIcons();
  }).catch((e) => fail(e.message));
})();
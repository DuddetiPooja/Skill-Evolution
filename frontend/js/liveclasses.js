(function () {
  const upEl = document.getElementById('upcoming-grid'), pastEl = document.getElementById('past-list');
  const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  // "10:00", "10:00 AM", "2:30 pm" -> minutes since midnight
  function mins(t) {
    const m = /^\s*(\d{1,2}):(\d{2})\s*(am|pm)?/i.exec(t || '');
    if (!m) return 0;
    let h = parseInt(m[1], 10);
    const ap = (m[3] || '').toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    return h * 60 + parseInt(m[2], 10);
  }
  function at(c, t) {
    const d = new Date(c.date);
    const local = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return local.getTime() + mins(t) * 60000;
  }

  api('/student/live-classes').then((list) => {
    const now = Date.now();
    const all = (list || []).map((c) => Object.assign({}, c, { startsAt: at(c, c.startTime), endsAt: at(c, c.endTime) }));
    const upcoming = all.filter((c) => c.status !== 'cancelled' && c.status !== 'completed' && c.endsAt >= now).sort((a, b) => a.startsAt - b.startsAt);
    const past = all.filter((c) => !upcoming.includes(c)).sort((a, b) => b.startsAt - a.startsAt);

    upEl.innerHTML = upcoming.length ? upcoming.map((c) => `
      <div class="card card-pad">
        <div class="flex gap-12" style="align-items:flex-start;">
          <div class="stat-ico" style="background:var(--violet-50); width:44px; height:44px;"><i data-lucide="video" style="color:var(--violet-600)" width="19" height="19"></i></div>
          <div><h5 style="font-size:13.5px; font-weight:700;">${SE.esc(c.title)}</h5>
            <p class="small muted mt-8">with ${SE.esc((c.mentor && c.mentor.name) || 'your mentor')}${c.course ? ' &middot; ' + SE.esc(c.course.title) : ''}</p>
            <p class="small muted" style="margin-top:2px;">${fmtDate(c.date)} &middot; ${SE.esc(c.startTime)} &ndash; ${SE.esc(c.endTime)}</p></div>
        </div>
        <div class="mt-16"><span class="countdown-chip" data-countdown="${c.startsAt}"><i data-lucide="clock" width="12" height="12"></i><span class="cc-text">--</span></span></div>
        ${c.meetingLink
          ? `<a href="${SE.esc(c.meetingLink)}" target="_blank" rel="noopener" class="btn btn-outline btn-block btn-sm mt-16 join-btn" data-starts="${c.startsAt}">Join</a>`
          : '<button class="btn btn-outline btn-block btn-sm mt-16" disabled>Link not added yet</button>'}
      </div>`).join('') : '<p class="muted small" style="grid-column:1/-1;">No upcoming classes scheduled.</p>';

    pastEl.innerHTML = past.length ? past.map((c, i) => `
      <div class="list-row" style="${i === past.length - 1 ? 'border-bottom:none;' : ''}">
        <div class="list-ico" style="background:var(--ink-100);"><i data-lucide="${c.status === 'cancelled' ? 'x-circle' : 'check-circle-2'}" style="color:var(--ink-500)" width="19" height="19"></i></div>
        <div style="flex:1;"><h5 style="font-size:13.5px; font-weight:700;">${SE.esc(c.title)}</h5><p class="small muted mt-8">with ${SE.esc((c.mentor && c.mentor.name) || 'your mentor')} &middot; ${fmtDate(c.date)}</p></div>
        <span class="tag ${c.status === 'cancelled' ? 'tag-red' : 'tag-green'}">${c.status === 'cancelled' ? 'Cancelled' : 'Completed'}</span>
      </div>`).join('') : '<p class="muted small">No past sessions yet.</p>';
    if (window.lucide) lucide.createIcons();

    const pad = (n) => (n < 10 ? '0' + n : '' + n);
    function tick() {
      document.querySelectorAll('[data-countdown]').forEach((chip) => {
        const target = parseInt(chip.getAttribute('data-countdown'), 10), diff = target - Date.now();
        const text = chip.querySelector('.cc-text'), join = document.querySelector('.join-btn[data-starts="' + target + '"]');
        if (diff <= 0) {
          chip.classList.add('live'); text.textContent = 'Live now';
          if (join) { join.classList.remove('btn-outline'); join.classList.add('btn-primary'); join.textContent = 'Join now'; }
          return;
        }
        const h = Math.floor(diff / 3600000), m = Math.floor((diff % 3600000) / 60000), s = Math.floor((diff % 60000) / 1000), d = Math.floor(h / 24);
        text.textContent = d > 0 ? d + 'd ' + (h % 24) + 'h ' + m + 'm' : pad(h) + ':' + pad(m) + ':' + pad(s);
      });
    }
    tick(); setInterval(tick, 1000);
  }).catch((e) => { upEl.innerHTML = `<p class="small" style="color:#D64545; grid-column:1/-1;">${SE.esc(e.message)}</p>`; });
})();
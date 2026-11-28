(function () {
  const $ = (id) => document.getElementById(id);
  const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const typeMeta = {
    live_class: { label: 'Live class', color: 'var(--violet-600)', bg: 'var(--violet-50)', icon: 'video' },
    assignment_due: { label: 'Assignment due', color: 'var(--red)', bg: 'var(--red-bg)', icon: 'clipboard-list' },
    class_session: { label: 'Class session', color: 'var(--blue)', bg: 'var(--blue-bg)', icon: 'calendar-check' },
  };
  const key = (d) => { const x = new Date(d); return x.getFullYear() + '-' + (x.getMonth() + 1) + '-' + x.getDate(); };

  // ---- Announcements ----
  api('/student/announcements').then((items) => {
    items = items || [];
    $('ann-list').innerHTML = items.length ? items.map((a) => `<div class="card card-pad mb-8" style="margin-bottom:14px;">
        <div class="flex-between"><h5 style="font-size:15px; font-weight:700;">${a.isPinned ? '📌 ' : ''}${SE.esc(a.title)}</h5>${a.isPinned ? '<span class="tag tag-gold">Pinned</span>' : ''}</div>
        <p class="small mt-8" style="line-height:1.6; white-space:pre-line;">${SE.esc(a.message)}</p>
        <p class="small muted mt-12">${SE.esc(a.createdBy ? a.createdBy.name : 'Admin')} · ${fmt(a.createdAt)}${a.expiresAt ? ' · Expires ' + fmt(a.expiresAt) : ''}</p></div>`).join('')
      : '<div class="card card-pad"><p class="muted small">No announcements right now.</p></div>';
  }).catch((e) => { $('ann-list').innerHTML = `<p class="small" style="color:#D64545;">${SE.esc(e.message)}</p>`; });

  // ---- Calendar ----
  let cur = new Date(); cur.setDate(1); cur.setHours(0, 0, 0, 0);
  let byDay = {}, selected = key(new Date());

  async function loadMonth() {
    const from = new Date(cur), to = new Date(cur.getFullYear(), cur.getMonth() + 1, 0, 23, 59, 59);
    $('cal-title').textContent = cur.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    try {
      const events = (await api('/student/calendar?from=' + from.toISOString() + '&to=' + to.toISOString())) || [];
      byDay = {};
      events.forEach((ev) => { (byDay[key(ev.date)] = byDay[key(ev.date)] || []).push(ev); });
    } catch (e) { byDay = {}; SE.toast(e.message); }
    drawGrid(); drawDay();
  }

  function drawGrid() {
    const first = cur.getDay(), days = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate();
    const todayKey = key(new Date());
    let html = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="small muted" style="text-align:center; font-weight:700; padding:6px 0;">${d}</div>`).join('');
    for (let i = 0; i < first; i++) html += '<div></div>';
    for (let d = 1; d <= days; d++) {
      const k = cur.getFullYear() + '-' + (cur.getMonth() + 1) + '-' + d, evs = byDay[k] || [];
      const sel = k === selected, today = k === todayKey;
      html += `<button data-day="${k}" style="aspect-ratio:1/0.85; border-radius:12px; border:1.5px solid ${sel ? 'var(--violet-600)' : 'var(--border)'}; background:${sel ? 'var(--violet-50)' : 'var(--card)'}; color:inherit; cursor:pointer; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px; font:inherit;">
        <span style="font-size:13.5px; font-weight:${today || sel ? 800 : 500}; ${today ? 'color:var(--violet-600);' : ''}">${d}</span>
        <span style="display:flex; gap:3px; height:6px;">${[...new Set(evs.map((e) => e.type))].map((t) => `<i style="width:6px;height:6px;border-radius:50%;background:${(typeMeta[t] || typeMeta.class_session).color};"></i>`).join('')}</span></button>`;
    }
    $('cal-grid').innerHTML = html;
  }

  function drawDay() {
    const evs = byDay[selected] || [], [y, m, d] = selected.split('-').map(Number);
    $('day-title').textContent = new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    $('day-list').innerHTML = evs.length ? evs.map((ev) => {
      const t = typeMeta[ev.type] || typeMeta.class_session;
      const time = ev.startTime ? ev.startTime + (ev.endTime ? ' – ' + ev.endTime : '') : '';
      return `<div class="list-row">
        <div class="list-ico" style="background:${t.bg};"><i data-lucide="${t.icon}" style="color:${t.color}" width="19" height="19"></i></div>
        <div style="flex:1;"><h5 style="font-size:13.5px; font-weight:700;">${SE.esc(ev.title)}</h5>
          <p class="small muted">${t.label}${ev.course ? ' · ' + SE.esc(ev.course) : ''}${time ? ' · ' + SE.esc(time) : ''}${ev.mentor ? ' · ' + SE.esc(ev.mentor) : ''}</p></div>
        ${ev.meetingLink ? `<a class="btn btn-outline btn-sm" href="${SE.esc(ev.meetingLink)}" target="_blank" rel="noopener">Join</a>` : ''}</div>`;
    }).join('') : '<p class="muted small">Nothing scheduled this day.</p>';
    if (window.lucide) lucide.createIcons();
  }

  $('cal-grid').addEventListener('click', (e) => { const b = e.target.closest('[data-day]'); if (b) { selected = b.dataset.day; drawGrid(); drawDay(); } });
  $('cal-prev').addEventListener('click', () => { cur.setMonth(cur.getMonth() - 1); loadMonth(); });
  $('cal-next').addEventListener('click', () => { cur.setMonth(cur.getMonth() + 1); loadMonth(); });
  $('cal-today').addEventListener('click', () => { cur = new Date(); cur.setDate(1); cur.setHours(0, 0, 0, 0); selected = key(new Date()); loadMonth(); });

  SE.bindTabs($('an-tabs'), $('an-panels'));
  if (location.hash === '#calendar') $('an-tabs').querySelector('[data-tab-target="calendar"]').click();
  loadMonth();
})();
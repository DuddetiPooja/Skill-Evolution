(function () {
  const list = document.getElementById('lb-list'), pills = document.getElementById('lb-pills');
  const me = Auth.user && Auth.user._id;
  const label = { all: 'All time', week: 'This week', month: 'This month' };
  const initials = (n) => (n || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  async function load(period) {
    list.innerHTML = '<p class="muted small" style="padding:8px;">Loading…</p>';
    try {
      const rows = (await api('/student/leaderboard?period=' + period + '&limit=25')) || [];
      if (!rows.length) { list.innerHTML = '<p class="muted small" style="padding:8px;">No coins earned in this period yet — be the first!</p>'; return; }
      list.innerHTML = rows.map((r, i) => {
        const pts = period === 'all' ? r.skillCoins : r.periodCoins;
        const mine = String(r._id) === String(me);
        const avatar = r.avatar ? `<img src="${SE.esc(r.avatar.startsWith('/') ? fileUrl(r.avatar) : r.avatar)}" alt="">`
          : `<span class="avatar" style="width:36px;height:36px;display:inline-flex;align-items:center;justify-content:center;background:var(--violet-50);color:var(--violet-700);font-size:12px;font-weight:700;border-radius:50%;">${SE.esc(initials(r.name))}</span>`;
        return `<div class="lb-row" style="${mine ? 'background:var(--violet-50);' : ''}">
          <span class="lb-rank ${i < 3 ? 'top' + (i + 1) : ''}">${i + 1}</span>${avatar}
          <span class="n">${SE.esc(r.name)}${mine ? ' <span class="tag tag-blue" style="margin-left:6px;">You</span>' : ''}</span>
          <span class="xp">🪙 ${Number(pts || 0).toLocaleString()}</span></div>`;
      }).join('');
      const idx = rows.findIndex((r) => String(r._id) === String(me));
      document.getElementById('lb-me').textContent = idx >= 0 ? 'You are #' + (idx + 1) + ' · ' + label[period] : 'You are not in the top 25 for ' + label[period].toLowerCase();
    } catch (e) { list.innerHTML = `<p class="small" style="color:#D64545; padding:8px;">${SE.esc(e.message)}</p>`; }
  }

  pills.addEventListener('click', (e) => {
    const p = e.target.closest('[data-period]');
    if (!p) return;
    pills.querySelectorAll('.filter-pill').forEach((x) => x.classList.remove('active'));
    p.classList.add('active');
    load(p.dataset.period);
  });
  load('all');
})();
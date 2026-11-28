(function () {
  const root = document.getElementById('internRoot');
  const STAGES = ['Applied', 'Shortlisted', 'Onboarded', 'In Progress', 'Completed'];
  const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  api('/student/internship').then((list) => {
    list = list || [];
    if (!list.length) {
      root.innerHTML = `<div class="card card-pad" style="text-align:center; padding:40px 20px;">
        <div class="stat-ico" style="background:var(--blue-bg); margin:0 auto 14px; width:52px; height:52px;"><i data-lucide="briefcase" style="color:var(--blue)" width="22" height="22"></i></div>
        <h4 style="font-size:15px;">No internship yet</h4>
        <p class="small muted mt-8">When an admin or mentor assigns you an internship, you can follow it here step by step.</p></div>`;
      if (window.lucide) lucide.createIcons();
      return;
    }
    root.innerHTML = list.map((it) => {
      const cur = Math.max(STAGES.indexOf(it.currentStage), 0);
      const steps = STAGES.map((s, i) => {
        const d = it.stageDates && it.stageDates[s];
        const cls = i < cur || (i === cur && s === 'Completed') ? 'done' : i === cur ? 'current' : '';
        const dot = cls === 'done' ? '<i data-lucide="check" width="14" height="14"></i>' : '';
        return `<div class="tl-step ${cls}"><div class="tl-dot">${dot}</div><h5>${s}</h5><p>${d ? fmt(d) : '&mdash;'}</p></div>`;
      }).join('');
      return `<div class="card card-pad mb-20">
        <div class="flex-between" style="flex-wrap:wrap; gap:16px;">
          <div class="flex gap-12">
            <div class="stat-ico" style="background:var(--blue-bg); width:48px; height:48px;"><i data-lucide="briefcase" style="color:var(--blue)" width="21" height="21"></i></div>
            <div><h5 style="font-size:15px; font-weight:700;">${SE.esc(it.role)}</h5><p class="small muted mt-8">${SE.esc(it.company)}</p></div>
          </div>
          <span class="tag ${it.currentStage === 'Completed' ? 'tag-green' : 'tag-blue'}">${SE.esc(it.currentStage)}</span>
        </div>
        <div class="timeline mt-32">${steps}</div>
        ${it.notes ? `<div class="mt-24"><p class="small muted mb-8">Notes from your mentor</p><p class="small" style="line-height:1.7; white-space:pre-wrap;">${SE.esc(it.notes)}</p></div>` : ''}
      </div>`;
    }).join('');
    if (window.lucide) lucide.createIcons();
  }).catch((e) => { root.innerHTML = `<p class="small" style="color:#D64545;">${SE.esc(e.message)}</p>`; });
})();
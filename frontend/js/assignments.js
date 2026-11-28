(function () {
  const root = document.getElementById('asgList');
  const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const statusOf = (a) => {
    const s = a.submissionStatus;
    if (s === 'Approved' || s === 'Reviewed') return { key: 'Graded', label: 'Graded', tag: 'tag-green' };
    if (s === 'Rejected') return { key: 'Rejected', label: 'Rejected', tag: 'tag-red' };
    if (s === 'Submitted') return { key: 'Submitted', label: 'Submitted', tag: 'tag-blue' };
    const overdue = new Date(a.dueDate) < new Date();
    return { key: 'Pending', label: overdue ? 'Overdue' : 'Pending', tag: overdue ? 'tag-red' : 'tag-gold' };
  };
  let items = [], filter = 'All';

  function render() {
    const list = items.filter((a) => filter === 'All' || statusOf(a).key === filter);
    if (!list.length) {
      root.innerHTML = `<p class="small muted" style="padding:30px 4px; text-align:center;">${items.length ? 'No assignments match this filter.' : 'No assignments yet.'}</p>`;
      return;
    }
    root.innerHTML = list.map((a) => {
      const st = statusOf(a);
      return `<a class="list-row" href="assignment-details.html?id=${a._id}" style="cursor:pointer;">
        <div class="list-ico" style="background:var(--gold-bg);"><i data-lucide="file-text" style="color:var(--gold)" width="19" height="19"></i></div>
        <div style="flex:1;">
          <h5 style="font-size:13.5px; font-weight:700;">${SE.esc(a.title)}</h5>
          <p class="small muted">${SE.esc((a.course && a.course.title) || '')} &middot; Due ${fmt(a.dueDate)} &middot; ${a.maxMarks} pts</p>
        </div>
        <span class="tag ${st.tag}">${st.label}</span>
        <i data-lucide="chevron-right" width="16" height="16" class="muted"></i></a>`;
    }).join('');
    if (window.lucide) lucide.createIcons();
  }

  document.querySelectorAll('#filter-bar .filter-pill').forEach((btn) => btn.addEventListener('click', () => {
    document.querySelectorAll('#filter-bar .filter-pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    filter = btn.getAttribute('data-filter');
    render();
  }));

  api('/student/assignments')
    .then((d) => { items = d || []; render(); })
    .catch((e) => { root.innerHTML = `<p class="small" style="color:#D64545; padding:20px;">${SE.esc(e.message)}</p>`; });
})();
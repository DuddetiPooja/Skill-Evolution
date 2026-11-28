(function () {
  const $ = (id) => document.getElementById(id);
  const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  let balance = 0, page = 1, pages = 1;
  const statusTag = { Pending: 'tag-gold', Fulfilled: 'tag-green', Cancelled: 'tag-red' };

  function setBalance(n) { balance = Number(n || 0); $('balance').textContent = balance.toLocaleString(); SE.setCoins(balance); }

  async function loadStore() {
    const grid = $('reward-grid');
    try {
      const rewards = (await api('/student/rewards')) || [];
      if (!rewards.length) { grid.innerHTML = '<p class="muted small" style="grid-column:1/-1;">No rewards are available right now. Check back soon.</p>'; return; }
      grid.innerHTML = rewards.map((r) => {
        const out = r.stock === 0, low = r.stock > 0 && r.stock <= 5, cant = balance < r.coinCost;
        const stock = out ? '<span class="tag tag-red">Out of stock</span>' : low ? `<span class="tag tag-gold">Only ${r.stock} left</span>` : '';
        return `<div class="card card-pad">
          <div class="flex-between"><span class="tag tag-blue">${SE.esc(r.category)}</span>${stock}</div>
          <h5 style="font-size:15px; font-weight:700; margin-top:14px;">${SE.esc(r.title)}</h5>
          <p class="small muted mt-8" style="min-height:36px;">${SE.esc(r.description)}</p>
          <div class="flex-between mt-16"><strong style="font-size:18px;">🪙 ${r.coinCost.toLocaleString()}</strong></div>
          <button class="btn ${cant || out ? 'btn-outline' : 'btn-primary'} btn-block btn-sm mt-12" data-redeem="${r._id}" data-title="${SE.esc(r.title)}" data-cost="${r.coinCost}" ${out ? 'disabled' : ''}>
            ${out ? 'Unavailable' : cant ? 'Need ' + (r.coinCost - balance).toLocaleString() + ' more' : 'Redeem'}</button>
        </div>`;
      }).join('');
    } catch (e) { grid.innerHTML = `<p class="small" style="color:#D64545; grid-column:1/-1;">${SE.esc(e.message)}</p>`; }
  }

  async function loadHistory(reset) {
    const list = $('history-list'), more = $('history-more');
    if (reset) { page = 1; list.innerHTML = ''; }
    try {
      const res = await fetch(API_URL + '/student/skill-coins?page=' + page + '&limit=15', { headers: { Authorization: 'Bearer ' + Auth.token } });
      if (res.status === 401) return Auth.logout();
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Could not load history');
      setBalance(json.data.availableCoins);
      pages = (json.pagination && json.pagination.pages) || 1;
      const tx = json.data.transactions || [];
      if (reset && !tx.length) list.innerHTML = '<p class="muted small" style="padding:8px 4px;">No coin activity yet. Complete lessons, quizzes and assignments to earn coins.</p>';
      list.insertAdjacentHTML('beforeend', tx.map((t) => {
        const earn = t.type === 'earn';
        return `<div class="list-row">
          <div class="list-ico" style="background:var(--${earn ? 'green' : 'red'}-bg);"><i data-lucide="${earn ? 'trending-up' : 'gift'}" style="color:var(--${earn ? 'green' : 'red'})" width="19" height="19"></i></div>
          <div style="flex:1;"><h5 style="font-size:13.5px; font-weight:700;">${SE.esc(t.reason)}</h5><p class="small muted">${SE.esc(t.note ? t.note + ' · ' : '')}${fmt(t.createdAt)}</p></div>
          <strong style="color:var(--${earn ? 'green' : 'red'});">${earn ? '+' : '−'}${t.amount}</strong></div>`;
      }).join(''));
      more.style.display = page < pages ? '' : 'none';
      if (window.lucide) lucide.createIcons();
    } catch (e) { list.insertAdjacentHTML('beforeend', `<p class="small" style="color:#D64545;">${SE.esc(e.message)}</p>`); }
  }

  async function loadRedemptions() {
    const list = $('redemption-list');
    try {
      const items = (await api('/student/redemptions')) || [];
      list.innerHTML = items.length ? items.map((r) => `<div class="list-row">
          <div class="list-ico" style="background:var(--gold-bg);"><i data-lucide="gift" style="color:var(--gold)" width="19" height="19"></i></div>
          <div style="flex:1;"><h5 style="font-size:13.5px; font-weight:700;">${SE.esc(r.rewardItem ? r.rewardItem.title : 'Reward removed')}</h5><p class="small muted">Redeemed ${fmt(r.createdAt)} · 🪙 ${r.coinsSpent}</p></div>
          <span class="tag ${statusTag[r.status] || ''}">${SE.esc(r.status)}</span></div>`).join('')
        : '<p class="muted small" style="padding:8px 4px;">You haven\'t redeemed anything yet.</p>';
      if (window.lucide) lucide.createIcons();
    } catch (e) { list.innerHTML = `<p class="small" style="color:#D64545;">${SE.esc(e.message)}</p>`; }
  }

  // Redeem flow (confirm modal)
  const modal = $('redeem-modal'); let pending = null;
  const close = () => modal.classList.remove('open');
  $('redeem-close').addEventListener('click', close);
  $('redeem-cancel').addEventListener('click', close);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  $('reward-grid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-redeem]');
    if (!b || b.disabled) return;
    if (balance < Number(b.dataset.cost)) return SE.toast('Not enough Skill Coins yet');
    pending = b.dataset.redeem;
    $('redeem-title').textContent = b.dataset.title;
    $('redeem-cost').textContent = Number(b.dataset.cost).toLocaleString();
    $('redeem-after').textContent = (balance - Number(b.dataset.cost)).toLocaleString();
    modal.classList.add('open');
  });
  $('redeem-confirm').addEventListener('click', async () => {
    const btn = $('redeem-confirm'); btn.disabled = true;
    try {
      const out = await api('/student/rewards/' + pending + '/redeem', { method: 'POST' });
      setBalance(out.newBalance); close(); SE.toast('Redeemed! Your mentor team will fulfil it soon.');
      loadStore(); loadHistory(true); loadRedemptions();
    } catch (err) { SE.toast(err.message); close(); loadStore(); }
    btn.disabled = false;
  });

  $('history-more').addEventListener('click', () => { page += 1; loadHistory(false); });

  const tabs = $('rw-tabs'), panels = $('rw-panels');
  SE.bindTabs(tabs, panels);
  if (location.hash === '#history') tabs.querySelector('[data-tab-target="history"]').click();

  api('/auth/me').then((me) => { if (me) setBalance(me.skillCoins); }).catch(() => {}).finally(() => { loadStore(); });
  loadHistory(true); loadRedemptions();
})();
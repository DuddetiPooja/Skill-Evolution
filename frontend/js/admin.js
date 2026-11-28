// ===== Admin portal helpers (loaded after api.js on every admin page) =====
const AD = {
  esc: (t) => SE.esc(t),
  fmt: (d, o) => (d ? new Date(d).toLocaleDateString('en-IN', o || { day: 'numeric', month: 'short', year: 'numeric' }) : '\u2014'),
  num: (n) => Number(n || 0).toLocaleString('en-IN'),
  money: (n) => '\u20B9' + Number(n || 0).toLocaleString('en-IN'),
  fail: (el, e) => { el.innerHTML = '<div class="card card-pad"><p class="small" style="color:#D64545;">' + SE.esc(e && e.message ? e.message : e) + '</p></div>'; },
  head: (title, sub, right) => '<div class="flex-between mb-16 fade-up" style="flex-wrap:wrap; gap:12px;"><div><h2 style="font-size:22px;">' + title + '</h2><p class="muted small">' + (sub || '') + '</p></div>' + (right || '') + '</div>',
  opts: (list, valueFn, labelFn, placeholder) => (placeholder ? '<option value="">' + SE.esc(placeholder) + '</option>' : '') + list.map((x) => '<option value="' + SE.esc(valueFn(x)) + '">' + SE.esc(labelFn(x)) + '</option>').join(''),

  // Like api(), but returns the whole JSON body (needed where a response has extra fields like `summary`)
  async full(path, opts) {
    opts = opts || {};
    const headers = { Authorization: 'Bearer ' + Auth.token };
    if (opts.body) headers['Content-Type'] = 'application/json';
    let res;
    try { res = await fetch(API_URL + path, { method: opts.method || 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined }); }
    catch (e) { throw new Error('Cannot reach the server. Is the backend running on port 5000?'); }
    const json = await res.json().catch(() => ({}));
    if (res.status === 401) { Auth.logout(); return; }
    if (!res.ok || json.success === false) throw new Error(json.message || 'Something went wrong');
    return json;
  },

  modal(title, html) {
    const ov = document.createElement('div');
    ov.className = 'modal-overlay open';
    ov.innerHTML = '<div class="modal-box" style="position:relative;"><button type="button" class="icon-btn modal-close" aria-label="Close">&times;</button><h3 style="font-size:17px; margin-bottom:18px; padding-right:40px;">' + title + '</h3>' + html + '</div>';
    document.body.appendChild(ov);
    const close = () => ov.remove();
    ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
    ov.querySelector('.modal-close').addEventListener('click', close);
    if (window.lucide) lucide.createIcons();
    return { el: ov, close, $: (s) => ov.querySelector(s), $$: (s) => ov.querySelectorAll(s) };
  },

  // Submit helper: disables button, shows error text in .form-err, calls fn
  async run(btn, errEl, fn, label) {
    if (errEl) errEl.style.display = 'none';
    const old = btn.textContent; btn.disabled = true; btn.textContent = label || 'Saving...';
    try { await fn(); } catch (e) {
      if (errEl) { errEl.textContent = e.message; errEl.style.display = 'block'; } else SE.toast(e.message);
    } finally { btn.disabled = false; btn.textContent = old; }
  },

  tabs(root, names, onChange) {
    const wrap = document.createElement('div'); wrap.className = 'tabs';
    wrap.innerHTML = names.map((n, i) => '<button class="tab' + (i === 0 ? ' active' : '') + '" data-t="' + n[0] + '">' + SE.esc(n[1]) + '</button>').join('');
    root.appendChild(wrap);
    wrap.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
      wrap.querySelectorAll('.tab').forEach((x) => x.classList.remove('active')); b.classList.add('active'); onChange(b.getAttribute('data-t'));
    }));
    return wrap;
  },

  // Simple SVG line chart. series: [{ name, color, values }]
  line(el, labels, series, h) {
    h = h || 190;
    const w = 640, p = { l: 36, r: 12, t: 12, b: 24 };
    const max = Math.max(1, ...series.flatMap((s) => s.values));
    const x = (i) => p.l + (labels.length < 2 ? 0 : (i * (w - p.l - p.r)) / (labels.length - 1));
    const y = (v) => p.t + (h - p.t - p.b) * (1 - v / max);
    let g = '';
    for (let k = 0; k <= 3; k++) {
      const v = Math.round((max * k) / 3), yy = y(v);
      g += '<line x1="' + p.l + '" x2="' + (w - p.r) + '" y1="' + yy + '" y2="' + yy + '" style="stroke:var(--border);"/><text x="' + (p.l - 6) + '" y="' + (yy + 4) + '" text-anchor="end" style="fill:var(--ink-400); font-size:10px;">' + v + '</text>';
    }
    const idx = labels.length > 2 ? [0, Math.floor(labels.length / 2), labels.length - 1] : labels.map((_, i) => i);
    idx.forEach((i) => { g += '<text x="' + x(i) + '" y="' + (h - 6) + '" text-anchor="middle" style="fill:var(--ink-400); font-size:10px;">' + SE.esc(String(labels[i]).slice(5)) + '</text>'; });
    series.forEach((s) => {
      const pts = s.values.map((v, i) => x(i) + ',' + y(v)).join(' ');
      g += '<polyline points="' + pts + '" fill="none" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" style="stroke:' + s.color + ';"/>';
    });
    el.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%; height:auto;" role="img">' + g + '</svg>' +
      (series.length > 1 ? '<div class="flex gap-16 small muted mt-8">' + series.map((s) => '<span><span class="legend-dot" style="background:' + s.color + ';"></span>' + SE.esc(s.name) + '</span>').join('') + '</div>' : '');
  },

  // Horizontal bars. items: [{ label, value, text }], max defaults to 100
  bars(el, items, max) {
    max = max || 100;
    el.innerHTML = items.length ? items.map((it) => '<div class="mb-12"><div class="flex-between small mb-8"><span style="font-weight:600;">' + SE.esc(it.label) + '</span><span class="muted">' + SE.esc(it.text != null ? it.text : it.value + '%') + '</span></div>' +
      '<div class="progress-track"><div class="progress-fill" style="width:' + Math.min(100, Math.round((it.value / max) * 100)) + '%"></div></div></div>').join('') : '<p class="small muted">No data yet.</p>';
  },

  table(cols, rows, empty) {
    if (!rows.length) return '<p class="small muted card-pad">' + SE.esc(empty || 'Nothing here yet.') + '</p>';
    return '<div style="overflow-x:auto;"><table class="table"><thead><tr>' + cols.map((c) => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  },
  field: (label, input) => '<div class="field"><label>' + label + '</label>' + input + '</div>',
  errBox: '<p class="small form-err" style="color:#D64545; display:none; margin-bottom:12px;"></p>',
};
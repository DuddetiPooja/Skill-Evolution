(function () {
  const grid = document.getElementById('cert-grid');
  const modal = document.getElementById('verify-modal');
  let certs = [];
  const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const qrUrl = (code, size) => 'https://api.qrserver.com/v1/create-qr-code/?size=' + size + 'x' + size + '&data=' + encodeURIComponent('verify:skill-evolution/' + code);

  document.getElementById('verify-close').addEventListener('click', () => modal.classList.remove('open'));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });

  api('/student/certificates').then((list) => {
    certs = list || [];
    if (!certs.length) { grid.innerHTML = '<p class="muted small" style="grid-column:1/-1;">No certificates yet. Complete a course and your mentor will issue one.</p>'; return; }
    grid.innerHTML = certs.map((c, i) => {
      const title = (c.course && c.course.title) || 'Course certificate';
      return `<div class="card cert-card">
        <div class="cert-banner">
          <i data-lucide="shield-check" width="20" height="20"></i>
          <p style="font-weight:700; font-size:14.5px; line-height:1.4;">${SE.esc(title)}</p>
          <p style="font-size:11px; opacity:.7; margin-top:4px;">Issued ${fmt(c.issuedAt)}</p>
        </div>
        <div class="card-pad" style="padding-top:16px;">
          <div class="flex gap-12">
            <img src="${qrUrl(c.certificateId, 140)}" alt="QR code to verify ${SE.esc(title)}" class="cert-qr" style="cursor:pointer;" data-cert="${i}">
            <div class="small"><p class="muted">Certificate ID</p><p style="font-weight:700; font-size:12px; word-break:break-all;">${SE.esc(c.certificateId)}</p></div>
          </div>
          ${c.fileUrl
            ? `<a class="btn btn-outline btn-block btn-sm mt-16" href="${SE.esc(fileUrl(c.fileUrl))}" target="_blank" download><i data-lucide="download" width="14" height="14"></i> Download</a>`
            : '<button class="btn btn-outline btn-block btn-sm mt-16" disabled>File not available yet</button>'}
        </div></div>`;
    }).join('');
    if (window.lucide) lucide.createIcons();
  }).catch((e) => { grid.innerHTML = `<p class="small" style="color:#D64545; grid-column:1/-1;">${SE.esc(e.message)}</p>`; });

  grid.addEventListener('click', (e) => {
    const img = e.target.closest('[data-cert]');
    if (!img) return;
    const c = certs[parseInt(img.getAttribute('data-cert'), 10)];
    document.getElementById('verify-qr').src = qrUrl(c.certificateId, 200);
    document.getElementById('verify-title').textContent = (c.course && c.course.title) || 'Certificate';
    document.getElementById('verify-code').textContent = c.certificateId;
    modal.classList.add('open');
  });
})();
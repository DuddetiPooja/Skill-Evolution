(function () {
  const root = document.getElementById('assignment-detail');
  const id = SE.param('id');
  if (!id) { location.href = 'assignments.html'; return; }
  const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const fail = (m) => { root.innerHTML = `<div class="card card-pad"><p class="muted">${SE.esc(m)}</p></div>`; };

  api('/student/assignments').then((list) => {
    const a = (list || []).find((x) => x._id === id);
    if (!a) return fail('Assignment not found.');
    document.title = a.title + ' \u00b7 Skill Evolution';
    draw(a);
  }).catch((e) => fail(e.message));

  function draw(a) {
    const s = a.submissionStatus;
    const graded = s === 'Approved' || s === 'Reviewed';
    const rejected = s === 'Rejected';
    const locked = graded || rejected;               // backend refuses resubmission after review
    const submitted = s === 'Submitted';
    const overdue = !submitted && !locked && new Date(a.dueDate) < new Date();
    const tag = graded ? ['tag-green', 'Graded'] : rejected ? ['tag-red', 'Rejected'] : submitted ? ['tag-blue', 'Submitted'] : overdue ? ['tag-red', 'Overdue'] : ['tag-gold', 'Pending'];

    let html = `
      <div class="card card-pad fade-up mb-20">
        <div class="flex-between" style="align-items:flex-start;">
          <div>
            <span class="tag tag-blue">${SE.esc((a.course && a.course.title) || 'Course')}</span>
            <h2 style="font-size:19px; margin-top:12px;">${SE.esc(a.title)}</h2>
            <p class="small muted mt-8">Due ${fmt(a.dueDate)} &middot; ${a.maxMarks} points &middot; +${a.skillCoinsReward || 0} coins when approved</p>
          </div>
          <span class="tag ${tag[0]}">${tag[1]}</span>
        </div>
        <p class="small" style="line-height:1.75; margin-top:18px; color:var(--ink-700); white-space:pre-wrap;">${SE.esc(a.description || 'No description provided.')}</p>
        ${a.attachmentUrl ? `<a class="btn btn-outline btn-sm mt-16" href="${SE.esc(fileUrl(a.attachmentUrl))}" target="_blank"><i data-lucide="paperclip" width="14" height="14"></i> Download attachment</a>` : ''}
      </div>`;

    if (graded || rejected) {
      const c = graded ? ['var(--green-bg)', 'var(--green)', 'Graded'] : ['var(--red-bg)', 'var(--red)', 'Needs work'];
      html += `<div class="card card-pad mb-20" style="background:${c[0]}; border:none;">
        <div class="flex-between">
          <div><p style="font-weight:700; color:${c[1]}; font-size:14px;">${c[2]}</p>
            <p class="small mt-8" style="color:${c[1]}; max-width:480px; line-height:1.6;">${SE.esc(a.feedback || 'No feedback provided.')}</p></div>
          ${a.marksAwarded != null ? `<h2 style="font-size:26px; color:${c[1]}; white-space:nowrap;">${a.marksAwarded}<span style="font-size:14px; opacity:.7;">/${a.maxMarks}</span></h2>` : ''}
        </div></div>`;
    }

    html += `<div class="card card-pad" id="submission-card"><h3 style="font-size:15px; margin-bottom:16px;">Your submission</h3><div id="subBody"></div></div>`;
    root.innerHTML = html;
    const body = document.getElementById('subBody');

    const confirmBox = (text, allowResubmit) => `
      <div class="submit-confirm">
        <i data-lucide="check-circle-2" width="22" height="22" class="sc-ico"></i>
        <div style="flex:1;"><p style="font-weight:700; font-size:13.5px;">${text}</p></div>
        ${allowResubmit ? '<button class="btn btn-outline btn-sm" id="resubmit-btn">Resubmit</button>' : ''}
      </div>`;

    function form() {
      body.innerHTML = `
        <label class="dropzone" id="dropzone">
          <i data-lucide="upload-cloud" width="26" height="26"></i>
          <p class="dz-title" id="dz-title">Click to choose a file, or drag it here</p>
          <p class="dz-hint">Any file type &middot; max size 25 MB</p>
          <input type="file" style="display:none;" id="file-input">
        </label>
        <p id="subErr" class="small" style="color:#D64545; display:none; margin-top:10px;"></p>
        <button class="btn btn-primary mt-16" id="submit-btn" disabled>Submit assignment</button>`;
      if (window.lucide) lucide.createIcons();
      const input = document.getElementById('file-input'), title = document.getElementById('dz-title'), btn = document.getElementById('submit-btn'), err = document.getElementById('subErr');
      const dz = document.getElementById('dropzone');
      const pick = (f) => {
        if (!f) return;
        if (f.size > 25 * 1024 * 1024) { err.textContent = 'File is larger than 25 MB'; err.style.display = 'block'; return; }
        err.style.display = 'none'; title.textContent = f.name; btn.disabled = false;
      };
      input.addEventListener('change', () => pick(input.files && input.files[0]));
      ['dragover', 'dragenter'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
      ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
      dz.addEventListener('drop', (e) => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) { try { input.files = e.dataTransfer.files; } catch (x) {} pick(f); } });
      btn.addEventListener('click', async () => {
        const f = input.files && input.files[0];
        if (!f) return;
        btn.disabled = true; btn.textContent = 'Uploading...'; err.style.display = 'none';
        try {
          const fd = new FormData(); fd.append('file', f);
          await api('/student/assignments/' + a._id + '/submit', { method: 'POST', body: fd });
          SE.toast('Assignment submitted');
          body.innerHTML = confirmBox('Submitted &middot; waiting for your mentor to review', true);
          if (window.lucide) lucide.createIcons();
          bindResubmit();
        } catch (e) { err.textContent = e.message; err.style.display = 'block'; btn.disabled = false; btn.textContent = 'Submit assignment'; }
      });
    }
    function bindResubmit() { const r = document.getElementById('resubmit-btn'); if (r) r.addEventListener('click', form); }

    if (graded) body.innerHTML = confirmBox('Submitted and reviewed', false);
    else if (rejected) body.innerHTML = confirmBox('Submitted &middot; reviewed by your mentor', false);
    else if (submitted) { body.innerHTML = confirmBox('Submitted &middot; waiting for your mentor to review', true); bindResubmit(); }
    else form();
    if (window.lucide) lucide.createIcons();
  }
})();
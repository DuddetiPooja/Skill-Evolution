(function () {
  const $ = (id) => document.getElementById(id);
  let assignments = [], current = null;
  MT.bindModal('create-modal'); MT.bindModal('review-modal');

  async function load() {
    const box = $('assign-list');
    try {
      assignments = (await api('/mentor/assignments')) || [];
      box.innerHTML = assignments.length ? assignments.map((a, i) => `<div class="card card-pad">
        <div class="flex-between"><span class="tag tag-blue">${SE.esc(a.course ? a.course.title : 'Course')}</span><span class="tag ${MT.statusTag(a.status)}">${SE.esc(a.status)}</span></div>
        <h5 style="font-size:15px; font-weight:700; margin-top:12px;">${SE.esc(a.title)}</h5>
        <p class="small muted mt-8" style="min-height:34px;">${SE.esc(a.description || '')}</p>
        <div class="flex gap-16 small muted mt-12" style="flex-wrap:wrap;"><span>Due ${MT.fmtDate(a.dueDate)}</span><span>${a.maxMarks} marks</span><span>🪙 ${a.skillCoinsReward}</span></div>
        <div class="flex gap-8 mt-16"><button class="btn btn-primary btn-sm" style="flex:1;" data-review="${i}">Review submissions</button>
          <button class="btn btn-outline btn-sm" data-toggle="${i}">${a.status === 'active' ? 'Close' : 'Reopen'}</button></div></div>`).join('')
        : '<p class="muted small" style="grid-column:1/-1;">You haven\'t created any assignments yet. Click "New assignment" to add one.</p>';
    } catch (e) { box.innerHTML = MT.err(e); }
  }

  $('assign-list').addEventListener('click', async (e) => {
    const rv = e.target.closest('[data-review]'), tg = e.target.closest('[data-toggle]');
    if (rv) return openReview(assignments[+rv.dataset.review]);
    if (tg) {
      const a = assignments[+tg.dataset.toggle];
      try { await api('/mentor/assignments/' + a._id, { method: 'PUT', body: { status: a.status === 'active' ? 'closed' : 'active' } }); load(); }
      catch (err) { SE.toast(err.message); }
    }
  });

  // ---- Create ----
  $('new-btn').addEventListener('click', async () => {
    const sel = $('c-course');
    const list = await MT.courses().catch(() => []);
    sel.innerHTML = list.length ? list.map((c) => `<option value="${SE.esc(c._id)}">${SE.esc(c.title)}</option>`).join('') : '<option value="">No courses assigned to you</option>';
    MT.open('create-modal');
  });
  $('create-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, btn = $('create-btn');
    if (!f.courseId.value) return SE.toast('You have no course to add an assignment to');
    const fd = new FormData();
    fd.append('courseId', f.courseId.value);
    fd.append('title', f.elements.title.value.trim());
    fd.append('description', f.description.value.trim());
    fd.append('dueDate', new Date(f.dueDate.value).toISOString());
    fd.append('maxMarks', f.maxMarks.value || 100);
    fd.append('skillCoinsReward', f.skillCoinsReward.value || 0);
    if (f.attachment.files[0]) fd.append('attachment', f.attachment.files[0]);
    btn.disabled = true; btn.textContent = 'Creating…';
    try { await api('/mentor/assignments', { method: 'POST', body: fd }); SE.toast('Assignment created'); f.reset(); MT.close('create-modal'); load(); }
    catch (err) { SE.toast(err.message); }
    btn.disabled = false; btn.textContent = 'Create assignment';
  });

  // ---- Review ----
  async function openReview(a) {
    current = a;
    $('review-title').textContent = a.title;
    $('review-body').innerHTML = MT.empty('Loading…');
    MT.open('review-modal');
    try {
      const subs = (await api('/mentor/assignments/' + a._id + '/submissions')) || [];
      $('review-body').innerHTML = subs.length ? subs.map((s) => `<div class="card card-pad" style="margin-bottom:12px;" data-sub="${SE.esc(s._id)}">
        <div class="flex-between"><div><strong>${SE.esc(s.student ? s.student.name : 'Student')}</strong><div class="small muted">${SE.esc(s.student ? s.student.email : '')} · ${MT.fmtDate(s.submittedAt)}</div></div>
          <span class="tag ${MT.statusTag(s.status)}">${SE.esc(s.status)}</span></div>
        <a class="btn btn-outline btn-sm mt-12" href="${SE.esc(fileUrl(s.fileUrl))}" target="_blank" rel="noopener"><i data-lucide="download" width="14" height="14"></i> View submitted file</a>
        <div class="grid grid-2 mt-12" style="gap:12px;">
          <div class="field" style="margin:0;"><label>Marks (out of ${a.maxMarks})</label><input type="number" min="0" max="${a.maxMarks}" data-marks value="${s.marksAwarded == null ? '' : s.marksAwarded}"></div>
          <div class="field" style="margin:0;"><label>Feedback</label><input type="text" data-feedback value="${SE.esc(s.feedback || '')}" placeholder="Optional"></div></div>
        <div class="flex gap-8 mt-12"><button class="btn btn-primary btn-sm" data-act="Approved">Approve${a.skillCoinsReward ? ' (+' + a.skillCoinsReward + ' coins)' : ''}</button>
          <button class="btn btn-outline btn-sm" data-act="Rejected" style="color:var(--red);">Reject</button></div></div>`).join('')
        : MT.empty('No submissions yet.');
      MT.icons();
    } catch (err) { $('review-body').innerHTML = MT.err(err); }
  }

  $('review-body').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const card = b.closest('[data-sub]'), marks = card.querySelector('[data-marks]').value;
    if (marks === '' || +marks < 0 || +marks > current.maxMarks) return SE.toast('Enter marks between 0 and ' + current.maxMarks);
    b.disabled = true;
    try {
      await api('/mentor/submissions/' + card.dataset.sub + '/review', { method: 'PUT', body: { marksAwarded: +marks, feedback: card.querySelector('[data-feedback]').value.trim(), status: b.dataset.act } });
      SE.toast(b.dataset.act === 'Approved' ? 'Approved' : 'Rejected'); openReview(current);
    } catch (err) { SE.toast(err.message); b.disabled = false; }
  });

  load();
})();

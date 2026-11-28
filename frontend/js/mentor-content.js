(function () {
  const $ = (id) => document.getElementById(id);
  let courseId = '';

  async function loadLessons() {
    const box = $('lesson-list');
    if (!courseId) { box.innerHTML = MT.empty('Select a course to see its lessons.'); return; }
    box.innerHTML = MT.empty('Loading…');
    try {
      const lessons = (await api('/mentor/courses/' + courseId + '/lessons')) || [];
      box.innerHTML = lessons.length ? lessons.map((l) => `<div class="list-row">
          <div class="list-ico" style="background:${l.type === 'video' ? 'var(--violet-50)' : 'var(--blue-bg)'};"><i data-lucide="${l.type === 'video' ? 'play-circle' : 'file-text'}" style="color:${l.type === 'video' ? 'var(--violet-600)' : 'var(--blue)'}" width="19" height="19"></i></div>
          <div style="flex:1;"><h5 style="font-size:13.5px; font-weight:700;">${SE.esc(l.title)}</h5>
            <p class="small muted">${l.type === 'video' ? 'Video' : 'Notes'} · ${l.fileSizeMB || 0} MB${l.type === 'video' && l.duration ? ' · ' + SE.hm(l.duration) : ''} · Order ${l.order || 0}</p></div>
          <a class="btn btn-outline btn-sm" href="${SE.esc(fileUrl(l.fileUrl))}" target="_blank" rel="noopener">Open</a>
          <button class="btn btn-outline btn-sm" data-del="${SE.esc(l._id)}" style="color:var(--red);">Delete</button></div>`).join('')
        : MT.empty('No lessons uploaded for this course yet.');
      MT.icons();
    } catch (e) { box.innerHTML = MT.err(e); }
  }

  $('lesson-list').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-del]');
    if (!b || !confirm('Delete this lesson? Students will no longer see it.')) return;
    try { await api('/mentor/lessons/' + b.dataset.del, { method: 'DELETE' }); SE.toast('Lesson deleted'); loadLessons(); }
    catch (err) { SE.toast(err.message); }
  });

  // Read a video's duration (seconds) in the browser so students see it in the player.
  const videoDuration = (file) => new Promise((resolve) => {
    const v = document.createElement('video'); v.preload = 'metadata';
    v.onloadedmetadata = () => { URL.revokeObjectURL(v.src); resolve(Math.round(v.duration) || 0); };
    v.onerror = () => resolve(0);
    v.src = URL.createObjectURL(file);
  });

  function wireForm(kind) {
    const form = $(kind + '-form'), bar = $(kind + '-bar'), fill = $(kind + '-fill'), btn = $(kind + '-btn');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!courseId) return SE.toast('Select a course first');
      const file = form.querySelector('input[type=file]').files[0];
      if (!file) return SE.toast('Choose a file first');
      const fd = new FormData();
      fd.append(kind === 'video' ? 'video' : 'note', file);
      fd.append('title', form.querySelector('[name=title]').value.trim());
      fd.append('order', form.querySelector('[name=order]').value || 0);
      if (kind === 'video') fd.append('duration', await videoDuration(file));
      btn.disabled = true; btn.textContent = 'Uploading…'; bar.style.display = '';
      try {
        await MT.upload('/mentor/courses/' + courseId + '/' + (kind === 'video' ? 'videos' : 'notes'), fd, (p) => { fill.style.width = p + '%'; });
        SE.toast(kind === 'video' ? 'Video uploaded' : 'Notes uploaded');
        form.reset(); loadLessons();
      } catch (err) { SE.toast(err.message); }
      btn.disabled = false; btn.textContent = kind === 'video' ? 'Upload video' : 'Upload notes';
      bar.style.display = 'none'; fill.style.width = '0%';
    });
  }
  wireForm('video'); wireForm('note');

  MT.courseSelect($('course'), (id) => { courseId = id; loadLessons(); });
})();

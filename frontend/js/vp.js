(function () {
  const root = document.getElementById('vpRoot');
  const courseId = SE.param('course'), lessonParam = SE.param('lesson');
  if (!courseId) { location.href = 'courses.html'; return; }
  const uid = (Auth.user && Auth.user._id) || 'me';
  const back = (label) => `<a href="course-details.html?id=${courseId}" class="flex gap-8 small muted mb-16">&larr; ${SE.esc(label)}</a>`;
  const fail = (m) => { root.innerHTML = back('Back to course') + `<div class="card card-pad"><p class="muted">${SE.esc(m)}</p></div>`; };

  Promise.all([api('/student/courses'), api('/student/courses/' + courseId + '/lessons')]).then(([courses, lessons]) => {
    const course = (courses || []).find((x) => x._id === courseId);
    lessons = lessons || [];
    const videos = lessons.filter((l) => l.type === 'video');
    const notes = lessons.filter((l) => l.type === 'note');
    if (!videos.length) return fail('This course has no videos yet.');
    let current = videos.find((l) => l._id === lessonParam) || videos.find((l) => !l.isCompleted) || videos[0];
    const idx = videos.indexOf(current);
    const nextVideo = videos[idx + 1];
    const noteKey = `se-vnote-${uid}-${current._id}`;
    const savedNote = (() => { try { return localStorage.getItem(noteKey) || ''; } catch (e) { return ''; } })();

    const resources = notes.length ? notes.map((l) => `
      <a href="${fileUrl(l.fileUrl)}" target="_blank" class="list-row">
        <div class="list-ico" style="background:var(--gold-bg);"><i data-lucide="file-text" style="color:var(--gold)" width="16" height="16"></i></div>
        <span class="small" style="flex:1;">${SE.esc(l.title)}</span><i data-lucide="download" width="15" height="15" class="muted"></i></a>`).join('')
      : '<p class="small muted">No resources for this course yet.</p>';

    root.innerHTML = `
      ${back(course ? course.title : 'Back to course')}
      <div class="video-shell">
        <div>
          <div class="video-frame">
            <video id="player" controls preload="metadata" src="${fileUrl(current.fileUrl)}" style="width:100%;height:100%;object-fit:contain;background:#000;"></video>
          </div>
          <p id="vpErr" class="small" style="color:#D64545; display:none; margin-top:10px;">This video file could not be loaded. Ask your mentor to upload it again.</p>
          <div class="card card-pad mt-16">
            <div class="flex-between mb-12">
              <h3 style="font-size:18px;">${idx + 1}. ${SE.esc(current.title)}</h3>
              <div id="doneArea"></div>
            </div>
            <div class="tabs mt-24" id="vpTabs">
              <button class="tab active" data-tab-target="notes">My Notes</button>
              <button class="tab" data-tab-target="resources">Resources</button>
            </div>
            <div id="vpPanels">
              <div data-tab-panel="notes">
                <textarea id="noteText" rows="4" placeholder="Jot down a note for this lesson..." style="width:100%; border:1.5px solid var(--border); border-radius:12px; padding:12px 14px; font-size:13.5px; background:var(--paper); color:var(--ink-900); outline:none; resize:vertical;">${SE.esc(savedNote)}</textarea>
                <button class="btn btn-primary btn-sm mt-12" id="saveNote">Save Note</button>
                <span class="small muted" id="noteMsg" style="margin-left:10px;"></span>
              </div>
              <div data-tab-panel="resources" style="display:none;">${resources}</div>
            </div>
          </div>
        </div>
        <div class="card card-pad">
          <div class="flex-between mb-12"><h4 style="font-size:14.5px;">Course Content</h4><span class="small muted" id="plCount"></span></div>
          <div class="progress-track mb-16"><div class="progress-fill" id="plBar" style="width:0%"></div></div>
          <div id="playlist" style="max-height:520px; overflow-y:auto;"></div>
        </div>
      </div>`;

    function renderPlaylist() {
      const done = videos.filter((l) => l.isCompleted).length;
      document.getElementById('plCount').textContent = done + ' / ' + videos.length;
      document.getElementById('plBar').style.width = Math.round((done / videos.length) * 100) + '%';
      document.getElementById('playlist').innerHTML = videos.map((l, i) => {
        const active = l._id === current._id;
        const icon = l.isCompleted ? '<i data-lucide="check" width="17" height="17" style="color:var(--green); flex-shrink:0;"></i>'
          : active ? '<i data-lucide="play-circle" width="17" height="17" style="color:var(--violet-600); flex-shrink:0;"></i>'
          : '<i data-lucide="circle" width="17" height="17" style="color:var(--ink-300); flex-shrink:0;"></i>';
        return `<a href="video-player.html?course=${courseId}&lesson=${l._id}" class="playlist-item${active ? ' active' : ''}">
          <div class="playlist-thumb" style="background:linear-gradient(150deg,#0B1220,#122036);"><span class="dur">${l.duration ? SE.mmss(l.duration) : ''}</span></div>
          <div style="flex:1; min-width:0;"><p class="small" style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${i + 1}. ${SE.esc(l.title)}</p></div>${icon}</a>`;
      }).join('');
      if (window.lucide) lucide.createIcons();
    }

    function renderDone() {
      const area = document.getElementById('doneArea');
      if (current.isCompleted) {
        area.innerHTML = '<span class="tag tag-green">Completed</span>' +
          (nextVideo ? ` <a class="btn btn-primary btn-sm" style="margin-left:8px;" href="video-player.html?course=${courseId}&lesson=${nextVideo._id}">Next lesson &rarr;</a>` : '');
      } else {
        area.innerHTML = '<button class="btn btn-outline btn-sm" id="markBtn">Mark as complete</button>';
        document.getElementById('markBtn').addEventListener('click', complete);
      }
    }

    async function complete() {
      if (current.isCompleted) return;
      const btn = document.getElementById('markBtn'); if (btn) btn.disabled = true;
      try {
        const r = await api('/student/lessons/' + current._id + '/complete', { method: 'POST' });
        current.isCompleted = true;
        SE.toast(r && r.coinsAwarded ? '+' + r.coinsAwarded + ' Skill Coins earned!' : 'Lesson marked complete');
        renderPlaylist(); renderDone();
        api('/auth/me').then((me) => me && SE.setCoins(me.skillCoins)).catch(() => {});
      } catch (e) { if (btn) btn.disabled = false; SE.toast(e.message); }
    }

    const player = document.getElementById('player');
    player.addEventListener('ended', complete);
    player.addEventListener('error', () => { document.getElementById('vpErr').style.display = 'block'; });

    document.getElementById('saveNote').addEventListener('click', () => {
      try { localStorage.setItem(noteKey, document.getElementById('noteText').value); document.getElementById('noteMsg').textContent = 'Saved on this device'; }
      catch (e) { document.getElementById('noteMsg').textContent = 'Could not save'; }
    });

    SE.bindTabs(document.getElementById('vpTabs'), document.getElementById('vpPanels'));
    renderPlaylist(); renderDone();
  }).catch((e) => fail(e.message));
})();
(function () {
  const root = document.getElementById('notesRoot');
  const uid = (Auth.user && Auth.user._id) || 'me';
  const KEY = 'se-notes-' + uid;
  const bars = ['var(--violet-500)', 'var(--blue)', 'var(--green)', 'var(--gold)', 'var(--red)', 'var(--violet-400)'];
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const save = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { SE.toast('Could not save note'); } };
  const ago = (ts) => {
    const d = Math.floor((Date.now() - ts) / 60000);
    if (d < 1) return 'just now'; if (d < 60) return d + ' min ago';
    const h = Math.floor(d / 60); if (h < 24) return h + ' hr ago';
    const days = Math.floor(h / 24); return days + (days === 1 ? ' day ago' : ' days ago');
  };
  const iconFor = (url) => {
    const ext = ((url || '').split('.').pop() || '').toLowerCase();
    if (['zip', 'rar', 'js', 'py', 'json'].includes(ext)) return ['file-code-2', 'var(--gold)', ext];
    if (['xls', 'xlsx', 'csv'].includes(ext)) return ['file-spreadsheet', 'var(--green)', ext];
    if (['ppt', 'pptx'].includes(ext)) return ['presentation', 'var(--violet-600)', ext];
    return ['file-text', 'var(--blue)', ext];
  };
  let courseTitles = [];
  let resourcesHtml = '<p class="small muted">Loading...</p>';

  function draw() {
    const notes = load();
    const cards = notes.length ? notes.map((n, i) => `
      <div class="card note-card">
        <div class="note-color-bar" style="background:${bars[i % bars.length]}"></div>
        <h5 style="font-size:14px; font-weight:700;">${SE.esc(n.title)}</h5>
        <p class="small muted" style="line-height:1.6; flex:1; white-space:pre-wrap;">${SE.esc(n.text)}</p>
        <div class="flex-between small"><span class="tag tag-blue">${SE.esc(n.course)}</span>
          <span class="muted">${ago(n.ts)} <button class="icon-btn" data-del="${n.id}" style="width:28px;height:28px;margin-left:6px;" aria-label="Delete note"><i data-lucide="trash-2" width="14" height="14"></i></button></span></div>
      </div>`).join('') : '<p class="muted small">No notes yet. Write your first one above.</p>';
    const opts = ['General'].concat(courseTitles).map((t) => `<option>${SE.esc(t)}</option>`).join('');
    const keep = { t: (document.getElementById('nTitle') || {}).value || '', x: (document.getElementById('nText') || {}).value || '' };

    root.innerHTML = `
      <div class="flex-between mb-16 fade-up">
        <div><h2 style="font-size:22px;">Notes &amp; Resources</h2><p class="muted small">Your own notes plus files shared by your mentors</p></div>
      </div>
      <div class="tabs" id="nTabs">
        <button class="tab active" data-tab-target="mynotes">My Notes</button>
        <button class="tab" data-tab-target="resources">Course Resources</button>
      </div>
      <div id="nPanels">
        <div data-tab-panel="mynotes">
          <div class="card card-pad mb-20" id="new-note-form">
            <div class="grid" style="grid-template-columns:1fr 200px; gap:12px;">
              <input id="nTitle" type="text" placeholder="Note title..." style="border:1.5px solid var(--border); border-radius:12px; padding:12px 14px; font-size:14px; background:var(--paper); color:var(--ink-900); outline:none;">
              <select id="nCourse" style="border:1.5px solid var(--border); border-radius:12px; padding:12px 14px; font-size:13.5px; background:var(--paper); color:var(--ink-900); outline:none;">${opts}</select>
            </div>
            <textarea id="nText" rows="3" placeholder="Write your note..." class="mt-12" style="width:100%; border:1.5px solid var(--border); border-radius:12px; padding:12px 14px; font-size:13.5px; background:var(--paper); color:var(--ink-900); outline:none; resize:vertical;"></textarea>
            <button class="btn btn-primary btn-sm mt-12" id="nSave">Save Note</button>
            <span class="small muted" style="margin-left:10px;">Notes are stored on this device</span>
          </div>
          <div class="grid grid-3">${cards}</div>
        </div>
        <div data-tab-panel="resources" class="card card-pad" style="display:none;">${resourcesHtml}</div>
      </div>`;
    document.getElementById('nTitle').value = keep.t;
    document.getElementById('nText').value = keep.x;
    SE.bindTabs(document.getElementById('nTabs'), document.getElementById('nPanels'));
    document.getElementById('nSave').addEventListener('click', () => {
      const title = document.getElementById('nTitle').value.trim(), text = document.getElementById('nText').value.trim();
      if (!title && !text) return SE.toast('Write something first');
      const all = load();
      all.unshift({ id: String(Date.now()), title: title || 'Untitled', text, course: document.getElementById('nCourse').value, ts: Date.now() });
      save(all);
      document.getElementById('nTitle').value = ''; document.getElementById('nText').value = '';
      draw();
    });
    root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
      save(load().filter((n) => n.id !== b.getAttribute('data-del'))); draw();
    }));
    if (window.lucide) lucide.createIcons();
  }

  draw();
  api('/student/courses').then(async (courses) => {
    courses = courses || [];
    courseTitles = courses.map((c) => c.title);
    const lists = await Promise.all(courses.map((c) => api('/student/courses/' + c._id + '/lessons?type=note').catch(() => [])));
    const html = courses.map((c, i) => {
      const items = (lists[i] || []).map((l) => {
        const [icon, color, ext] = iconFor(l.fileUrl);
        return `<div class="list-row">
          <div class="list-ico" style="background:var(--ink-100);"><i data-lucide="${icon}" style="color:${color}" width="18" height="18"></i></div>
          <div style="flex:1;"><h5 style="font-size:13.5px; font-weight:700;">${SE.esc(l.title)}</h5><p class="small muted">${SE.esc(c.title)}${ext ? ' &middot; ' + SE.esc(ext.toUpperCase()) : ''}</p></div>
          <a class="icon-btn" style="width:36px; height:36px;" href="${fileUrl(l.fileUrl)}" target="_blank" aria-label="Download"><i data-lucide="download" width="15" height="15"></i></a></div>`;
      }).join('');
      return items;
    }).join('');
    resourcesHtml = html || '<p class="small muted">No resources have been shared yet.</p>';
    draw();
  }).catch(() => { resourcesHtml = '<p class="small muted">Could not load resources.</p>'; draw(); });
})();
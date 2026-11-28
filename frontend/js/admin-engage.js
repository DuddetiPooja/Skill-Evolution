(function () {
  const root = document.getElementById('adminRoot');
  let tab = 'broadcast';
  root.innerHTML = AD.head('Announcements & Live Classes', 'Reach students and schedule sessions') + '<div id="tabHost"></div><div id="panel"></div>';
  AD.tabs(document.getElementById('tabHost'), [['broadcast', 'Broadcast'], ['announce', 'Announcements'], ['live', 'Live classes']], (t) => { tab = t; draw(); });
  const panel = document.getElementById('panel');
  const audOpts = '<option value="all">Everyone</option><option value="students">Students only</option><option value="mentors">Mentors only</option>';

  async function draw() {
    panel.innerHTML = '<p class="muted small">Loading...</p>';
    try { if (tab === 'broadcast') broadcast(); else if (tab === 'announce') await announce(); else await live(); } catch (e) { AD.fail(panel, e); }
  }

  function broadcast() {
    panel.innerHTML = '<div class="card card-pad" style="max-width:640px;"><h3 style="font-size:15px; margin-bottom:6px;">Send a notification</h3><p class="small muted mb-16">Appears in each user\'s notifications straight away.</p>' + AD.errBox +
      AD.field('Audience', '<select id="b-aud">' + audOpts + '</select>') + AD.field('Title', '<input id="b-title" type="text">') +
      AD.field('Message', '<textarea id="b-msg" rows="4"></textarea>') + AD.field('Link (optional)', '<input id="b-link" type="text" placeholder="e.g. courses.html">') +
      '<button class="btn btn-primary" id="b-go">Send notification</button></div>';
    document.getElementById('b-go').addEventListener('click', (e) => AD.run(e.target, panel.querySelector('.form-err'), async () => {
      const body = { audience: document.getElementById('b-aud').value, title: document.getElementById('b-title').value.trim(), message: document.getElementById('b-msg').value.trim(), link: document.getElementById('b-link').value.trim() };
      if (!body.title || !body.message) throw new Error('Title and message are required');
      if (!confirm('Send this to ' + (body.audience === 'all' ? 'everyone' : body.audience) + '?')) return;
      const full = await AD.full('/admin/notifications/broadcast', { method: 'POST', body });
      SE.toast(full.message || 'Sent');
      document.getElementById('b-title').value = ''; document.getElementById('b-msg').value = ''; document.getElementById('b-link').value = '';
    }, 'Sending...'));
  }

  async function announce() {
    const list = (await api('/admin/announcements')) || [];
    panel.innerHTML = '<div class="flex-between mb-16"><p class="muted small">' + list.length + ' announcement' + (list.length === 1 ? '' : 's') + '</p><button class="btn btn-primary btn-sm" id="newA">+ New announcement</button></div><div class="card">' +
      AD.table(['Title', 'Audience', 'Pinned', 'Posted', 'Actions'], list.map((a) => ['<strong>' + SE.esc(a.title) + '</strong><br><span class="small muted">' + SE.esc((a.message || '').slice(0, 90)) + '</span>', SE.esc(a.audience), a.isPinned ? 'Yes' : 'No', AD.fmt(a.createdAt), '<button class="btn btn-outline btn-sm" style="color:#D64545;" data-del="' + a._id + '">Delete</button>']), 'No announcements yet.') + '</div>';
    panel.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Delete this announcement?')) return;
      try { await api('/admin/announcements/' + b.getAttribute('data-del'), { method: 'DELETE' }); draw(); } catch (e) { SE.toast(e.message); }
    }));
    document.getElementById('newA').addEventListener('click', () => {
      const m = AD.modal('New announcement', AD.errBox + AD.field('Audience', '<select id="a-aud">' + audOpts + '</select>') + AD.field('Title', '<input id="a-title" type="text">') + AD.field('Message', '<textarea id="a-msg" rows="4"></textarea>') +
        '<label class="flex gap-8 small mb-16"><input id="a-pin" type="checkbox"> Pin to the top</label><button class="btn btn-primary btn-block" id="a-go">Post and notify</button>');
      m.$('#a-go').addEventListener('click', (e) => AD.run(e.target, m.$('.form-err'), async () => {
        const body = { audience: m.$('#a-aud').value, title: m.$('#a-title').value.trim(), message: m.$('#a-msg').value.trim(), isPinned: m.$('#a-pin').checked };
        if (!body.title || !body.message) throw new Error('Title and message are required');
        await api('/admin/announcements', { method: 'POST', body });
        m.close(); SE.toast('Announcement posted'); draw();
      }, 'Posting...'));
    });
  }

  async function live() {
    const [list, courses] = await Promise.all([api('/admin/live-classes'), api('/admin/courses?limit=100')]);
    const items = list || [];
    panel.innerHTML = '<div class="flex-between mb-16"><p class="muted small">' + items.length + ' class' + (items.length === 1 ? '' : 'es') + '</p><button class="btn btn-primary btn-sm" id="newL">+ Schedule class</button></div><div class="card">' +
      AD.table(['Class', 'Course', 'Mentor', 'When', 'Status', 'Actions'], items.map((c) => ['<strong>' + SE.esc(c.title) + '</strong>', SE.esc(c.course && c.course.title || '\u2014'), SE.esc(c.mentor && c.mentor.name || '\u2014'), AD.fmt(c.date) + '<br><span class="small muted">' + SE.esc(c.startTime) + ' \u2013 ' + SE.esc(c.endTime) + '</span>',
        '<select data-st="' + c._id + '" style="border:1.5px solid var(--border); border-radius:10px; padding:6px 8px; background:var(--paper); color:var(--ink-900);">' + ['scheduled', 'live', 'completed', 'cancelled'].map((s) => '<option' + (s === c.status ? ' selected' : '') + '>' + s + '</option>').join('') + '</select>',
        '<button class="btn btn-outline btn-sm" style="color:#D64545;" data-del="' + c._id + '">Delete</button>']), 'No live classes scheduled.') + '</div>';
    panel.querySelectorAll('[data-st]').forEach((s) => s.addEventListener('change', async () => {
      try { await api('/admin/live-classes/' + s.getAttribute('data-st'), { method: 'PUT', body: { status: s.value } }); SE.toast('Updated'); } catch (e) { SE.toast(e.message); draw(); }
    }));
    panel.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Delete this class?')) return;
      try { await api('/admin/live-classes/' + b.getAttribute('data-del'), { method: 'DELETE' }); draw(); } catch (e) { SE.toast(e.message); }
    }));
    document.getElementById('newL').addEventListener('click', () => {
      const cs = (courses || []).filter((c) => c.mentor);
      if (!cs.length) return SE.toast('Create a course with a mentor first');
      const m = AD.modal('Schedule live class', AD.errBox + AD.field('Title', '<input id="l-title" type="text">') +
        AD.field('Course (its mentor will teach)', '<select id="l-course">' + AD.opts(cs, (c) => c._id, (c) => c.title + ' \u2014 ' + c.mentor.name) + '</select>') +
        AD.field('Date', '<input id="l-date" type="date">') +
        '<div class="grid grid-2 gap-12">' + AD.field('Start time', '<input id="l-st" type="time">') + AD.field('End time', '<input id="l-et" type="time">') + '</div>' +
        AD.field('Meeting link (optional)', '<input id="l-link" type="text" placeholder="https://meet.google.com/...">') + '<button class="btn btn-primary btn-block" id="l-go">Schedule</button>');
      m.$('#l-go').addEventListener('click', (e) => AD.run(e.target, m.$('.form-err'), async () => {
        const c = cs.find((x) => x._id === m.$('#l-course').value);
        const body = { title: m.$('#l-title').value.trim(), course: c._id, mentor: c.mentor._id || c.mentor, date: m.$('#l-date').value, startTime: m.$('#l-st').value, endTime: m.$('#l-et').value, meetingLink: m.$('#l-link').value.trim() };
        if (!body.title || !body.date || !body.startTime || !body.endTime) throw new Error('Title, date, start and end time are required');
        await api('/admin/live-classes', { method: 'POST', body });
        m.close(); SE.toast('Class scheduled'); draw();
      }, 'Scheduling...'));
    });
  }
  draw();
})();
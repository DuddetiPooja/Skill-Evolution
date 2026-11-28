(function () {
  const box = document.getElementById('chatBox'), form = document.getElementById('chatForm'), input = document.getElementById('chatInput');
  const first = ((Auth.user && Auth.user.name) || 'there').split(' ')[0];
  const initial = ((Auth.user && Auth.user.name) || 'S').charAt(0).toUpperCase();
  let busy = false;

  const fmtText = (t) => SE.esc(t).replace(/\n/g, '<br>');
  function add(role, text, extra) {
    const div = document.createElement('div');
    div.className = 'msg' + (role === 'user' ? ' user' : '');
    div.innerHTML = `<div class="msg-avatar">${role === 'user' ? SE.esc(initial) : '\uD83E\uDD16'}</div><div class="msg-bubble"${extra || ''}>${fmtText(text)}</div>`;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
  }
  const greet = () => add('assistant', `Hi ${first}! I'm your AI Mentor. Ask me about any lesson, your career, or anything you're stuck on.`);

  api('/student/ai-mentor/history').then((h) => {
    box.innerHTML = '';
    if (!h || !h.length) return greet();
    h.forEach((m) => add(m.role, m.content));
  }).catch(() => { box.innerHTML = ''; greet(); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || busy) return;
    busy = true; input.value = '';
    add('user', text);
    const typing = add('assistant', 'Thinking...', ' style="opacity:.6;"');
    try {
      const r = await api('/student/ai-mentor/chat', { method: 'POST', body: { message: text } });
      typing.remove();
      add('assistant', r.content);
    } catch (err) {
      typing.remove();
      add('assistant', err.message);
    }
    busy = false; input.focus();
  });

  document.getElementById('newChat').addEventListener('click', async () => {
    if (!confirm('Start a new chat? This clears your current conversation.')) return;
    try { await api('/student/ai-mentor/history', { method: 'DELETE' }); box.innerHTML = ''; greet(); }
    catch (e) { SE.toast(e.message); }
  });
})();
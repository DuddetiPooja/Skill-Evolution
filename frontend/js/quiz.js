(function () {
  const grid = document.getElementById('quiz-grid');
  const modal = document.getElementById('quiz-modal'), body = document.getElementById('quiz-modal-body');
  const palette = [['atom', 'var(--blue)', 'var(--blue-bg)'], ['coffee', 'var(--gold)', 'var(--gold-bg)'], ['braces', 'var(--green)', 'var(--green-bg)'], ['palette', 'var(--violet-600)', 'var(--violet-50)'], ['network', 'var(--red)', 'var(--red-bg)']];
  let quizzes = [], last = {}, state = null, timer = null;

  function closeModal() { clearInterval(timer); modal.classList.remove('open'); }
  document.getElementById('quiz-close').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  function drawGrid() {
    if (!quizzes.length) { grid.innerHTML = '<p class="muted small" style="grid-column:1/-1;">No quizzes are available for your courses yet.</p>'; return; }
    grid.innerHTML = quizzes.map((q, i) => {
      const p = palette[i % palette.length];
      const badge = last[q._id] != null
        ? `<span class="tag tag-green"><i data-lucide="check-circle-2" width="12" height="12"></i> ${last[q._id]}% last</span>`
        : '<span class="tag" style="background:var(--ink-100); color:var(--ink-400);">Not attempted</span>';
      return `<div class="card card-pad">
        <div class="flex-between">
          <div class="stat-ico" style="background:${p[2]}; width:44px; height:44px;"><i data-lucide="${p[0]}" style="color:${p[1]}" width="20" height="20"></i></div>${badge}
        </div>
        <h5 style="font-size:14px; font-weight:700; margin-top:14px;">${SE.esc(q.title)}</h5>
        <p class="small muted mt-8">${SE.esc(q.courseTitle)}</p>
        <div class="flex gap-16 small muted mt-12"><span>${q.totalQuestions} questions</span><span class="flex gap-8"><i data-lucide="clock" width="12" height="12"></i>${q.timeLimitMinutes} min</span><span>+${q.skillCoinsReward} coins</span></div>
        <button class="btn ${last[q._id] != null ? 'btn-outline' : 'btn-primary'} btn-block btn-sm mt-16" data-quiz-id="${q._id}">${last[q._id] != null ? 'Retake quiz' : 'Start quiz'}</button>
      </div>`;
    }).join('');
    if (window.lucide) lucide.createIcons();
  }

  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-quiz-id]');
    if (!btn) return;
    const quiz = quizzes.find((q) => q._id === btn.getAttribute('data-quiz-id'));
    state = { quiz, step: 0, answers: {}, selected: null, left: (quiz.timeLimitMinutes || 10) * 60 };
    modal.classList.add('open');
    clearInterval(timer);
    timer = setInterval(() => {
      state.left -= 1;
      const el = document.getElementById('quiz-timer');
      if (el) el.textContent = SE.mmss(Math.max(state.left, 0));
      if (state.left <= 0) { clearInterval(timer); finish(true); }
    }, 1000);
    renderStep();
  });

  function renderStep() {
    const { quiz, step } = state, q = quiz.questions[step];
    const pct = (step / quiz.questions.length) * 100;
    body.innerHTML = `
      <div class="flex-between mb-8"><p class="small muted">Question ${step + 1} of ${quiz.questions.length} &middot; ${SE.esc(quiz.title)}</p>
        <span class="tag tag-gold"><i data-lucide="clock" width="12" height="12"></i> <span id="quiz-timer">${SE.mmss(Math.max(state.left, 0))}</span></span></div>
      <div class="quiz-progress-track"><div class="quiz-progress-fill" style="width:${pct}%"></div></div>
      <p style="font-weight:700; font-size:15px; margin-bottom:16px;">${SE.esc(q.questionText)}</p>
      <div id="quiz-options">${q.options.map((o) => `<button class="quiz-option${state.answers[q._id] === o.index ? ' selected' : ''}" data-i="${o.index}">${SE.esc(o.text)}</button>`).join('')}</div>
      <div class="flex-between mt-16">
        <button class="btn btn-ghost btn-sm" id="quiz-exit">Exit quiz</button>
        <button class="btn btn-primary btn-sm" id="quiz-next" ${state.answers[q._id] == null ? 'disabled' : ''}>${step + 1 === quiz.questions.length ? 'Finish' : 'Next question'}</button>
      </div>`;
    if (window.lucide) lucide.createIcons();
    document.getElementById('quiz-exit').addEventListener('click', closeModal);
    body.querySelectorAll('#quiz-options .quiz-option').forEach((opt) => opt.addEventListener('click', () => {
      body.querySelectorAll('#quiz-options .quiz-option').forEach((o) => o.classList.remove('selected'));
      opt.classList.add('selected');
      state.answers[q._id] = parseInt(opt.getAttribute('data-i'), 10);
      document.getElementById('quiz-next').disabled = false;
    }));
    document.getElementById('quiz-next').addEventListener('click', () => {
      if (step + 1 < quiz.questions.length) { state.step += 1; renderStep(); } else finish(false);
    });
  }

  async function finish(timeUp) {
    clearInterval(timer);
    const { quiz } = state;
    body.innerHTML = '<p class="muted" style="text-align:center; padding:30px 0;">' + (timeUp ? "Time's up! " : '') + 'Submitting your answers...</p>';
    const answers = Object.keys(state.answers).map((qid) => ({ questionId: qid, selectedOptionIndex: state.answers[qid] }));
    try {
      const r = await api('/student/quizzes/' + quiz._id + '/submit', { method: 'POST', body: { answers } });
      last[quiz._id] = r.scorePercent;
      const good = r.scorePercent >= 50;
      const review = (r.review || []).map((item, i) => {
        const opts = item.options.map((text, idx) => {
          const isRight = idx === item.correctIndex, isPicked = idx === item.selectedIndex;
          let style = 'border:1.5px solid var(--border);', mark = '';
          if (isRight) { style = 'border:1.5px solid var(--green); background:var(--green-bg);'; mark = ' <strong style="color:var(--green);">&#10003; Correct answer</strong>'; }
          else if (isPicked) { style = 'border:1.5px solid var(--red); background:var(--red-bg);'; mark = ' <strong style="color:var(--red);">&#10007; Your answer</strong>'; }
          if (isRight && isPicked) mark = ' <strong style="color:var(--green);">&#10003; Your answer (correct)</strong>';
          return '<div class="small" style="' + style + ' border-radius:10px; padding:8px 12px; margin-top:6px;">' + SE.esc(text) + mark + '</div>';
        }).join('');
        const skipped = item.selectedIndex == null ? '<p class="small" style="color:var(--red); margin-top:6px;">Not answered</p>' : '';
        return '<div style="margin-top:16px; text-align:left;"><p style="font-weight:700; font-size:14px;">' + (i + 1) + '. ' + SE.esc(item.questionText) + '</p>' + opts + skipped + '</div>';
      }).join('');
      body.innerHTML = `<div style="max-height:75vh; overflow-y:auto; padding-right:4px;"><div style="text-align:center; padding:10px 0;">
        <div class="stat-ico" style="background:var(--gold-bg); margin:0 auto 16px; width:56px; height:56px;"><i data-lucide="trophy" width="26" height="26" style="color:var(--gold)"></i></div>
        <h2 style="font-size:30px;">${r.scorePercent}%</h2>
        <p class="small muted mt-8">You got ${r.correctCount} out of ${r.totalQuestions} correct.</p>
        <p class="small mt-8" style="color:${r.coinsAwarded ? 'var(--green)' : 'var(--ink-400)'}; font-weight:700;">${r.coinsAwarded ? '+' + r.coinsAwarded + ' Skill Coins earned!' : (good ? 'Coins are only awarded on your first attempt.' : 'Score 50% or more on your first attempt to earn coins.')}</p>
        <button class="btn btn-primary mt-24" id="quiz-done">Back to quizzes</button></div>
        ${review ? '<h4 style="font-size:15px; margin-top:20px; text-align:left;">Review your answers</h4>' + review : ''}
        <div style="text-align:center; margin-top:20px;"><button class="btn btn-outline btn-sm" id="quiz-done-2">Back to quizzes</button></div></div>`;
      if (window.lucide) lucide.createIcons();
      ['quiz-done', 'quiz-done-2'].forEach((id) => { const b = document.getElementById(id); if (b) b.addEventListener('click', () => { closeModal(); drawGrid(); }); });
      api('/auth/me').then((me) => me && SE.setCoins(me.skillCoins)).catch(() => {});
    } catch (e) {
      body.innerHTML = `<p style="color:#D64545; text-align:center; padding:20px 0;">${SE.esc(e.message)}</p><div style="text-align:center;"><button class="btn btn-outline btn-sm" id="quiz-done">Close</button></div>`;
      document.getElementById('quiz-done').addEventListener('click', closeModal);
    }
  }

  api('/student/courses').then(async (courses) => {
    courses = courses || [];
    const lists = await Promise.all(courses.map((c) => api('/student/courses/' + c._id + '/quizzes').catch(() => [])));
    quizzes = [];
    courses.forEach((c, i) => (lists[i] || []).forEach((q) => quizzes.push(Object.assign({ courseTitle: c.title }, q))));
    quizzes.forEach((q) => { if (q.lastScorePercent != null) last[q._id] = q.lastScorePercent; });
    drawGrid();
  }).catch((e) => { grid.innerHTML = `<p class="small" style="color:#D64545; grid-column:1/-1;">${SE.esc(e.message)}</p>`; });
})();
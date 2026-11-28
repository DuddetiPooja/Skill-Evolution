(function () {
  const $ = (id) => document.getElementById(id);
  const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const views = ['home', 'quiz', 'result'];
  const show = (v) => views.forEach((x) => ($('view-' + x).style.display = x === v ? '' : 'none'));
  let paths = [], skillNames = {}, quiz = [], answers = {}, step = 0, targetId = null;

  const scoreColor = (s) => (s >= 70 ? 'var(--green)' : s >= 40 ? 'var(--gold)' : 'var(--red)');
  const bar = (label, pct, color, extra) => `<div class="mb-8" style="margin-bottom:12px;">
    <div class="flex-between small" style="margin-bottom:5px;"><span style="font-weight:600;">${SE.esc(label)}</span><span class="muted">${Math.round(pct)}%${extra || ''}</span></div>
    <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, pct)}%; background:${color};"></div></div></div>`;

  function renderRecs(recs) {
    return recs.map((r, i) => {
      const cp = r.careerPath || {}, title = r.careerPathTitle || cp.title || 'Career path';
      const missing = r.missingSkills || [], courses = r.suggestedCourses || [];
      return `<div class="card card-pad" style="margin-bottom:16px;">
        <div class="flex-between"><div><span class="small muted">${i === 0 ? 'Best match' : 'Also consider'}</span><h4 style="font-size:17px; margin-top:2px;">${SE.esc(title)}</h4></div>
          <span class="tag ${r.matchPercent >= 70 ? 'tag-green' : r.matchPercent >= 40 ? 'tag-gold' : 'tag-red'}" style="font-size:14px; padding:6px 12px;">${Math.round(r.matchPercent)}% match</span></div>
        ${missing.length ? `<p class="small muted mt-12" style="margin-bottom:8px;">Skills to build</p>` + missing.map((m) => {
          const name = m.skillName || (m.skill && m.skill.name) || skillNames[m.skill] || 'Skill';
          return bar(name, m.currentScore, scoreColor(m.currentScore), ` of ${m.requiredLevel}% needed`);
        }).join('') : '<p class="small mt-12" style="color:var(--green); font-weight:600;">You already meet every skill requirement for this path 🎉</p>'}
        ${courses.length ? `<p class="small muted mt-12" style="margin-bottom:8px;">Suggested courses</p><div class="flex gap-8" style="flex-wrap:wrap;">${courses.map((c) => `<a class="btn btn-outline btn-sm" href="course-details.html?id=${SE.esc(c._id)}">${SE.esc(c.title)}</a>`).join('')}</div>` : ''}
      </div>`;
    }).join('') || '<p class="muted small">No career paths to match yet.</p>';
  }

  // ---- Home: latest result + browse + history ----
  async function loadHome() {
    try {
      paths = (await api('/student/career-paths')) || [];
      paths.forEach((p) => (p.requiredSkills || []).forEach((r) => { if (r.skill) skillNames[r.skill._id] = r.skill.name; }));
      $('path-grid').innerHTML = paths.length ? paths.map((p) => `<div class="card card-pad">
        <div class="stat-ico" style="background:var(--violet-50); width:44px; height:44px;"><i data-lucide="${SE.esc(p.icon || 'compass')}" style="color:var(--violet-600)" width="20" height="20"></i></div>
        <h5 style="font-size:15px; font-weight:700; margin-top:14px;">${SE.esc(p.title)}</h5>
        <p class="small muted mt-8" style="min-height:36px;">${SE.esc(p.description)}</p>
        <div class="flex gap-8 mt-12" style="flex-wrap:wrap;">${(p.requiredSkills || []).map((r) => r.skill ? `<span class="tag tag-blue">${SE.esc(r.skill.name)} · ${r.requiredLevel}%</span>` : '').join('')}</div>
        <button class="btn btn-primary btn-block btn-sm mt-16" data-start="${p._id}">Assess me for this path</button></div>`).join('')
        : '<p class="muted small" style="grid-column:1/-1;">No career paths have been added yet.</p>';
    } catch (e) { $('path-grid').innerHTML = `<p class="small" style="color:#D64545; grid-column:1/-1;">${SE.esc(e.message)}</p>`; }

    try {
      const latest = await api('/student/assessment/latest');
      if (latest) {
        $('latest').innerHTML = `<div class="section-head"><h3>Your latest result</h3><span class="small muted">${fmt(latest.createdAt)}</span></div>` +
          (latest.skillScores.length ? '<div class="card card-pad" style="margin-bottom:16px;"><p class="small muted" style="margin-bottom:10px;">Your skill scores</p>' +
            latest.skillScores.map((s) => bar(skillNames[s.skill] || 'Skill', s.score, scoreColor(s.score))).join('') + '</div>' : '') +
          renderRecs(latest.recommendations.map((r) => ({ ...r, careerPathTitle: r.careerPath && r.careerPath.title })));
        $('latest-wrap').style.display = '';
      }
    } catch (e) { /* no result yet is fine */ }

    try {
      const hist = (await api('/student/assessment/history')) || [];
      $('history').innerHTML = hist.length ? hist.map((h) => {
        const top = h.recommendations && h.recommendations[0];
        return `<div class="list-row"><div class="list-ico" style="background:var(--violet-50);"><i data-lucide="target" style="color:var(--violet-600)" width="19" height="19"></i></div>
          <div style="flex:1;"><h5 style="font-size:13.5px; font-weight:700;">${SE.esc(h.targetCareerPath ? h.targetCareerPath.title : 'General assessment')}</h5>
          <p class="small muted">${fmt(h.createdAt)}${top && top.careerPath ? ' · Top: ' + SE.esc(top.careerPath.title) : ''}</p></div>
          ${top ? `<span class="tag tag-blue">${Math.round(top.matchPercent)}%</span>` : ''}</div>`;
      }).join('') : '<p class="muted small">No assessments taken yet.</p>';
    } catch (e) { $('history').innerHTML = ''; }
    if (window.lucide) lucide.createIcons();
  }

  // ---- Assessment ----
  async function start(pathId) {
    targetId = pathId || null; answers = {}; step = 0;
    try {
      quiz = (await api('/student/assessment/quiz?limit=15' + (pathId ? '&careerPathId=' + pathId : ''))) || [];
    } catch (e) { return SE.toast(e.message); }
    if (!quiz.length) return SE.toast('No assessment questions are available yet.');
    show('quiz'); window.scrollTo(0, 0); drawStep();
  }

  function drawStep() {
    const q = quiz[step], last = step === quiz.length - 1, chosen = answers[q._id];
    $('quiz-body').innerHTML = `
      <div class="flex-between small muted" style="margin-bottom:8px;"><span>Question ${step + 1} of ${quiz.length}</span><span class="tag tag-blue">${SE.esc(q.difficulty || '')}</span></div>
      <div class="quiz-progress-track"><div class="quiz-progress-fill" style="width:${(step / quiz.length) * 100}%;"></div></div>
      <h4 style="font-size:17px; line-height:1.5; margin-bottom:18px;">${SE.esc(q.questionText)}</h4>
      ${q.options.map((o) => `<button class="quiz-option ${chosen === o.index ? 'selected' : ''}" data-opt="${o.index}">${SE.esc(o.text)}</button>`).join('')}
      <div class="flex-between mt-16"><button class="btn btn-outline btn-sm" id="q-back" ${step === 0 ? 'disabled' : ''}>Back</button>
        <button class="btn btn-primary btn-sm" id="q-next" ${chosen == null ? 'disabled' : ''}>${last ? 'Submit' : 'Next'}</button></div>`;
  }

  $('quiz-body').addEventListener('click', async (e) => {
    const opt = e.target.closest('[data-opt]');
    if (opt) { answers[quiz[step]._id] = Number(opt.dataset.opt); return drawStep(); }
    if (e.target.id === 'q-back') { step -= 1; return drawStep(); }
    if (e.target.id === 'q-next') {
      if (step < quiz.length - 1) { step += 1; return drawStep(); }
      e.target.disabled = true; e.target.textContent = 'Scoring…';
      try {
        const out = await api('/student/assessment/submit', { method: 'POST', body: {
          targetCareerPathId: targetId || undefined,
          answers: Object.keys(answers).map((id) => ({ questionId: id, selectedOptionIndex: answers[id] })),
        } });
        $('result-body').innerHTML = '<div class="card card-pad" style="margin-bottom:16px;"><p class="small muted" style="margin-bottom:10px;">Your skill scores</p>' +
          out.skillScores.map((s) => bar(s.skillName || skillNames[s.skill] || 'Skill', s.score, scoreColor(s.score))).join('') + '</div>' + renderRecs(out.recommendations);
        show('result'); window.scrollTo(0, 0);
        $('latest-wrap').style.display = 'none'; loadHome();
      } catch (err) { SE.toast(err.message); e.target.disabled = false; e.target.textContent = 'Submit'; }
    }
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('#start-general')) return start(null);
    const s = e.target.closest('[data-start]'); if (s) return start(s.dataset.start);
    if (e.target.closest('[data-home]')) { show('home'); window.scrollTo(0, 0); }
  });

  show('home'); loadHome();
})();
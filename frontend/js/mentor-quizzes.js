(function () {
  const $ = (id) => document.getElementById(id);
  let quizzes = [];
  MT.bindModal('quiz-modal'); MT.bindModal('attempts-modal');

  async function load() {
    const box = $('quiz-list');
    try {
      quizzes = (await api('/mentor/quizzes')) || [];
      box.innerHTML = quizzes.length ? quizzes.map((q, i) => `<div class="card card-pad">
        <div class="flex-between"><span class="tag tag-blue">${SE.esc(q.course ? q.course.title : 'Course')}</span><span class="tag ${MT.statusTag(q.status)}">${SE.esc(q.status)}</span></div>
        <h5 style="font-size:15px; font-weight:700; margin-top:12px;">${SE.esc(q.title)}</h5>
        <div class="flex gap-16 small muted mt-12" style="flex-wrap:wrap;"><span>${q.questions.length} questions</span><span>${q.timeLimitMinutes} min</span><span>🪙 ${q.skillCoinsReward}</span></div>
        <div class="flex gap-8 mt-16"><button class="btn btn-primary btn-sm" style="flex:1;" data-attempts="${i}">View attempts</button>
          <button class="btn btn-outline btn-sm" data-del="${i}" style="color:var(--red);">Delete</button></div></div>`).join('')
        : '<p class="muted small" style="grid-column:1/-1;">No quizzes yet. Click "New quiz" to create one.</p>';
    } catch (e) { box.innerHTML = MT.err(e); }
  }

  $('quiz-list').addEventListener('click', async (e) => {
    const at = e.target.closest('[data-attempts]'), del = e.target.closest('[data-del]');
    if (at) return openAttempts(quizzes[+at.dataset.attempts]);
    if (del) {
      const q = quizzes[+del.dataset.del];
      if (!confirm('Delete "' + q.title + '"? Students will lose access to it.')) return;
      try { await api('/mentor/quizzes/' + q._id, { method: 'DELETE' }); SE.toast('Quiz deleted'); load(); } catch (err) { SE.toast(err.message); }
    }
  });

  async function openAttempts(q) {
    $('attempts-title').textContent = q.title;
    $('attempts-body').innerHTML = MT.empty('Loading…');
    MT.open('attempts-modal');
    try {
      const d = await api('/mentor/quizzes/' + q._id + '/attempts');
      $('attempts-body').innerHTML = `<div class="flex gap-8 mb-16" style="margin-bottom:14px;"><span class="tag tag-blue">${d.totalAttempts} attempts</span><span class="tag tag-green">Class average ${d.avgScore}%</span></div>` +
        (d.attempts.length ? `<div style="overflow-x:auto;"><table class="table"><thead><tr><th>Student</th><th>Score</th><th>Correct</th><th>Date</th></tr></thead><tbody>${d.attempts.map((a) => `<tr>
          <td><strong>${SE.esc(a.student ? a.student.name : 'Student')}</strong></td><td>${Math.round(a.scorePercent)}%</td><td>${a.correctCount} / ${a.totalQuestions}</td><td>${MT.fmtDate(a.submittedAt)}</td></tr>`).join('')}</tbody></table></div>` : MT.empty('Nobody has attempted this quiz yet.'));
    } catch (err) { $('attempts-body').innerHTML = MT.err(err); }
  }

  // ---- Create quiz (dynamic questions) ----
  let qCount = 0;
  function addQuestion() {
    const n = ++qCount, box = $('questions');
    const div = document.createElement('div');
    div.className = 'card card-pad'; div.style.marginBottom = '12px'; div.dataset.q = n;
    div.innerHTML = `<div class="flex-between"><strong>Question ${box.children.length + 1}</strong><button type="button" class="btn btn-outline btn-sm" data-rmq style="color:var(--red);">Remove</button></div>
      <div class="field mt-8"><input type="text" data-qtext placeholder="Type the question" required></div>
      ${[0, 1, 2, 3].map((i) => `<div class="flex gap-8" style="margin-bottom:8px;"><input type="radio" name="correct-${n}" value="${i}" ${i === 0 ? 'checked' : ''} title="Mark as the correct answer" style="accent-color:var(--violet-600);">
        <input type="text" data-opt placeholder="Option ${i + 1}${i > 1 ? ' (optional)' : ''}" ${i < 2 ? 'required' : ''} style="flex:1; padding:10px 12px; border:1.5px solid var(--border); border-radius:10px; background:var(--paper); color:inherit;"></div>`).join('')}
      <p class="field-hint">Select the circle next to the correct answer. At least 2 options.</p>`;
    box.appendChild(div);
  }
  function renumber() { [...$('questions').children].forEach((d, i) => { d.querySelector('strong').textContent = 'Question ' + (i + 1); }); }

  $('new-btn').addEventListener('click', async () => {
    const list = await MT.courses().catch(() => []);
    $('q-course').innerHTML = list.length ? list.map((c) => `<option value="${SE.esc(c._id)}">${SE.esc(c.title)}</option>`).join('') : '<option value="">No courses assigned to you</option>';
    if (!$('questions').children.length) addQuestion();
    MT.open('quiz-modal');
  });
  $('add-q').addEventListener('click', addQuestion);
  $('questions').addEventListener('click', (e) => {
    if (!e.target.closest('[data-rmq]')) return;
    if ($('questions').children.length === 1) return SE.toast('A quiz needs at least one question');
    e.target.closest('[data-q]').remove(); renumber();
  });

  // ---- Bulk import from CSV / text file ----
  // Row format: question, option1, option2, option3, option4, correct (1-4, A-D, or the exact option text)
  function parseCSV(text) {
    const rows = []; let row = [], cur = '', q = false;
    text = text.replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cur); cur = '';
        if (row.some((x) => x.trim())) rows.push(row);
        row = [];
      } else cur += c;
    }
    row.push(cur);
    if (row.some((x) => x.trim())) rows.push(row);
    return rows;
  }
  function rowsToQuestions(rows) {
    const out = [], errors = [];
    rows.forEach((r, idx) => {
      const cells = r.map((x) => x.trim());
      if (idx === 0 && /^question/i.test(cells[0])) return; // header row
      const text = cells[0], opts = cells.slice(1, 5);
      const ans = (cells[5] || '').trim();
      const n = idx + 1;
      if (!text) return errors.push('Row ' + n + ': question is empty');
      if (opts.filter(Boolean).length < 2) return errors.push('Row ' + n + ': needs at least 2 options');
      let correct = -1;
      if (/^[1-4]$/.test(ans)) correct = +ans - 1;
      else if (/^[a-dA-D]$/.test(ans)) correct = ans.toUpperCase().charCodeAt(0) - 65;
      else if (ans) correct = opts.findIndex((o) => o && o.toLowerCase() === ans.toLowerCase());
      if (correct < 0 || !opts[correct]) return errors.push('Row ' + n + ': correct answer must be 1-4, A-D or match an option');
      out.push({ text, opts, correct });
    });
    return { questions: out, errors };
  }
  function fillQuestions(list) {
    const box = $('questions');
    // drop an untouched blank question so imported ones start at Question 1
    [...box.children].forEach((d) => {
      if (![...d.querySelectorAll('input[type=text]')].some((i) => i.value.trim())) d.remove();
    });
    list.forEach((item) => {
      addQuestion();
      const d = box.lastElementChild;
      d.querySelector('[data-qtext]').value = item.text;
      d.querySelectorAll('[data-opt]').forEach((o, i) => { o.value = item.opts[i] || ''; });
      d.querySelectorAll('input[type=radio]').forEach((r, i) => { r.checked = i === item.correct; });
    });
    renumber();
  }
  $('import-btn').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { questions, errors } = rowsToQuestions(parseCSV(await file.text()));
      if (errors.length) return SE.toast(errors[0] + (errors.length > 1 ? ' (+' + (errors.length - 1) + ' more)' : ''));
      if (!questions.length) return SE.toast('No questions found in that file');
      fillQuestions(questions);
      SE.toast(questions.length + ' question' + (questions.length === 1 ? '' : 's') + ' imported. Review them, then click Create quiz.');
    } catch (err) { SE.toast('Could not read that file'); }
  });
  $('template-btn').addEventListener('click', () => {
    const csv = 'question,option1,option2,option3,option4,correct\r\n' +
      'What does SEO stand for?,Search Engine Optimization,Social Engagement Overview,Site Email Outreach,Search Engine Operations,1\r\n' +
      'Which tool tracks website traffic?,Google Analytics,Microsoft Excel,Notepad,Canva,A\r\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'quiz-template.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  $('quiz-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, btn = $('quiz-btn');
    if (!f.courseId.value) return SE.toast('You have no course to add a quiz to');
    const questions = [...$('questions').children].map((d) => {
      const correct = +d.querySelector('input[type=radio]:checked').value;
      const opts = [...d.querySelectorAll('[data-opt]')].map((o, i) => ({ text: o.value.trim(), isCorrect: i === correct })).filter((o) => o.text);
      return { questionText: d.querySelector('[data-qtext]').value.trim(), options: opts };
    });
    const bad = questions.findIndex((q) => q.options.length < 2 || q.options.filter((o) => o.isCorrect).length !== 1);
    if (bad >= 0) return SE.toast('Question ' + (bad + 1) + ': pick a correct answer that has text, and give at least 2 options');
    btn.disabled = true; btn.textContent = 'Creating…';
    try {
      await api('/mentor/quizzes', { method: 'POST', body: { courseId: f.courseId.value, title: f.elements.title.value.trim(), description: f.description.value.trim(), timeLimitMinutes: +f.timeLimitMinutes.value || 10, skillCoinsReward: +f.skillCoinsReward.value || 0, questions } });
      SE.toast('Quiz created'); f.reset(); $('questions').innerHTML = ''; MT.close('quiz-modal'); load();
    } catch (err) { SE.toast(err.message); }
    btn.disabled = false; btn.textContent = 'Create quiz';
  });

  load();
})();
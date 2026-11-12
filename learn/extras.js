'use strict';
// Server-graded assessment, the AI tutor and the certificate panel. Loaded after the original course scripts,
// replacing their in-browser grading (which shipped the answers) with calls to the API.
(function () {
 const C = window.COURSE_CONFIG, KEY = 'bsoe_ps_token', ID = COURSE_ID;
 const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
 async function api(path, opt = {}) {
  try {
   const r = await fetch(C.api + path, {...opt, headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem(KEY)}});
   let d = {}; try { d = await r.json(); } catch { /* non-JSON body */ }
   if (r.status === 401) { localStorage.removeItem(KEY); location.replace('index.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); }
   return {ok: r.ok, status: r.status, d};
  } catch { return {ok: false, status: 0, d: {message: 'We could not reach the course server. Check your connection and try again.'}}; }
 }
 const answer = (kind, choice) => api('/assessment/answer', {method: 'POST', body: JSON.stringify({course: ID, module: moduleIndex, kind, choice})});

 window.gradeQuiz = async function () {
  const sel = document.querySelector('input[name=answer]:checked'), el = document.getElementById('quizStatus');
  if (!sel) { el.textContent = 'Select an answer first.'; return; }
  el.className = 'status'; el.textContent = 'Checking…';
  const r = await answer('quiz', Number(sel.value));
  if (!r.ok) { el.className = 'status bad'; el.textContent = r.d.message || 'Could not check your answer. Please try again.'; return; }
  const v = get('quiz') || {}; v[moduleIndex] = {correct: r.d.correct, attempted: true}; put('quiz', v);
  el.className = 'status ' + (r.d.correct ? 'good' : 'bad');
  el.textContent = r.d.correct ? '✓ Correct.' : 'Not yet. Re-read the concept, check the safety notes and try again.';
  panel(r.d.progress);
 };
 window.checkDeepCase = async function () {
  const sel = document.querySelector('input[name=deepCase]:checked'), el = document.getElementById('deepCaseStatus');
  if (!sel) { el.textContent = 'Select an answer first.'; return; }
  el.className = ''; el.textContent = 'Checking…';
  const r = await answer('case', Number(sel.value));
  if (!r.ok) { el.className = 'bad'; el.textContent = r.d.message || 'Could not check your answer. Please try again.'; return; }
  const st = get('caseQuiz') || {}; st[moduleIndex] = {correct: r.d.correct, attempted: true}; put('caseQuiz', st);
  el.className = r.d.correct ? 'good' : 'bad';
  el.textContent = (r.d.correct ? '✓ Correct — ' : 'Reconsider — ') + (r.d.rationale || '');
  panel(r.d.progress);
 };

 // AI tutor
 const origTip = window.tutorTip;
 let hist = [], histModule = -1;
 async function ask(mode, message) {
  const node = document.getElementById('tutorReply');
  if (histModule !== moduleIndex) { hist = []; histModule = moduleIndex; }
  node.textContent = 'Thinking…';
  const r = await api('/tutor', {method: 'POST', body: JSON.stringify({course: ID, module: moduleIndex, mode, message, history: hist.slice(-6)})});
  if (!r.ok) { node.textContent = r.d.message || 'The tutor is not available right now. Use the lesson text and safety notes.'; return false; }
  node.textContent = r.d.answer;
  hist.push({role: 'user', content: message}, {role: 'assistant', content: r.d.answer});
  return true;
 }
 window.askTutor = async function () { const i = document.getElementById('tutorInput'), v = i.value.trim(); if (v) { await ask('explain', v); i.value = ''; } };
 window.tutorTip = async function (mode) {
  const map = {explain: ['explain', 'Explain this module in simple words.'], practice: ['question', 'Give me one practice question on this module.'], safety: ['safety', 'What are the safety boundaries for this module?']};
  const m = map[mode] || map.explain;
  if (!(await ask(m[0], m[1])) && origTip) origTip(mode);
 };

 // Certificate panel
 function panel(p) {
  if (!p) return;
  let box = document.getElementById('certBox');
  if (!box) { box = document.createElement('div'); box.id = 'certBox'; box.className = 'block'; box.style.marginTop = '14px'; document.querySelector('aside.sidebar').appendChild(box); }
  const head = '<div class="kicker">Certificate</div><p class="small">' + p.answered + '/' + p.total + ' assessment questions answered · ' + p.correctFirst + ' right first time</p>';
  let body;
  if (p.certificateId) body = '<p><a class="btn gold" href="certificate.html?id=' + encodeURIComponent(p.certificateId) + '" target="_blank" rel="noopener">View your certificate ↗</a></p><p class="small muted">Certificate ' + esc(p.certificateId) + '</p>';
  else if (p.answered < p.total) body = '<p class="small muted">Answer the knowledge question and the case question in every module. Your first answer to each counts: you need ' + p.passMark + ' of ' + p.total + ' right first time.</p>';
  else if (!p.passed) body = '<p class="small bad">You needed ' + p.passMark + ' right on first attempts. Contact BSOE about re-assessment.</p>';
  else body = '<p class="small good">You passed the assessment.</p><label class="small">Full name exactly as on your NIN or BVN<input id="certName" type="text" autocomplete="name" style="width:100%;box-sizing:border-box;margin:6px 0"></label><button class="btn gold" id="certGo" type="button">Get my certificate</button><p class="small muted" id="certMsg">The name cannot be changed afterwards.</p>';
  box.innerHTML = head + body;
  const go = document.getElementById('certGo');
  if (go) go.onclick = async () => {
   const msg = document.getElementById('certMsg'); msg.textContent = 'Issuing…';
   const r = await api('/certificate/claim', {method: 'POST', body: JSON.stringify({course: ID, name: document.getElementById('certName').value})});
   if (!r.ok) { msg.className = 'small bad'; msg.textContent = r.d.message || 'Could not issue the certificate.'; return; }
   refresh();
  };
 }
 async function refresh() { const r = await api('/progress/' + encodeURIComponent(ID)); if (r.ok) panel(r.d); }
 refresh();
})();

(function () {
  var C = window.JOIN || {}, form = document.getElementById('form'), $ = function (id) { return document.getElementById(id); };
  var q = new URLSearchParams(location.search), source = (q.get('s') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
  if (!source) { try { source = document.referrer ? new URL(document.referrer).hostname.replace(/[^a-z0-9_-]/g, '-').slice(0, 40) : 'direct'; } catch (e) { source = 'direct'; } }

  if (C.organisation) document.querySelectorAll('[data-org]').forEach(function (e) { e.textContent = C.organisation; });
  var ways = [];
  if (C.email) ways.push(['mailto:' + C.email, C.email]);
  if (/^\d{8,15}$/.test(C.whatsapp || '')) ways.push(['https://wa.me/' + C.whatsapp, 'WhatsApp +' + C.whatsapp]);
  document.querySelectorAll('[data-contact]').forEach(function (p) { if (!ways.length) return; p.textContent = 'Contact: '; ways.forEach(function (w, i) { if (i) p.appendChild(document.createTextNode(' · ')); var a = document.createElement('a'); a.href = w[0]; a.textContent = w[1]; p.appendChild(a); }); p.hidden = false; });

  function role() { var r = form.querySelector('input[name=role]:checked'); return r ? r.value : ''; }
  function show() { var r = role(); form.querySelectorAll('.only').forEach(function (d) { d.classList.toggle('on', d.getAttribute('data-for') === r); }); }
  function pick(r) { var i = form.querySelector('input[name=role][value="' + r + '"]'); if (i) { i.checked = true; show(); clearError('role'); } }
  form.addEventListener('change', function (e) { if (e.target.name === 'role') { show(); } clearError(e.target.name); });
  form.addEventListener('input', function (e) { clearError(e.target.name); });
  document.querySelectorAll('[data-role]').forEach(function (a) { a.addEventListener('click', function () { $('done').hidden = true; form.hidden = false; pick(a.getAttribute('data-role')); }); });
  pick((q.get('role') || '').toLowerCase());

  function clearError(n) { var p = $('e-' + n), f = $('f-' + n); if (p) p.textContent = ''; if (f) f.removeAttribute('aria-invalid'); }
  function showErrors(errors) {
    var first = null;
    Object.keys(errors).forEach(function (k) { var p = $('e-' + k), f = $('f-' + k); if (p) p.textContent = errors[k]; if (f) f.setAttribute('aria-invalid', 'true'); var t = f || (k === 'role' ? form.querySelector('input[name=role]') : null); if (t && (!first || (t.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING))) first = t; });
    if (first) { first.focus({ preventScroll: true }); first.scrollIntoView({ block: 'center' }); }
  }
  function data() {
    var d = { role: role(), source: source }, el = form.elements;
    ['name', 'phone', 'email', 'state', 'area', 'message', 'website'].forEach(function (k) { d[k] = el[k].value.trim(); });
    var box = form.querySelector('.only.on'); if (box) box.querySelectorAll('input,select').forEach(function (f) { d[f.name] = f.value.trim(); });
    d.adult = el.adult.checked; d.consent = el.consent.checked; return d;
  }
  function local(d) {
    var e = {};
    if (!d.role) e.role = 'Choose who you are.';
    if (d.name.length < 2) e.name = 'Enter your full name.';
    if (d.phone.replace(/\D/g, '').length < 8) e.phone = 'Enter your phone number, for example 0803 123 4567.';
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) e.email = 'Check the e-mail address, or leave it empty.';
    if (!d.state) e.state = 'Choose your state.';
    var need = { artisan: ['trade', 'experience'], supplier: ['business', 'supplies'], landlord: ['who'], partner: ['organisation', 'kind'] }[d.role] || [];
    need.forEach(function (k) { if (!d[k]) e[k] = 'This is needed.'; });
    if (!d.adult) e.adult = 'You need to be 18 or over to register.';
    if (!d.consent) e.consent = 'Tick the box so that we may contact you.';
    return e;
  }
  function status(t) { var s = $('status'); s.textContent = t; s.hidden = !t; }
  var busy = false;
  form.addEventListener('submit', function (ev) {
    ev.preventDefault(); if (busy) return; status('');
    form.querySelectorAll('.err').forEach(function (p) { p.textContent = ''; }); form.querySelectorAll('[aria-invalid]').forEach(function (f) { f.removeAttribute('aria-invalid'); });
    var d = data(), e = local(d); if (Object.keys(e).length) { status('Please check the highlighted details.'); return showErrors(e); }
    busy = true; $('send').disabled = true; $('send').textContent = 'Sending…';
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 30000);
    fetch(C.api + '/interest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), signal: stop.signal })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (r) {
        if (!r.ok || !r.j.reference) { status(r.j.message || 'That did not go through. Please try again.'); if (r.j.errors) showErrors(r.j.errors); return; }
        $('ref').textContent = r.j.reference; form.hidden = true; $('done').hidden = false; $('done').focus();
        $('share').href = 'https://wa.me/?text=' + encodeURIComponent('Artisans, suppliers, landlords and partners: watch the one-minute overview and register at https://skills.bsoedu.org/join/?s=friend');
        form.reset(); show();
      })
      .catch(function () { status('We could not reach the registration service. Check your internet connection and press Send again. Your details are still in the form.'); })
      .then(function () { clearTimeout(timer); busy = false; $('send').disabled = false; $('send').textContent = 'Send my registration'; });
  });
  $('again').addEventListener('click', function () { $('done').hidden = true; form.hidden = false; form.querySelector('input[name=role]').focus(); });

  // on phones, keep a Register button within reach except while the form is on screen
  if ('IntersectionObserver' in window) { var seen = {}; var io = new IntersectionObserver(function (es) { es.forEach(function (x) { seen[x.target.id || 'hero'] = x.isIntersecting; }); $('sticky').classList.toggle('show', !seen.hero && !seen.register); }); io.observe(document.querySelector('.hero')); io.observe($('register')); }
})();

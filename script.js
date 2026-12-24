// Reveal-on-scroll for elements marked .reveal
const revealEls = document.querySelectorAll('.reveal');
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('in');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.15 });
revealEls.forEach(el => revealObserver.observe(el));

// Toggle a solid background on the header once the page is scrolled
const siteHeader = document.querySelector('header');
function updateHeaderState() {
  if (window.scrollY > 40) {
    siteHeader.classList.add('scrolled');
  } else {
    siteHeader.classList.remove('scrolled');
  }
}
if (siteHeader) {
  updateHeaderState();
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { updateHeaderState(); ticking = false; });
  }, { passive: true });
}

// Mobile menu
const menuToggle = document.querySelector('.menu-toggle');
if (siteHeader && menuToggle) {
  const setMenu = (open) => {
    siteHeader.classList.toggle('menu-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
  };
  menuToggle.addEventListener('click', () => setMenu(!siteHeader.classList.contains('menu-open')));
  document.querySelectorAll('#site-menu a, .nav-cta').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('pointerdown', (e) => { if (!siteHeader.contains(e.target)) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
}

// Side indicator: highlight the section currently in view
const dots = document.querySelectorAll('.dot-nav a');
if (dots.length) {
  const map = new Map();
  dots.forEach(a => { const el = document.getElementById(a.dataset.target); if (el) map.set(el, a); });
  const spy = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        dots.forEach(d => d.classList.remove('active'));
        map.get(en.target).classList.add('active');
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  map.forEach((_, el) => spy.observe(el));
}

// Phone number is assembled here instead of sitting in the page HTML, so simple scrapers don't find it.
(function () {
  const raw = atob('MTgwMTg1NjQ5Mjg=');
  const pretty = '(' + raw.slice(1, 4) + ') ' + raw.slice(4, 7) + '-' + raw.slice(7);
  const msg = "Hey Connelly, I've been looking on the Ponderosa Trail Systems website and I've got a couple questions";

  const showBtn = document.querySelector('[data-reveal-phone]');
  if (showBtn) {
    showBtn.addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = 'tel:+' + raw;
      a.textContent = pretty;
      showBtn.replaceWith(a);
    });
  }

  document.querySelectorAll('[data-text-us]').forEach((textBtn) => {
    textBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const body = textBtn.dataset.smsBody || msg;
      window.location.href = 'sms:+' + raw + '?&body=' + encodeURIComponent(body);
    });
  });
})();

// Rental request forms (the Rentals page and the home page checkout window):
// save the request and hold the dates
document.querySelectorAll('[data-request-form]').forEach((form) => {
  // "Request this" buttons preselect the gear in the form
  if (form.id === 'rental-form') document.querySelectorAll('.rental-pick').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sel = form.elements.gear;
      Array.from(sel.options).forEach((o) => { if (o.text === btn.dataset.gear) sel.value = o.value; });
      sel.dispatchEvent(new Event('change'));
    });
  });

  // Vehicle and crossbars are required for a tent, and hidden when there's no tent.
  const hasTent = () => /tent/i.test(form.elements.gear.value);
  function showVehicle() {
    form.querySelectorAll('[data-tent-only]').forEach((label) => {
      label.hidden = !hasTent();
      label.querySelector('input, select').disabled = !hasTent();
    });
  }
  form.elements.gear.addEventListener('change', showVehicle);
  document.addEventListener('range-sync', showVehicle);
  showVehicle();

  // Flying in: ask for arrival details, and make the phone number required.
  const flying = () => form.elements.trip.value === 'Flying in';
  function showArrival() {
    form.querySelectorAll('[data-fly-only]').forEach((el) => {
      el.hidden = !flying();
      const input = el.querySelector('input');
      if (input) input.disabled = !flying();
    });
    form.elements.phone.required = flying();
    form.querySelector('[data-phone-optional]').hidden = flying();
  }
  form.elements.trip.addEventListener('change', showArrival);
  showArrival();

  const f = form.elements;
  const button = form.querySelector('[type="submit"]');
  const say = (message) => { form.querySelector('.range-msg').textContent = message; };
  const nice = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); };

  // A ready-to-send email with everything filled in
  function emailLink(reference) {
    const lines = [
      reference ? 'Reference: ' + reference : null,
      'Name: ' + f.name.value,
      'Email: ' + f.email.value,
      'Phone: ' + (f.phone.value || 'not provided'),
      'Gear: ' + f.gear.value,
      hasTent() ? 'Vehicle: ' + f.vehicle.value : null,
      hasTent() ? 'Crossbars: ' + f.crossbars.value : null,
      'Trip: ' + f.trip.value,
      flying() ? 'Landing: ' + f.arrival.value : null,
      flying() ? 'Staying: ' + (f.staying.value || 'not provided') : null,
      'Pickup: ' + (f.start.value || 'not set'),
      'Return: ' + (f.end.value || 'not set'),
      '',
      f.notes.value
    ].filter((line) => line !== null);
    return 'mailto:ponderosatrailsystems@gmail.com?subject=' +
      encodeURIComponent('Rental request' + (reference ? ' ' + reference : '') + ': ' + f.gear.value) +
      '&body=' + encodeURIComponent(lines.join('\n'));
  }

  function showHeld(result) {
    const until = new Date(result.hold_expires_at).toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
    const link = emailLink(result.reference);
    const box = document.createElement('div');
    box.className = 'held';
    box.tabIndex = -1;
    const add = (tag, message, cls) => { const el = document.createElement(tag); el.textContent = message; if (cls) el.className = cls; box.appendChild(el); return el; };
    add('h2', 'Your dates are on hold');
    add('p', f.gear.value + ', ' + nice(f.start.value) + ' to ' + nice(f.end.value) + '.');
    add('p', 'Your reference is ' + result.reference + '. We\'re holding this until ' + until + '.');
    add('p', 'One last step: send us the email that just opened so we can confirm. If it didn\'t open, use the button below.');
    const a = add('a', 'Email us to confirm', 'btn btn-primary');
    a.href = link;
    const panel = form.closest('[data-request-box]');
    panel.querySelector('[data-request-body]').hidden = true;
    panel.appendChild(box);
    box.focus({ preventScroll: true });
    if (panel.tagName !== 'DIALOG') panel.scrollIntoView({ block: 'center' });
    document.dispatchEvent(new Event('dates-held'));
    window.location.href = link;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    say('');

    // Gear we don't track in the database yet still goes by email.
    if (f.gear.value === 'Other camp gear') { window.location.href = emailLink(); return; }
    if (!f.start.value || !f.end.value) { say('Please choose your pickup and return dates.'); return; }

    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Holding your dates...';
    let result;
    try {
      const response = await fetch('/api/request-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: f.name.value, email: f.email.value, phone: f.phone.value, gear: f.gear.value,
          vehicle: f.vehicle.value, crossbars: f.crossbars.value,
          trip: f.trip.value, arrival: f.arrival.value, staying: f.staying.value, start: f.start.value, end: f.end.value, notes: f.notes.value, website: f.website.value
        })
      });
      result = await response.json();
    } catch (err) {
      result = { ok: false, reason: 'server' };
    }
    button.disabled = false;
    button.textContent = label;

    if (result.ok) { showHeld(result); return; }
    if (result.reason === 'taken') {
      say('Someone just booked those dates. Please pick new ones.');
      document.dispatchEvent(new Event('stock-changed'));
    } else if (result.reason === 'too_many') {
      say('You already have two requests on hold. Please email or text us to add another.');
    } else if (result.reason === 'vehicle') {
      say('Please add your vehicle and whether it has crossbars.');
    } else if (result.reason === 'trip') {
      say('Please choose fly in or local pickup.');
    } else if (result.reason === 'arrival') {
      say('Please add when you land and a phone number we can reach you at.');
    } else if (result.reason === 'invalid') {
      say('Please check your email address and dates, then try again.');
    } else {
      say('We couldn\'t hold your dates online, so your request is opening as an email instead. Please send it to finish.');
      window.location.href = emailLink();
    }
  });
});

// Home page: "Check availability" opens the checkout window with the choices filled in
(function () {
  const bar = document.querySelector('.booking-bar');
  const box = document.getElementById('checkout');
  if (!bar || !box || !box.showModal) return; // older browsers go to the Rentals page instead

  const PRICES = {
    tent: ['Rooftop tent', 'Price confirmed by email'],
    kit: ['Camp kitchen kit', '$45 first day, $15 each additional day']
  };
  const nice = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); };
  const part = (name) => box.querySelector('[data-sum="' + name + '"]');

  bar.addEventListener('submit', (e) => {
    e.preventDefault();
    const from = bar.elements, to = box.querySelector('form').elements;
    const message = bar.querySelector('.range-msg');
    if (!from.start.value || !from.end.value) {
      bar.querySelector(from.start.value ? '[data-range="end"]' : '[data-range="start"]').click();
      message.textContent = 'Please choose your pickup and return dates.';
      return;
    }
    message.textContent = '';

    // Copy the choices over so nobody types them twice
    ['gear', 'start', 'end'].forEach((name) => { to[name].value = from[name].value; });
    to.gear.dispatchEvent(new Event('change'));
    box.querySelector('.range-msg').textContent = '';

    part('gear').textContent = from.gear.value;
    part('dates').textContent = nice(from.start.value) + ' to ' + nice(from.end.value);
    const lines = [];
    if (/tent/i.test(from.gear.value)) lines.push(PRICES.tent);
    if (/kitchen/i.test(from.gear.value)) lines.push(PRICES.kit);
    part('prices').replaceChildren(...lines.map((words) => {
      const li = document.createElement('li');
      words.forEach((word) => { const span = document.createElement('span'); span.textContent = word; li.appendChild(span); });
      return li;
    }));

    // Start fresh if the last request already went through
    const done = box.querySelector('.held');
    if (done) done.remove();
    box.querySelector('[data-request-body]').hidden = false;
    box.showModal();
    box.scrollTop = 0;
  });

  // Once dates are held, clear them from the bar and refresh the calendar
  document.addEventListener('dates-held', () => {
    bar.elements.start.value = '';
    bar.elements.end.value = '';
    document.dispatchEvent(new Event('range-sync'));
    document.dispatchEvent(new Event('stock-changed'));
  });

  box.querySelectorAll('[data-checkout-close]').forEach((btn) => btn.addEventListener('click', () => box.close()));
})();

// Pause / play buttons for background videos (WCAG 2.2.2)
document.querySelectorAll('.video-toggle').forEach((btn) => {
  const video = btn.parentElement.querySelector('video');
  if (!video) { btn.remove(); return; }
  const set = (paused) => {
    btn.textContent = paused ? 'Play video' : 'Pause video';
    btn.setAttribute('aria-pressed', String(paused));
  };
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { video.pause(); video.removeAttribute('autoplay'); set(true); }
  btn.addEventListener('click', () => {
    if (video.paused) { video.play(); set(false); } else { video.pause(); set(true); }
  });
});

// Prefill the rental request form from the home page booking bar (?gear=&start=&end=)
(function () {
  const form = document.getElementById('rental-form');
  if (!form) return;
  const q = new URLSearchParams(window.location.search);
  if (!q.has('gear') && !q.has('start')) return;
  const f = form.elements;
  if (q.get('gear')) {
    Array.from(f.gear.options).forEach((o) => { if (o.text === q.get('gear')) f.gear.value = o.value; });
  }
  if (q.get('start')) f.start.value = q.get('start');
  if (q.get('end')) f.end.value = q.get('end');
  document.dispatchEvent(new Event('range-sync'));
  const target = document.getElementById('request');
  if (target) setTimeout(() => target.scrollIntoView({ behavior: 'smooth' }), 150);
})();

// ---------------------------------------------------------------
// Date range picker: one calendar for pickup + return.
// After a pickup date is chosen it switches to the return date,
// stays on the same month, and highlights the selected range.
// Booked dates come from /api/availability and are greyed out.
// ---------------------------------------------------------------
(function () {
  const forms = Array.from(document.querySelectorAll('form')).filter((f) => f.querySelector('[data-range="start"]'));
  if (!forms.length) return;

  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const fromISO = (s) => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const short = (d) => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const long = (d) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  // ----- Availability -----
  // Which inventory each choice in the gear menu needs.
  const NEEDS = {
    'Rooftop tent': ['rooftop-tent'],
    'Camp kitchen kit': ['kitchen-kit'],
    'Rooftop tent and kitchen kit': ['rooftop-tent', 'kitchen-kit']
  };
  let stock = null;   // null = not loaded, so nothing is greyed out
  let loadedAt = 0;

  // Is at least one item of every needed type free from first to last (YYYY-MM-DD)?
  // It has to be the SAME item for the whole trip, not a different one each day.
  function isFree(s, first, last) {
    if (!stock) return true;
    const needs = NEEDS[s.form.elements.gear.value] || [];
    return needs.every((type) => (stock[type] || []).some((busy) =>
      busy.every(([out, back]) => last < out || first > back)));
  }

  function loadStock() {
    if (Date.now() - loadedAt < 30000) return;
    loadedAt = Date.now();
    fetch('/api/availability')
      .then((r) => { if (!r.ok) throw new Error('status ' + r.status); return r.json(); })
      .then((data) => {
        stock = data;
        states.forEach(checkDates);
        if (st) { const had = document.activeElement && document.activeElement.dataset.iso; render(); const d = had && pop.querySelector('[data-iso="' + had + '"]'); if (d) d.focus({ preventScroll: true }); }
      })
      .catch((err) => { loadedAt = 0; console.warn('Could not load availability:', err.message); });
  }

  // If the chosen dates don't work for the chosen gear, clear them and say so.
  function checkDates(s) {
    const a = s.startIn.value, b = s.endIn.value || a;
    if (!a || isFree(s, a, b)) return;
    s.startIn.value = ''; s.endIn.value = ''; s.mode = 'start';
    s.sync();
    s.msg.textContent = 'Those dates are already booked for this gear. Please pick new dates.';
  }

  const pop = document.createElement('div');
  pop.className = 'range-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Choose rental dates');
  pop.hidden = true;
  document.body.appendChild(pop);

  let st = null; // active state

  function makeState(form) {
    const s = {
      form,
      startBtn: form.querySelector('[data-range="start"]'),
      endBtn: form.querySelector('[data-range="end"]'),
      startIn: form.querySelector('input[name="start"]'),
      endIn: form.querySelector('input[name="end"]'),
      mode: 'start', view: null, hover: null,
      msg: document.createElement('p')
    };
    s.msg.className = 'range-msg';
    s.msg.setAttribute('role', 'status');
    form.appendChild(s.msg);
    form.elements.gear.addEventListener('change', () => { s.msg.textContent = ''; checkDates(s); });
    s.sync = () => {
      const a = fromISO(s.startIn.value), b = fromISO(s.endIn.value);
      s.startBtn.firstElementChild.textContent = a ? short(a) : 'Select date';
      s.endBtn.firstElementChild.textContent = b ? short(b) : 'Select date';
      s.startBtn.classList.toggle('has-value', !!a);
      s.endBtn.classList.toggle('has-value', !!b);
    };
    s.startBtn.addEventListener('click', () => open(s, 'start'));
    s.endBtn.addEventListener('click', () => open(s, 'end'));
    s.sync();
    return s;
  }
  const states = forms.map(makeState);
  document.addEventListener('range-sync', () => states.forEach((s) => s.sync()));
  document.addEventListener('stock-changed', () => { loadedAt = 0; loadStock(); });
  loadStock();

  function open(s, mode) {
    st = s;
    s.mode = mode;
    s.hover = null;
    loadStock();
    const a = fromISO(s.startIn.value), b = fromISO(s.endIn.value);
    if (mode === 'end' && !a) s.mode = 'start';
    const base = (s.mode === 'end' ? a : a) || b || today;
    s.view = new Date(base.getFullYear(), base.getMonth(), 1);
    pop.hidden = false;
    render();
    place();
    const focusDay = pop.querySelector('.rp-day.is-start, .rp-day.is-end, .rp-day:not([disabled])');
    if (focusDay) focusDay.focus({ preventScroll: true });
  }

  function close(returnFocus) {
    if (!st) return;
    pop.hidden = true;
    if (returnFocus) (st.mode === 'end' ? st.endBtn : st.startBtn).focus();
    st = null;
  }

  function place() {
    if (!st) return;
    const r1 = st.startBtn.getBoundingClientRect(), r2 = st.endBtn.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const w = Math.min(vw - 24, vw >= 640 ? 620 : 360);
    pop.style.width = w + 'px';
    let left = Math.min(r1.left, r2.left) + window.scrollX;
    left = Math.max(12 + window.scrollX, Math.min(left, window.scrollX + vw - w - 12));
    pop.style.left = left + 'px';
    pop.style.top = (Math.max(r1.bottom, r2.bottom) + window.scrollY + 8) + 'px';
  }

  function monthHTML(first) {
    const a = fromISO(st.startIn.value), b = fromISO(st.endIn.value);
    const endish = b || (st.mode === 'end' && a && st.hover && st.hover > a ? st.hover : null);
    const name = first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    let h = '<div class="rp-month"><div class="rp-title">' + name + '</div><div class="rp-grid" role="grid">';
    ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].forEach((d) => { h += '<span class="rp-dow" aria-hidden="true">' + d + '</span>'; });
    for (let i = 0; i < first.getDay(); i++) h += '<span></span>';
    const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    for (let d = 1; d <= days; d++) {
      const date = new Date(first.getFullYear(), first.getMonth(), d);
      const iso = toISO(date);
      const trip = st.mode === 'end' && a && date > a;
      const booked = date >= today && !isFree(st, trip ? st.startIn.value : iso, iso);
      const off = date < today || booked;
      const cls = ['rp-day'];
      if (booked) cls.push('is-booked');
      if (a && date.getTime() === a.getTime()) { cls.push('is-start'); if (!endish) cls.push('solo'); }
      if (endish && date.getTime() === endish.getTime()) cls.push(b ? 'is-end' : 'is-end is-preview');
      if (a && endish && date > a && date < endish) cls.push('in-range');
      if (date.getTime() === today.getTime()) cls.push('is-today');
      const sel = cls.includes('is-start') || (cls.includes('is-end') && b);
      h += '<button type="button" class="' + cls.join(' ') + '" data-iso="' + iso + '"' + (off ? ' disabled' : '') +
        ' aria-label="' + long(date) + (booked ? ', booked' : off ? ', unavailable' : '') + '" aria-pressed="' + (sel ? 'true' : 'false') + '">' + d + '</button>';
    }
    return h + '</div></div>';
  }

  function render() {
    const s = st;
    const two = document.documentElement.clientWidth >= 640;
    const m2 = new Date(s.view.getFullYear(), s.view.getMonth() + 1, 1);
    const atMin = s.view.getFullYear() === today.getFullYear() && s.view.getMonth() === today.getMonth();
    const a = fromISO(s.startIn.value), b = fromISO(s.endIn.value);
    const nights = a && b ? Math.round((b - a) / 86400000) : 0;
    const hint = s.mode === 'start' ? 'Select your pickup date' : 'Select your return date';
    pop.innerHTML =
      '<div class="rp-head">' +
        '<button type="button" class="rp-nav" data-nav="-1" aria-label="Previous month"' + (atMin ? ' disabled' : '') + '>&#8249;</button>' +
        '<p class="rp-hint" aria-live="polite">' + hint + '</p>' +
        '<button type="button" class="rp-nav" data-nav="1" aria-label="Next month">&#8250;</button>' +
      '</div>' +
      '<div class="rp-months">' + monthHTML(s.view) + (two ? monthHTML(m2) : '') + '</div>' +
      '<div class="rp-foot">' +
        '<span class="rp-sum">' + (nights ? nights + (nights === 1 ? ' night' : ' nights') : '') + '</span>' +
        '<button type="button" class="rp-link" data-act="clear">Clear</button>' +
        '<button type="button" class="rp-done" data-act="done">Done</button>' +
      '</div>';
  }

  function pick(iso) {
    const s = st, d = fromISO(iso), a = fromISO(s.startIn.value);
    s.msg.textContent = '';
    if (s.mode === 'start' || !a || d < a) {
      s.startIn.value = iso;
      const b = fromISO(s.endIn.value);
      if (b && (b <= d || !isFree(s, iso, s.endIn.value))) s.endIn.value = '';
      s.mode = 'end';
    } else if (d.getTime() === a.getTime()) {
      return;
    } else {
      s.endIn.value = iso;
      s.sync();
      close(false);
      s.endBtn.focus();
      return;
    }
    s.sync();
    render();
    const next = pop.querySelector('[data-iso="' + iso + '"]');
    if (next) next.focus({ preventScroll: true });
  }

  pop.addEventListener('click', (e) => {
    if (!st) return;
    const day = e.target.closest('.rp-day');
    const nav = e.target.closest('[data-nav]');
    const act = e.target.closest('[data-act]');
    if (day && !day.disabled) pick(day.dataset.iso);
    else if (nav && !nav.disabled) { st.view = new Date(st.view.getFullYear(), st.view.getMonth() + Number(nav.dataset.nav), 1); render(); }
    else if (act && act.dataset.act === 'clear') { st.startIn.value = ''; st.endIn.value = ''; st.mode = 'start'; st.sync(); render(); }
    else if (act && act.dataset.act === 'done') close(true);
  });

  pop.addEventListener('mouseover', (e) => {
    if (!st || st.mode !== 'end' || st.endIn.value) return;
    const day = e.target.closest('.rp-day');
    const h = day && !day.disabled ? fromISO(day.dataset.iso) : null;
    if ((h && st.hover && h.getTime() === st.hover.getTime()) || (!h && !st.hover)) return;
    st.hover = h;
    // update classes without rebuilding focus
    const a = fromISO(st.startIn.value);
    pop.querySelectorAll('.rp-day').forEach((btn) => {
      const d = fromISO(btn.dataset.iso);
      btn.classList.toggle('in-range', !!(a && h && h > a && d > a && d < h));
      const prev = !!(h && h > a && d.getTime() === h.getTime());
      btn.classList.toggle('is-end', prev);
      btn.classList.toggle('is-preview', prev);
      if (btn.classList.contains('is-start')) btn.classList.toggle('solo', !(h && h > a));
    });
  });

  pop.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
    const day = e.target.closest('.rp-day');
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!day || !step) return;
    e.preventDefault();
    const d = fromISO(day.dataset.iso); d.setDate(d.getDate() + step);
    if (d < today) return;
    let target = pop.querySelector('[data-iso="' + toISO(d) + '"]');
    if (!target) { st.view = new Date(st.view.getFullYear(), st.view.getMonth() + (step > 0 ? 1 : -1), 1); render(); target = pop.querySelector('[data-iso="' + toISO(d) + '"]'); }
    // Skip over booked days
    for (let i = 0; target && target.disabled && i < 60; i++) {
      d.setDate(d.getDate() + step);
      if (d < today) return;
      target = pop.querySelector('[data-iso="' + toISO(d) + '"]');
      if (!target) { st.view = new Date(d.getFullYear(), d.getMonth(), 1); render(); target = pop.querySelector('[data-iso="' + toISO(d) + '"]'); }
    }
    if (target && !target.disabled) target.focus();
  });

  document.addEventListener('mousedown', (e) => {
    if (!st || pop.contains(e.target) || e.target.closest('.date-field')) return;
    close(false);
  });
  window.addEventListener('resize', () => { if (st) { render(); place(); } });
})();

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

// Rental request form: builds a ready-to-send email (no server needed)
(function () {
  const form = document.getElementById('rental-form');
  if (!form) return;

  // "Request this" buttons preselect the gear in the form
  document.querySelectorAll('.rental-pick').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sel = form.elements.gear;
      Array.from(sel.options).forEach((o) => { if (o.text.indexOf(btn.dataset.gear) === 0) sel.value = o.value; });
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = form.elements;
    const lines = [
      'Name: ' + f.name.value,
      'Contact: ' + f.contact.value,
      'Gear: ' + f.gear.value,
      'Vehicle / rack: ' + (f.vehicle.value || 'not provided'),
      'Pickup: ' + (f.start.value || 'not set'),
      'Return: ' + (f.end.value || 'not set'),
      '',
      f.notes.value || ''
    ];
    const subject = 'Rental request: ' + f.gear.value;
    window.location.href = 'mailto:ponderosatrailsystems@gmail.com?subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent(lines.join('\n'));
  });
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
  const target = document.getElementById('request');
  if (target) setTimeout(() => target.scrollIntoView({ behavior: 'smooth' }), 150);
})();

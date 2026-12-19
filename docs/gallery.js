'use strict';
(function () {
  const region = document.getElementById('repair-gallery');
  const track = document.getElementById('repair-carousel-track');
  if (!region || !track) return;
  const slides = Array.from(track.querySelectorAll('.repair-slide'));
  const prev = document.getElementById('gallery-prev');
  const next = document.getElementById('gallery-next');
  const toggle = document.getElementById('gallery-play');
  const count = document.getElementById('gallery-count');
  const controls = region.querySelector('[data-gallery-controls]');
  if (!slides.length || !prev || !next || !toggle || !count || !controls) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !reducedMotion.matches;
  let inView = false;
  let hovering = false;
  let touching = false;
  let focused = false;
  let timer = null;
  let scheduledUpdate = false;
  let targetIndex = null;

  function geometry() {
    const step = slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : track.clientWidth;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const safeStep = Math.max(1, step);
    const maxIndex = Math.max(0, Math.round(maxScroll / safeStep));
    const first = Math.min(maxIndex, Math.max(0, Math.round(track.scrollLeft / safeStep)));
    const visible = Math.max(1, Math.min(slides.length, slides.length - maxIndex));
    return { step: safeStep, maxScroll, maxIndex, first, visible };
  }
  function update() {
    const g = geometry();
    count.textContent = g.visible === 1
      ? (g.first + 1) + ' of ' + slides.length
      : (g.first + 1) + '–' + Math.min(slides.length, g.first + g.visible) + ' of ' + slides.length;
    prev.disabled = next.disabled = g.maxIndex === 0;
  }
  function move(direction, manual) {
    const g = geometry();
    if (!g.maxIndex) return;
    // A rapid second click advances from the previous destination.
    const current = targetIndex === null ? g.first : targetIndex;
    const destination = (current + direction + g.maxIndex + 1) % (g.maxIndex + 1);
    targetIndex = destination;
    const wrap = direction > 0 ? destination === 0 : current === 0;
    track.scrollTo({
      left: destination === g.maxIndex ? g.maxScroll : destination * g.step,
      behavior: reducedMotion.matches || wrap ? 'instant' : 'smooth'
    });
    if (manual) restart();
  }
  function syncToggle() {
    toggle.textContent = playing ? 'Pause' : 'Play';
    toggle.setAttribute('aria-label', playing ? 'Pause automatic slideshow' : 'Start automatic slideshow');
  }
  function restart() {
    if (timer !== null) window.clearInterval(timer);
    timer = null;
    if (playing && inView && !hovering && !touching && !focused && !document.hidden && geometry().maxIndex > 0) {
      timer = window.setInterval(() => move(1, false), 5000);
    }
  }
  prev.addEventListener('click', () => move(-1, true));
  next.addEventListener('click', () => move(1, true));
  toggle.addEventListener('click', () => { playing = !playing; syncToggle(); restart(); });
  track.addEventListener('scroll', () => {
    if (scheduledUpdate) return;
    scheduledUpdate = true;
    window.requestAnimationFrame(() => {
      scheduledUpdate = false;
      if (targetIndex === geometry().first) targetIndex = null;
      update();
    });
  }, { passive: true });
  track.addEventListener('pointerdown', () => { touching = true; targetIndex = null; restart(); });
  for (const event of ['pointerup', 'pointercancel']) {
    window.addEventListener(event, () => { if (touching) { touching = false; restart(); } }, { passive: true });
  }
  track.addEventListener('wheel', () => { targetIndex = null; restart(); }, { passive: true });
  track.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      move(e.key === 'ArrowLeft' ? -1 : 1, true);
    }
  });
  region.addEventListener('mouseenter', () => { hovering = true; restart(); });
  region.addEventListener('mouseleave', () => { hovering = false; restart(); });
  region.addEventListener('focusin', () => { focused = true; restart(); });
  region.addEventListener('focusout', e => {
    if (!region.contains(e.relatedTarget)) { focused = false; restart(); }
  });
  document.addEventListener('visibilitychange', restart);
  window.addEventListener('resize', () => { targetIndex = null; update(); restart(); });
  const onMotionChange = e => { if (e.matches) playing = false; syncToggle(); restart(); };
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', onMotionChange);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting;
      restart();
    }, { threshold: 0.15 }).observe(track);
  } else {
    inView = true;
  }
  controls.hidden = false;
  count.hidden = false;
  syncToggle();
  update();
  restart();
}());

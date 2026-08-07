/* ============================================================
   KD'S MOBILE SERVICES - SHARED SITE JAVASCRIPT
   Major behaviors are separated below so future edits are easy.
   ============================================================ */

// ------------------------------------------------------------
// MOBILE NAVIGATION
// Opens/closes the navigation menu on tablets and phones.
// ------------------------------------------------------------
const toggle = document.querySelector('.mobile-toggle');
const menu = document.querySelector('.menu');

if (toggle && menu) {
  const closeMenu = () => {
    menu.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = 'MENU';
  };

  toggle.addEventListener('click', () => {
    const isOpen = menu.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.textContent = isOpen ? 'CLOSE' : 'MENU';
  });

  document.querySelectorAll('.menu a').forEach(a => a.addEventListener('click', closeMenu));

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeMenu();
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 1080) closeMenu();
  });
}

// ------------------------------------------------------------
// SCROLL REVEAL ANIMATIONS
// Adds the .visible class as content enters the viewport.
// ------------------------------------------------------------
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) e.target.classList.add('visible');
  }), { threshold: .12 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
} else {
  document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
}

// ------------------------------------------------------------
// AUTOMATIC COPYRIGHT YEAR
// Keeps footer dates current without manual editing.
// ------------------------------------------------------------
document.querySelectorAll('[data-year]').forEach(el => el.textContent = new Date().getFullYear());

// ------------------------------------------------------------
// LIGHT / DARK MODE
// Remembers the visitor's choice in localStorage. If no choice
// has been made, the early head script follows the device theme.
// ------------------------------------------------------------
const themeToggle = document.querySelector('.theme-toggle');
const themeColorMeta = document.querySelector('meta[name="theme-color"]');

function applyTheme(theme, saveChoice = true) {
  const isLight = theme === 'light';
  document.documentElement.dataset.theme = isLight ? 'light' : 'dark';

  if (themeToggle) {
    themeToggle.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
    themeToggle.setAttribute('title', isLight ? 'Switch to dark mode' : 'Switch to light mode');

    const icon = themeToggle.querySelector('.theme-icon');
    const text = themeToggle.querySelector('.theme-text');
    if (icon) icon.textContent = isLight ? '☾' : '☀';
    if (text) text.textContent = isLight ? 'Dark' : 'Light';
  }

  // Keeps the mobile browser chrome coordinated with the site theme.
  if (themeColorMeta) themeColorMeta.setAttribute('content', isLight ? '#ffffff' : '#050608');
  if (saveChoice) localStorage.setItem('kds-theme', isLight ? 'light' : 'dark');
}

if (themeToggle) {
  applyTheme(document.documentElement.dataset.theme || 'dark', false);
  themeToggle.addEventListener('click', () => {
    const nextTheme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(nextTheme, true);
  });
}

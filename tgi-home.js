const navToggle = document.querySelector('.nav-toggle');
const siteNav = document.querySelector('#site-nav');

function closeNavigation({ restoreFocus = false } = {}) {
  siteNav.classList.remove('is-open');
  navToggle.setAttribute('aria-expanded', 'false');
  navToggle.setAttribute('aria-label', 'Open navigation');
  if (restoreFocus) navToggle.focus();
}

navToggle.addEventListener('click', () => {
  const open = navToggle.getAttribute('aria-expanded') !== 'true';
  siteNav.classList.toggle('is-open', open);
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
});
siteNav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => closeNavigation()));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
    closeNavigation({ restoreFocus: true });
  }
});
document.addEventListener('click', event => {
  if (navToggle.getAttribute('aria-expanded') === 'true' && !event.target.closest('.site-header')) closeNavigation();
});
window.matchMedia('(min-width: 761px)').addEventListener('change', event => {
  if (event.matches) closeNavigation();
});

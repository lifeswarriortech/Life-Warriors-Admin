'use strict';

(function initCorporateUI() {
  const header = document.querySelector('[data-site-header]');
  if (header) {
    const onScroll = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 12);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  const navToggle = document.querySelector('[data-nav-toggle]');
  const mobileNav = document.querySelector('[data-mobile-nav]');
  if (navToggle && mobileNav) {
    navToggle.addEventListener('click', () => {
      const expanded = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!expanded));
      mobileNav.hidden = expanded;
    });
  }

  document.addEventListener('click', (event) => {
    const closeBtn = event.target.closest('[data-dismiss-alert]');
    if (!closeBtn) return;
    const alert = closeBtn.closest('[role="alert"], [role="status"]');
    if (alert) alert.remove();
  });
})();

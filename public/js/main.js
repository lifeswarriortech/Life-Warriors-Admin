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

  // Accessible mobile drawer: toggle, Escape close, outside-click close, focus return.
  const navToggle = document.querySelector('[data-nav-toggle]');
  const mobileNav = document.querySelector('[data-mobile-nav]');
  if (navToggle && mobileNav) {
    const setMenuOpen = (open, restoreFocus) => {
      navToggle.setAttribute('aria-expanded', String(open));
      mobileNav.hidden = !open;
      if (!open && restoreFocus) {
        navToggle.focus();
      }
    };

    navToggle.addEventListener('click', () => {
      const expanded = navToggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!expanded, false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !mobileNav.hidden) {
        setMenuOpen(false, true);
      }
    });

    document.addEventListener('click', (event) => {
      if (mobileNav.hidden) return;
      if (mobileNav.contains(event.target) || navToggle.contains(event.target)) return;
      setMenuOpen(false, false);
    });

    mobileNav.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        setMenuOpen(false, false);
      }
    });
  }

  // Mark active nav links with aria-current="page" for assistive technologies.
  document.querySelectorAll('.site-nav__link.is-active, .mobile-nav__link.is-active, .ir-subnav__link.is-active').forEach((link) => {
    if (!link.hasAttribute('aria-current')) {
      link.setAttribute('aria-current', 'page');
    }
  });

  // Dismissable flash alerts
  document.addEventListener('click', (event) => {
    const closeBtn = event.target.closest('[data-dismiss-alert]');
    if (!closeBtn) return;
    const alert = closeBtn.closest('[role="alert"], [role="status"]');
    if (alert) alert.remove();
  });

  // Focus first invalid field on server-rendered validation errors
  const firstInvalid = document.querySelector('[aria-invalid="true"]');
  if (firstInvalid && typeof firstInvalid.focus === 'function' && window.location.hash === '') {
    firstInvalid.focus({ preventScroll: true });
  }

  // Subtle progressive scroll reveal (respects prefers-reduced-motion)
  const revealEls = document.querySelectorAll('[data-reveal]');
  if (revealEls.length > 0) {
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-visible'));
    } else {
      revealEls.forEach((el) => el.classList.add('reveal'));
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              io.unobserve(entry.target);
            }
          });
        },
        { rootMargin: '0px 0px -40px 0px', threshold: 0.08 }
      );
      revealEls.forEach((el) => io.observe(el));
    }
  }
})();

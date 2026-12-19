'use strict';

(function initAdminLogin() {
  // Password visibility toggle
  const toggleBtn = document.querySelector('[data-toggle-password]');
  const pwInput = document.querySelector('#login-password');
  if (toggleBtn && pwInput) {
    toggleBtn.addEventListener('click', () => {
      const showing = pwInput.type === 'text';
      pwInput.type = showing ? 'password' : 'text';
      toggleBtn.textContent = showing ? 'Show' : 'Hide';
      toggleBtn.setAttribute('aria-pressed', String(!showing));
    });
  }

  // Live lockout countdown timer
  const timerBox = document.querySelector('[data-lock-until]');
  const submitBtn = document.querySelector('[data-login-submit]');
  if (timerBox) {
    const targetMs = Number.parseInt(timerBox.getAttribute('data-lock-until'), 10);
    const displayEl = timerBox.querySelector('[data-lock-countdown]');
    const messageEl = timerBox.querySelector('[data-lock-message]');

    const pad = (n) => String(n).padStart(2, '0');

    const tick = () => {
      const remainingMs = targetMs - Date.now();
      if (remainingMs <= 0) {
        if (displayEl) displayEl.textContent = '00:00';
        if (messageEl) messageEl.textContent = 'Lock expired — you may try signing in again.';
        timerBox.classList.remove('login-alert--error');
        timerBox.classList.add('login-alert--ready');
        if (submitBtn) submitBtn.disabled = false;
        return false;
      }
      const totalSec = Math.ceil(remainingMs / 1000);
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      if (displayEl) displayEl.textContent = `${pad(mins)}:${pad(secs)}`;
      if (submitBtn) submitBtn.disabled = true;
      return true;
    };

    if (tick()) {
      const id = window.setInterval(() => {
        if (!tick()) window.clearInterval(id);
      }, 1000);
    }
  }
})();

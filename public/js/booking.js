'use strict';

(function initBookingFlow() {
  // Live slot refresh on Step 3 when date or timezone changes
  const slotForm = document.querySelector('[data-slot-form]');
  if (slotForm) {
    const dateInput = slotForm.querySelector('#meeting-date');
    const tzSelect = slotForm.querySelector('#meeting-tz');
    const memberInput = slotForm.querySelector('[data-member-selection]');
    const slotContainer = slotForm.querySelector('[data-slot-grid]');
    const statusEl = slotForm.querySelector('[data-slot-status]');

    async function loadSlots() {
      if (!dateInput || !tzSelect || !slotContainer) return;
      const member = memberInput ? memberInput.value : 'any';
      const url = `/book-a-meeting/api/slots?member=${encodeURIComponent(member)}&date=${encodeURIComponent(dateInput.value)}&tz=${encodeURIComponent(tzSelect.value)}`;

      if (statusEl) statusEl.textContent = 'Checking real-time availability...';
      slotContainer.innerHTML = '';

      try {
        const res = await fetch(url, { headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error('Unable to fetch slots');
        const data = await res.json();

        if (!data.slots || data.slots.length === 0) {
          if (statusEl) statusEl.textContent = 'No open slots on this date. Please choose another weekday.';
          return;
        }

        if (statusEl) {
          statusEl.textContent = `${data.slots.length} slot(s) available (includes 15-minute buffer between meetings).`;
        }

        data.slots.forEach((slot) => {
          const label = document.createElement('label');
          label.className = 'slot-option tabular-nums';

          const radio = document.createElement('input');
          radio.type = 'radio';
          radio.name = 'startUtcIso';
          radio.value = slot.startUtc;
          radio.required = true;

          const mainText = document.createElement('strong');
          mainText.textContent = slot.label;

          const subText = document.createElement('span');
          subText.className = 'slot-option__sub';
          subText.textContent = tzSelect.value === 'Asia/Kolkata'
            ? `${slot.durationMinutes} min`
            : `${slot.istLabel}`;

          label.appendChild(radio);
          label.appendChild(mainText);
          label.appendChild(subText);
          slotContainer.appendChild(label);
        });
      } catch {
        if (statusEl) statusEl.textContent = 'Could not load slots. Please refresh and try again.';
      }
    }

    if (dateInput) dateInput.addEventListener('change', loadSlots);
    if (tzSelect) tzSelect.addEventListener('change', loadSlots);
  }

  // Character counter for optional message field (max 500 chars)
  const msgInput = document.querySelector('#visitor-message');
  const counterEl = document.querySelector('[data-char-count]');
  if (msgInput && counterEl) {
    const update = () => {
      const max = Number.parseInt(msgInput.getAttribute('maxlength') || '500', 10);
      counterEl.textContent = `${msgInput.value.length} / ${max}`;
    };
    msgInput.addEventListener('input', update);
    update();
  }

  // Prevent accidental double form submission on confirmation
  const confirmForm = document.querySelector('[data-confirm-form]');
  if (confirmForm) {
    confirmForm.addEventListener('submit', () => {
      const btn = confirmForm.querySelector('button[type="submit"]');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Confirming Booking...';
      }
    });
  }
})();

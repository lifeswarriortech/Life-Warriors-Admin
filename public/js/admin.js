'use strict';

(function initAdminUI() {
  document.addEventListener('submit', (event) => {
    const form = event.target;
    const msg = form.getAttribute('data-confirm');
    if (msg && !window.confirm(msg)) {
      event.preventDefault();
    }
  });

  const ruleTypeSelect = document.querySelector('#rule-type-select');
  if (ruleTypeSelect) {
    const weeklyGroup = document.querySelector('[data-weekly-group]');
    const dateGroup = document.querySelector('[data-date-group]');
    const sync = () => {
      const isOverride = ruleTypeSelect.value === 'date_override';
      if (weeklyGroup) weeklyGroup.hidden = isOverride;
      if (dateGroup) dateGroup.hidden = !isOverride;
    };
    ruleTypeSelect.addEventListener('change', sync);
    sync();
  }
})();

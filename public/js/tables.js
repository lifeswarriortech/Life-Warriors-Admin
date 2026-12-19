'use strict';

/**
 * Progressive enhancement for sortable financial & regulatory tables.
 * Preserves server-rendered HTML ordering when JavaScript is unavailable.
 */
(function initSortableTables() {
  const tables = document.querySelectorAll('table[data-sortable-table]');
  tables.forEach((table) => {
    const tbody = table.querySelector('tbody');
    if (!tbody) return;

    const buttons = table.querySelectorAll('button[data-sort-col]');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const colIndex = Number.parseInt(btn.getAttribute('data-sort-col'), 10);
        const type = btn.getAttribute('data-sort-type') || 'text';
        const currentDir = btn.getAttribute('aria-sort') || 'none';
        const nextDir = currentDir === 'ascending' ? 'descending' : 'ascending';

        buttons.forEach((b) => b.removeAttribute('aria-sort'));
        btn.setAttribute('aria-sort', nextDir);

        const rows = Array.from(tbody.querySelectorAll('tr'));
        rows.sort((a, b) => {
          const cellA = a.children[colIndex];
          const cellB = b.children[colIndex];
          const rawA = (cellA?.getAttribute('data-sort-value') ?? cellA?.textContent ?? '').trim();
          const rawB = (cellB?.getAttribute('data-sort-value') ?? cellB?.textContent ?? '').trim();

          let cmp = 0;
          if (type === 'number') {
            const numA = Number.parseFloat(rawA.replace(/[^\d.-]/g, '')) || 0;
            const numB = Number.parseFloat(rawB.replace(/[^\d.-]/g, '')) || 0;
            cmp = numA - numB;
          } else if (type === 'date') {
            cmp = (Date.parse(rawA) || 0) - (Date.parse(rawB) || 0);
          } else {
            cmp = rawA.localeCompare(rawB, 'en-IN', { sensitivity: 'base' });
          }
          return nextDir === 'ascending' ? cmp : -cmp;
        });

        rows.forEach((row) => tbody.appendChild(row));
      });
    });
  });
})();

// The survey log: the written record of what was found, stamped by charter
// day. It is kept as plain entries (the end screen reads them back) and
// mirrored into the page's log panel as they arrive.

export function createLogbook(panelEl) {
  const entries = [];
  return {
    entries,
    add(day, text) {
      entries.push({ day, text });
      if (panelEl) {
        const item = document.createElement('div');
        item.className = 'log-entry';
        const stamp = document.createElement('span');
        stamp.className = 'log-day';
        stamp.textContent = `Day ${day}`;
        item.appendChild(stamp);
        item.appendChild(document.createTextNode(text));
        panelEl.prepend(item);
      }
    },
    clear() {
      entries.length = 0;
      if (panelEl) panelEl.textContent = '';
    },
  };
}

// Fullscreen mode. Button in the top-left corner, or F on a keyboard.
// Loaded after the game, so it can read the game's State, just, canvas and runControls.
(() => {
  const root = document.documentElement;
  const btn = document.getElementById('fs-button'), tip = document.getElementById('fs-tip');
  const enter = root.requestFullscreen || root.webkitRequestFullscreen;
  const leave = document.exitFullscreen || document.webkitExitFullscreen;
  const active = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  // Opened from the home screen it already fills the display, so no button there.
  const installed = !active() && (navigator.standalone === true ||
    matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches);
  let byToggle = false, idleTimer = 0, tipTimer = 0;

  function say(text) {
    tip.textContent = text; tip.hidden = false;
    clearTimeout(tipTimer); tipTimer = setTimeout(() => { tip.hidden = true; }, 6000);
  }
  async function toggle() {
    if (installed) return;
    if (active()) { byToggle = true; try { await leave.call(document); } catch { byToggle = false; } return; }
    if (!enter) { say('This browser has no fullscreen. On iPhone: Share → Add to Home Screen, then open the game from its icon.'); return; }
    try {
      await enter.call(root, { navigationUI: 'hide' });
      // Android turns the game sideways by itself; Chrome and Edge let Esc keep pausing the game.
      screen.orientation?.lock?.('landscape').catch(() => {});
      navigator.keyboard?.lock?.(['Escape']).catch(() => {});
    } catch { say('The browser did not allow fullscreen.'); }
  }
  function changed() {
    const on = active();
    root.classList.toggle('fullscreen', on);
    btn.setAttribute('aria-label', on ? 'Leave fullscreen' : 'Fullscreen');
    btn.title = (on ? 'Leave fullscreen' : 'Fullscreen') + ' (F)';
    if (!on) {
      navigator.keyboard?.unlock?.();
      try { screen.orientation?.unlock?.(); } catch {}
      // Esc or the back gesture closed it mid-fight: pause instead of playing on.
      if (!byToggle && State.mode === 'PLAY') just.escape = true;
    }
    byToggle = false;
    scaleCacheKey = ''; applyScale(); wake(); place();
  }
  // The mouse pointer and the button fade while you play with the keyboard.
  function wake() {
    root.classList.remove('fs-idle'); clearTimeout(idleTimer);
    if (active()) idleTimer = setTimeout(() => root.classList.add('fs-idle'), 2500);
  }
  // Never cover the score bar or the menus: without a free margin, show it on the title only.
  function place() {
    if (installed) { btn.hidden = true; return; }
    btn.hidden = false;
    const b = btn.getBoundingClientRect(), g = canvas.getBoundingClientRect();
    const covers = b.right > g.left && b.left < g.right && b.bottom > g.top && b.top < g.bottom;
    const turn = matchMedia('(pointer: coarse) and (orientation: portrait)').matches;
    btn.hidden = covers && State.mode !== 'TITLE' && !turn;
  }

  btn.addEventListener('click', () => { toggle(); canvas.focus({ preventScroll: true }); });
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('dialog')) return;
    const key = (e.key || '').toLowerCase();
    if (key === 'f' && !e.repeat) toggle();
    // On the title Esc would leave the page, so in fullscreen it only closes fullscreen.
    else if (key === 'escape' && active() && State.mode === 'TITLE') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) toggle(); }
  }, true);
  document.addEventListener('fullscreenchange', changed);
  document.addEventListener('webkitfullscreenchange', changed);
  window.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') wake(); }, { passive: true });
  window.addEventListener('resize', place, { passive: true });
  setInterval(place, 300);
  place();
})();

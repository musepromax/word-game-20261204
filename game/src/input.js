// Wordlink — input: mouse taps on tiles and buttons, keyboard shortcuts.
// All coordinates are in the 960x640 canvas space; the canvas element may
// be scaled by CSS, so client coordinates are mapped back first.
window.WL = window.WL || {};
window.WL.input = (function () {
  const C = window.WL.config;
  const W = window.WL.world;

  // Right-panel buttons, in canvas coordinates. render.js paints these
  // same rectangles, so what you see is what you can click.
  const BUTTONS = {
    submit: { x: 560, y: 336, w: 176, h: 52, label: 'SUBMIT  ⏎' },
    clear: { x: 748, y: 336, w: 176, h: 52, label: 'CLEAR  ⌫' },
    shuffle: { x: 560, y: 400, w: 176, h: 52, label: 'SHUFFLE  S  −10' },
    hint: { x: 748, y: 400, w: 176, h: 52, label: 'HINT  H  −5' },
    pause: { x: 560, y: 464, w: 176, h: 44, label: 'PAUSE  P' },
    howto: { x: 748, y: 464, w: 176, h: 44, label: 'HOW TO PLAY  ?' },
  };

  function inside(rect, x, y) {
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  function tileAtPoint(x, y) {
    for (let r = 0; r < C.GRID; r++) {
      for (let c = 0; c < C.GRID; c++) {
        const tx = C.GRID_X + c * (C.TILE + C.TILE_GAP);
        const ty = C.GRID_Y + r * (C.TILE + C.TILE_GAP);
        if (x >= tx && x <= tx + C.TILE && y >= ty && y <= ty + C.TILE) {
          return r * C.GRID + c;
        }
      }
    }
    return -1;
  }

  // ui: { showHowto } — owned by main.js, shared here so clicks can open
  // and close the how-to overlay.
  function handleClick(st, ui, x, y) {
    if (ui.showHowto) {
      ui.showHowto = false;
      return;
    }
    if (st.screen === 'title') {
      W.newGame(st, st.seed);
      return;
    }
    if (st.screen === 'roundEnd') {
      W.startRound(st, st.round + 1);
      return;
    }
    if (st.screen === 'gameover' || st.screen === 'win') {
      W.newGame(st, (st.seed || 1) + 1);
      return;
    }
    if (st.screen !== 'playing') return;
    // Buttons first.
    for (const key of Object.keys(BUTTONS)) {
      if (inside(BUTTONS[key], x, y)) {
        if (key === 'submit') W.submitWord(st);
        else if (key === 'clear') W.clearSelection(st);
        else if (key === 'shuffle') W.shuffleGrid(st);
        else if (key === 'hint') W.useHint(st);
        else if (key === 'pause') st.paused = !st.paused;
        else if (key === 'howto') { ui.showHowto = true; }
        return;
      }
    }
    const tile = tileAtPoint(x, y);
    if (tile >= 0) W.tapTile(st, tile);
  }

  function handleKey(st, ui, key) {
    const k = key.toLowerCase();
    if (ui.showHowto) {
      if (k === 'escape' || k === '?' || k === 'enter' || k === ' ') ui.showHowto = false;
      return;
    }
    if (st.screen === 'title') {
      if (k === 'enter' || k === ' ') W.newGame(st, st.seed);
      return;
    }
    if (st.screen === 'roundEnd') {
      if (k === 'enter' || k === ' ') W.startRound(st, st.round + 1);
      return;
    }
    if (st.screen === 'gameover' || st.screen === 'win') {
      if (k === 'r' || k === 'enter' || k === ' ') W.newGame(st, (st.seed || 1) + 1);
      return;
    }
    if (st.screen !== 'playing') return;
    if (k === 'enter') W.submitWord(st);
    else if (k === 'escape' || k === 'backspace') W.clearSelection(st);
    else if (k === 's') W.shuffleGrid(st);
    else if (k === 'h') W.useHint(st);
    else if (k === 'p' || k === ' ') st.paused = !st.paused;
    else if (k === '?') ui.showHowto = true;
  }

  function attach(canvas, st, ui) {
    function toCanvas(ev) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (ev.clientX - rect.left) * (C.VIEW_W / rect.width),
        y: (ev.clientY - rect.top) * (C.VIEW_H / rect.height),
      };
    }
    canvas.addEventListener('click', function (ev) {
      const p = toCanvas(ev);
      handleClick(st, ui, p.x, p.y);
    });
    window.addEventListener('keydown', function (ev) {
      if (ev.key === ' ' || ev.key === 'ArrowUp' || ev.key === 'ArrowDown') ev.preventDefault();
      handleKey(st, ui, ev.key);
    });
  }

  return { BUTTONS: BUTTONS, attach: attach, handleClick: handleClick, handleKey: handleKey };
})();

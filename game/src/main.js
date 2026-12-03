// Wordlink — entry point. Wires the canvas, the state, the input and the
// frame loop together; reads ?seed=, ?shot= and ?demo= from the URL.
window.WL = window.WL || {};
window.WL.main = (function () {
  const C = window.WL.config;
  const W = window.WL.world;

  function params() {
    const out = {};
    const qs = window.location.search.slice(1).split('&');
    qs.forEach(function (pair) {
      const kv = pair.split('=');
      if (kv[0]) out[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
    });
    return out;
  }

  function start() {
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    const q = params();
    const seed = parseInt(q.seed || '1', 10) || 1;
    const st = W.newState(seed);
    const ui = { showHowto: false, frozen: false, demo: q.demo === '1', demoAt: 0 };

    // A staged screenshot scene freezes the clock the moment it is set up,
    // so the frame never changes under the screenshot tool.
    if (q.shot && window.WL.shots.applyShot(st, q.shot, seed)) {
      ui.frozen = true;
    }
    if (ui.demo && st.screen === 'title') {
      W.newGame(st, seed);
    }
    window.WL.input.attach(canvas, st, ui);

    // Debug hook for tests: the state and the world functions.
    window.__wordlink = { state: st, ui: ui, world: W };

    let last = performance.now();
    function frame(now) {
      const dt = Math.min(100, now - last);
      last = now;
      if (!ui.frozen && !ui.showHowto) {
        W.update(st, dt);
        if (ui.demo) runDemo(st, ui, now);
      }
      window.WL.render.draw(ctx, st, ui);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // Demo autopilot: about once a second, play the best word the hint
  // finder sees; shuffle when the board is dead. It plays the real game,
  // through the same taps a player makes.
  function runDemo(st, ui, now) {
    if (st.screen !== 'playing' || st.paused) return;
    if (now - ui.demoAt < 900) return;
    ui.demoAt = now;
    if (st.selection.length > 0) {
      W.submitWord(st);
      return;
    }
    const path = W.findHint(st);
    if (!path) {
      W.shuffleGrid(st);
      return;
    }
    path.forEach(function (idx) { W.tapTile(st, idx); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();

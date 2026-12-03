// Wordlink — staged scenes for screenshots. Each shot plays the real game
// forward from a seeded board (no faked pixels): the same code the player
// runs, driven by the hint finder, so every frame is what a real game
// looks like. ?shot=start|play|fever|win&seed=1
window.WL = window.WL || {};
window.WL.shots = (function () {
  const W = window.WL.world;

  // Play up to `n` real words with the hint finder, then stop.
  function playWords(st, n) {
    let played = 0;
    for (let i = 0; i < 40 && played < n; i++) {
      const path = W.findHint(st);
      if (!path) break;
      path.forEach(function (idx) { W.tapTile(st, idx); });
      if (W.submitWord(st)) played++;
      else break;
    }
    return played;
  }

  // Leave a word half-spelled on the board, so the shot shows a selection
  // in progress and the link path drawn through the tiles.
  function halfSpell(st) {
    const path = W.findHint(st);
    if (!path) return;
    const take = Math.min(2, path.length - 1);
    for (let i = 0; i < take; i++) W.tapTile(st, path[i]);
  }

  function applyShot(st, name, seed) {
    if (name === 'start') {
      // Title screen with the how-to-play panel: the cover.
      st.screen = 'title';
      return true;
    }
    if (name === 'play') {
      W.newGame(st, seed);
      playWords(st, 3);
      halfSpell(st);
      st.timeLeftMs = 42000;
      return true;
    }
    if (name === 'fever') {
      W.newGame(st, seed);
      playWords(st, 6); // chain 5+ triggers LINK FEVER
      halfSpell(st);
      st.timeLeftMs = 31000;
      return true;
    }
    if (name === 'win') {
      // Play all three rounds for real, clearing each target in turn, so
      // every number on the win screen is a genuine game result.
      W.newGame(st, seed);
      const targets = [120, 200, 300];
      for (let r = 1; r <= 3; r++) {
        let guard = 0;
        while (st.roundScore < targets[r - 1] && guard++ < 80) {
          const played = playWords(st, 4);
          if (played === 0) W.shuffleGrid(st); // no chain word on the board: reshuffle
        }
        st.timeLeftMs = 1;
        W.update(st, 10); // round ends -> 'roundEnd' (or 'win' after round 3)
        if (r < 3) W.startRound(st, r + 1);
      }
      return true;
    }
    if (name === 'end') {
      W.newGame(st, seed);
      playWords(st, 3); // a few honest words, still below the round 1 target
      st.timeLeftMs = 1;
      W.update(st, 10); // runs the clock out -> game over screen
      return true;
    }
    return false;
  }

  return { applyShot: applyShot, playWords: playWords };
})();

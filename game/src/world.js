// Wordlink — the game itself: the board, the chain rule, scoring, rounds,
// gravity refill and the hint finder. No drawing here; render.js reads
// this state and paints it.
window.WL = window.WL || {};
window.WL.world = (function () {
  const C = window.WL.config;
  const R = window.WL.random;
  const WORD_SET = window.WL.WORD_SET;
  const PREFIXES = window.WL.PREFIXES;

  // Letter bag as a flat array of 100 tiles, drawn by frequency.
  const BAG = [];
  Object.keys(C.LETTER_BAG).forEach(function (letter) {
    for (let i = 0; i < C.LETTER_BAG[letter]; i++) BAG.push(letter);
  });

  function newState(seed) {
    return {
      seed: seed,
      rng: R.fromSeed(seed),
      screen: 'title', // title | playing | roundEnd | gameover | win
      paused: false,
      grid: [], // 36 tiles: { letter, r, c, born }
      selection: [], // tile indices in the order tapped
      requiredLetter: null, // next word must start with this (null = any)
      round: 1,
      roundScore: 0,
      totalScore: 0,
      timeLeftMs: C.ROUND_SECONDS * 1000,
      chain: 0,
      bestChain: 0,
      wordsPlayed: 0,
      longestWord: '',
      feverUntilMs: 0, // game clock ms while fever lasts
      clockMs: 0,
      hint: null, // { path: [indices], untilMs }
      message: '',
      messageUntilMs: 0,
      popups: [], // { x, y, text, color, ttlMs }
      lastWord: '',
      lastPoints: 0,
      roundResult: null, // 'cleared' | 'failed'
    };
  }

  function drawLetter(st) {
    return st.rng.pick(BAG);
  }

  function fillGrid(st) {
    st.grid = [];
    for (let r = 0; r < C.GRID; r++) {
      for (let c = 0; c < C.GRID; c++) {
        st.grid.push({ letter: drawLetter(st), r: r, c: c, born: st.clockMs });
      }
    }
    ensureRequiredLetter(st);
  }

  // The grid must always hold at least one tile of the required letter,
  // or the player can get stuck with no legal move.
  function ensureRequiredLetter(st) {
    if (!st.requiredLetter) return;
    const has = st.grid.some(function (t) { return t.letter === st.requiredLetter; });
    if (!has) {
      const i = st.rng.int(0, st.grid.length - 1);
      st.grid[i].letter = st.requiredLetter;
    }
  }

  function startRound(st, round) {
    st.round = round;
    st.roundScore = 0;
    st.timeLeftMs = C.ROUND_SECONDS * 1000;
    st.chain = 0;
    st.feverUntilMs = 0;
    st.selection = [];
    st.hint = null;
    st.requiredLetter = null;
    st.screen = 'playing';
    fillGrid(st);
  }

  function newGame(st, seed) {
    const fresh = newState(seed == null ? (Date.now() % 100000) : seed);
    Object.keys(fresh).forEach(function (k) { st[k] = fresh[k]; });
    startRound(st, 1);
  }

  function tileAt(st, r, c) {
    if (r < 0 || c < 0 || r >= C.GRID || c >= C.GRID) return null;
    return st.grid[r * C.GRID + c];
  }

  function tileIndex(r, c) { return r * C.GRID + c; }

  function isAdjacent(a, b) {
    return Math.abs(a.r - b.r) <= 1 && Math.abs(a.c - b.c) <= 1 &&
      !(a.r === b.r && a.c === b.c);
  }

  function selectedWord(st) {
    return st.selection.map(function (i) { return st.grid[i].letter; }).join('');
  }

  function tapTile(st, index) {
    if (st.screen !== 'playing' || st.paused) return;
    const tile = st.grid[index];
    if (!tile) return;
    const pos = st.selection.indexOf(index);
    if (pos !== -1) {
      // Tapping the last selected tile unselects it; tapping an earlier
      // one trims the path back to it.
      st.selection = st.selection.slice(0, pos);
      return;
    }
    if (st.selection.length === 0) {
      st.selection.push(index);
      return;
    }
    const last = st.grid[st.selection[st.selection.length - 1]];
    if (isAdjacent(last, tile)) st.selection.push(index);
  }

  function clearSelection(st) { st.selection = []; }

  function say(st, text, ms) {
    st.message = text;
    st.messageUntilMs = st.clockMs + (ms || 1600);
  }

  function addPopup(st, x, y, text, color) {
    st.popups.push({ x: x, y: y, text: text, color: color, ttlMs: 1200 });
  }

  function letterPoints(letter) { return C.LETTER_POINTS[letter] || 1; }

  function scoreWord(st, word) {
    let base = 0;
    for (let i = 0; i < word.length; i++) base += letterPoints(word[i]);
    base += (word.length - C.MIN_WORD) * 2; // longer words pay extra
    const chainMult = 1 + C.CHAIN_BONUS_PER_LINK * Math.max(0, st.chain);
    let points = Math.round(base * chainMult);
    if (st.clockMs < st.feverUntilMs) points *= C.FEVER_MULTIPLIER;
    return points;
  }

  function feverActive(st) { return st.clockMs < st.feverUntilMs; }

  function submitWord(st) {
    if (st.screen !== 'playing' || st.paused) return false;
    const word = selectedWord(st);
    if (word.length < C.MIN_WORD) {
      say(st, 'Too short — words need at least ' + C.MIN_WORD + ' letters');
      clearSelection(st);
      return false;
    }
    if (st.requiredLetter && word[0] !== st.requiredLetter) {
      say(st, 'The chain needs a word starting with ' + st.requiredLetter);
      clearSelection(st);
      return false;
    }
    if (!WORD_SET.has(word)) {
      say(st, '"' + word + '" is not in the dictionary');
      clearSelection(st);
      return false;
    }
    // Valid word: score it, mine the tiles, let letters fall.
    const points = scoreWord(st, word);
    const used = st.selection.slice();
    st.lastWord = word;
    st.lastPoints = points;
    st.roundScore += points;
    st.totalScore += points;
    st.wordsPlayed++;
    if (word.length > st.longestWord.length) st.longestWord = word;
    st.chain++;
    if (st.chain > st.bestChain) st.bestChain = st.chain;
    if (st.chain >= C.FEVER_CHAIN && !feverActive(st)) {
      st.feverUntilMs = st.clockMs + C.FEVER_SECONDS * 1000;
      say(st, 'LINK FEVER! Double points for ' + C.FEVER_SECONDS + 's', 2200);
    }
    st.requiredLetter = word[word.length - 1];
    // Score popup above the first tile of the word.
    const first = st.grid[used[0]];
    const px = C.GRID_X + first.c * (C.TILE + C.TILE_GAP) + C.TILE / 2;
    const py = C.GRID_Y + first.r * (C.TILE + C.TILE_GAP);
    addPopup(st, px, py, '+' + points + (st.chain > 1 ? '  CHAIN x' + st.chain : ''), feverActive(st) ? '#d97706' : '#0f766e');
    clearSelection(st);
    collapseAndRefill(st, used);
    ensureRequiredLetter(st);
    return true;
  }

  // Remove the used tiles, drop the tiles above down, and deal fresh
  // letters in at the top of each column.
  function collapseAndRefill(st, used) {
    const usedSet = {};
    used.forEach(function (i) { usedSet[i] = true; });
    for (let c = 0; c < C.GRID; c++) {
      const kept = [];
      for (let r = C.GRID - 1; r >= 0; r--) {
        const i = tileIndex(r, c);
        if (!usedSet[i]) kept.push(st.grid[i].letter);
      }
      for (let r = C.GRID - 1; r >= 0; r--) {
        const i = tileIndex(r, c);
        const fromBelow = C.GRID - 1 - r;
        st.grid[i].letter = fromBelow < kept.length ? kept[fromBelow] : drawLetter(st);
        st.grid[i].born = st.clockMs;
      }
    }
  }

  function shuffleGrid(st) {
    if (st.screen !== 'playing' || st.paused) return false;
    if (st.totalScore < C.SHUFFLE_COST && st.roundScore < C.SHUFFLE_COST) {
      say(st, 'Not enough points to shuffle (costs ' + C.SHUFFLE_COST + ')');
      return false;
    }
    st.roundScore = Math.max(0, st.roundScore - C.SHUFFLE_COST);
    st.totalScore = Math.max(0, st.totalScore - C.SHUFFLE_COST);
    clearSelection(st);
    fillGrid(st);
    say(st, 'Shuffled! -' + C.SHUFFLE_COST + ' points');
    return true;
  }

  // Depth-first search for a playable word on the board, respecting the
  // required starting letter. Pruned by the prefix set, so it stays fast.
  function findHint(st) {
    const startLetters = st.requiredLetter ? [st.requiredLetter] : null;
    let best = null;
    const visited = new Array(C.GRID * C.GRID).fill(false);
    function dfs(r, c, word, path) {
      if (best && best.length >= 6) return;
      if (word.length >= C.MIN_WORD && WORD_SET.has(word)) {
        if (!best || word.length > best.length) best = path.slice();
        if (word.length >= 6) return;
      }
      if (word.length >= C.MAX_WORD) return;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nc < 0 || nr >= C.GRID || nc >= C.GRID) continue;
          const ni = tileIndex(nr, nc);
          if (visited[ni]) continue;
          const next = word + st.grid[ni].letter;
          if (!PREFIXES.has(next)) continue;
          visited[ni] = true;
          path.push(ni);
          dfs(nr, nc, next, path);
          path.pop();
          visited[ni] = false;
        }
      }
    }
    for (let r = 0; r < C.GRID; r++) {
      for (let c = 0; c < C.GRID; c++) {
        const first = st.grid[tileIndex(r, c)].letter;
        if (startLetters && first !== st.requiredLetter) continue;
        if (!PREFIXES.has(first)) continue;
        visited[tileIndex(r, c)] = true;
        dfs(r, c, first, [tileIndex(r, c)]);
        visited[tileIndex(r, c)] = false;
        if (best && best.length >= 6) break;
      }
      if (best && best.length >= 6) break;
    }
    return best;
  }

  function useHint(st) {
    if (st.screen !== 'playing' || st.paused) return false;
    if (st.totalScore < C.HINT_COST && st.roundScore < C.HINT_COST) {
      say(st, 'Not enough points for a hint (costs ' + C.HINT_COST + ')');
      return false;
    }
    const path = findHint(st);
    if (!path) {
      say(st, 'No word found — try shuffling');
      return false;
    }
    st.roundScore = Math.max(0, st.roundScore - C.HINT_COST);
    st.totalScore = Math.max(0, st.totalScore - C.HINT_COST);
    st.hint = { path: path, untilMs: st.clockMs + C.HINT_SECONDS * 1000 };
    say(st, 'Hint: follow the glowing tiles! -' + C.HINT_COST + ' points');
    return true;
  }

  function endRound(st) {
    const target = C.TARGETS[st.round - 1];
    if (st.roundScore >= target) {
      st.roundResult = 'cleared';
      if (st.round >= C.TARGETS.length) {
        st.screen = 'win';
      } else {
        st.screen = 'roundEnd';
      }
    } else {
      st.roundResult = 'failed';
      st.screen = 'gameover';
    }
    st.selection = [];
    st.hint = null;
  }

  function update(st, dtMs) {
    if (st.screen !== 'playing' || st.paused) return;
    st.clockMs += dtMs;
    st.timeLeftMs -= dtMs;
    st.popups.forEach(function (p) { p.ttlMs -= dtMs; });
    st.popups = st.popups.filter(function (p) { return p.ttlMs > 0; });
    if (st.hint && st.clockMs > st.hint.untilMs) st.hint = null;
    if (st.timeLeftMs <= 0) {
      st.timeLeftMs = 0;
      endRound(st);
    }
  }

  return {
    newState: newState,
    newGame: newGame,
    startRound: startRound,
    tapTile: tapTile,
    clearSelection: clearSelection,
    selectedWord: selectedWord,
    submitWord: submitWord,
    shuffleGrid: shuffleGrid,
    useHint: useHint,
    findHint: findHint,
    feverActive: feverActive,
    update: update,
    tileIndex: tileIndex,
    say: say,
  };
})();

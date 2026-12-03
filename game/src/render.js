// Wordlink — rendering. Everything is drawn on one canvas, so a
// screenshot always shows the whole game: rules, controls, the chain,
// the score and the feedback. No DOM UI, no images, no network.
window.WL = window.WL || {};
window.WL.render = (function () {
  const C = window.WL.config;
  const W = window.WL.world;

  const INK = '#2b2b2b';
  const MUTED = '#8a8378';
  const PAPER = '#f7f1e3';
  const PANEL = '#fffdf6';
  const LINE = '#d8cfba';
  const TEAL = '#0f766e';
  const TEAL_DARK = '#0b5e57';
  const GOLD = '#d97706';
  const RED = '#b91c1c';
  const GREEN = '#15803d';

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(ctx, s, x, y, size, color, align, weight) {
    ctx.fillStyle = color || INK;
    ctx.font = (weight || '600') + ' ' + size + 'px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }

  function drawTile(ctx, st, tile, index) {
    const x = C.GRID_X + tile.c * (C.TILE + C.TILE_GAP);
    const y = C.GRID_Y + tile.r * (C.TILE + C.TILE_GAP);
    const selected = st.selection.indexOf(index) !== -1;
    const inHint = st.hint && st.hint.path.indexOf(index) !== -1;
    const isRequiredStart = st.requiredLetter && tile.letter === st.requiredLetter &&
      st.selection.length === 0;
    rr(ctx, x, y, C.TILE, C.TILE, 12);
    ctx.fillStyle = selected ? TEAL : PANEL;
    ctx.fill();
    ctx.lineWidth = inHint ? 4 : 2;
    ctx.strokeStyle = inHint ? GOLD : (isRequiredStart ? GOLD : LINE);
    ctx.stroke();
    // Selection order number, small, top-left of the tile.
    if (selected) {
      text(ctx, String(st.selection.indexOf(index) + 1), x + 10, y + 14, 13, '#bfe8e2', 'left', '700');
    }
    // Gold dot: this tile can start the next word of the chain.
    if (isRequiredStart) {
      ctx.beginPath();
      ctx.arc(x + C.TILE - 12, y + 12, 5, 0, Math.PI * 2);
      ctx.fillStyle = GOLD;
      ctx.fill();
    }
    text(ctx, tile.letter, x + C.TILE / 2, y + C.TILE / 2 + 2, 34, selected ? '#ffffff' : INK, 'center', '800');
    const pts = C.LETTER_POINTS[tile.letter] || 1;
    text(ctx, String(pts), x + C.TILE - 10, y + C.TILE - 12, 12, selected ? '#bfe8e2' : MUTED, 'right', '700');
  }

  function drawButton(ctx, rect, label, enabled, accent) {
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fillStyle = enabled ? (accent || TEAL) : '#c9c2b2';
    ctx.fill();
    text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 15, '#ffffff', 'center', '700');
  }

  function drawHud(ctx, st) {
    // Top bar: title, score, round + target, timer.
    ctx.fillStyle = INK;
    rr(ctx, 0, 0, C.VIEW_W, 96, 0);
    ctx.fill();
    text(ctx, 'WORDLINK', 36, 34, 30, '#f7f1e3', 'left', '800');
    text(ctx, 'link every word', 36, 66, 14, '#c9bfa8', 'left', '400');
    text(ctx, 'SCORE', 330, 26, 13, '#c9bfa8', 'left', '700');
    text(ctx, String(st.totalScore), 330, 58, 30, '#ffffff', 'left', '800');
    text(ctx, 'ROUND ' + st.round + ' / 3', 480, 26, 13, '#c9bfa8', 'left', '700');
    const target = C.TARGETS[st.round - 1];
    text(ctx, st.roundScore + ' / ' + target + ' pts', 480, 58, 30, '#ffffff', 'left', '800');
    // Timer bar.
    const tw = 220;
    const tx = C.VIEW_W - tw - 36;
    text(ctx, 'TIME', tx, 26, 13, '#c9bfa8', 'left', '700');
    const secs = Math.max(0, Math.ceil(st.timeLeftMs / 1000));
    text(ctx, secs + 's', tx + tw, 26, 13, '#ffffff', 'right', '700');
    rr(ctx, tx, 40, tw, 16, 8);
    ctx.fillStyle = '#4a4438';
    ctx.fill();
    const frac = Math.max(0, st.timeLeftMs / (C.ROUND_SECONDS * 1000));
    if (frac > 0) {
      rr(ctx, tx, 40, tw * frac, 16, 8);
      ctx.fillStyle = frac < 0.2 ? '#ef4444' : (W.feverActive(st) ? GOLD : '#2dd4bf');
      ctx.fill();
    }
    if (W.feverActive(st)) {
      text(ctx, 'LINK FEVER ×2', tx + tw / 2, 78, 15, GOLD, 'center', '800');
    }
  }

  function drawPanel(ctx, st) {
    const x = C.PANEL_X;
    // Required starting letter.
    text(ctx, 'NEXT WORD MUST START WITH', x, 138, 13, MUTED, 'left', '700');
    rr(ctx, x, 152, 84, 84, 14);
    ctx.fillStyle = st.requiredLetter ? GOLD : TEAL;
    ctx.fill();
    text(ctx, st.requiredLetter || 'ANY', x + 42, 196, st.requiredLetter ? 44 : 22, '#ffffff', 'center', '800');
    text(ctx, st.requiredLetter ? 'the chain links on this letter' : 'first word: any letter', x + 100, 182, 14, MUTED, 'left', '400');
    text(ctx, st.requiredLetter ? 'gold dots mark its tiles' : 'then every word must link', x + 100, 206, 14, MUTED, 'left', '400');
    // Current word.
    text(ctx, 'YOUR WORD', x, 262, 13, MUTED, 'left', '700');
    rr(ctx, x, 276, C.PANEL_W, 52, 10);
    ctx.fillStyle = PANEL;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    const word = W.selectedWord(st);
    text(ctx, word || 'tap tiles to spell…', x + 16, 303, word ? 26 : 16, word ? INK : MUTED, 'left', word ? '800' : '400');
    // Chain meter.
    text(ctx, 'CHAIN  ×' + Math.max(1, st.chain) + (st.chain > 0 ? '  —  ' + st.chain + ' word' + (st.chain > 1 ? 's' : '') + ' linked' : '  —  link words to grow it'), x, 352, 13, MUTED, 'left', '700');
    // Buttons.
    const B = window.WL.input.BUTTONS;
    const canSubmit = st.selection.length >= C.MIN_WORD;
    drawButton(ctx, B.submit, B.submit.label, canSubmit, canSubmit ? TEAL : null);
    drawButton(ctx, B.clear, B.clear.label, st.selection.length > 0);
    drawButton(ctx, B.shuffle, B.shuffle.label, true);
    drawButton(ctx, B.hint, B.hint.label, true);
    drawButton(ctx, B.pause, st.paused ? 'RESUME  P' : B.pause.label, true, '#6b6353');
    drawButton(ctx, B.howto, B.howto.label, true, '#6b6353');
    // Message + last word.
    const msg = st.clockMs < st.messageUntilMs ? st.message : '';
    if (msg) text(ctx, msg, x, 540, 15, st.message.indexOf('FEVER') >= 0 ? GOLD : INK, 'left', '700');
    if (st.lastWord) {
      text(ctx, 'Last word: ' + st.lastWord + '  (+' + st.lastPoints + ' pts)    Best chain: ' + st.bestChain + '    Words: ' + st.wordsPlayed, x, 570, 14, MUTED, 'left', '400');
    }
    text(ctx, 'Longest word: ' + (st.longestWord || '—'), x, 596, 14, MUTED, 'left', '400');
  }

  function drawGrid(ctx, st) {
    // Link path: draw lines through the selected tiles, in order.
    if (st.selection.length > 1) {
      ctx.strokeStyle = TEAL;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      st.selection.forEach(function (idx, k) {
        const t = st.grid[idx];
        const cx = C.GRID_X + t.c * (C.TILE + C.TILE_GAP) + C.TILE / 2;
        const cy = C.GRID_Y + t.r * (C.TILE + C.TILE_GAP) + C.TILE / 2;
        if (k === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
    }
    st.grid.forEach(function (tile, i) { drawTile(ctx, st, tile, i); });
    // Score popups float up and fade.
    st.popups.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.ttlMs / 600));
      text(ctx, p.text, p.x, p.y - (1200 - p.ttlMs) / 40, 20, p.color, 'center', '800');
      ctx.globalAlpha = 1;
    });
  }

  function overlay(ctx, title, lines, accent, foot) {
    ctx.fillStyle = 'rgba(43, 43, 43, 0.55)';
    ctx.fillRect(0, 0, C.VIEW_W, C.VIEW_H);
    rr(ctx, 180, 110, 600, 420, 18);
    ctx.fillStyle = PANEL;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = accent;
    ctx.stroke();
    text(ctx, title, 480, 168, 40, accent, 'center', '800');
    let y = 228;
    lines.forEach(function (line) {
      text(ctx, line, 480, y, 19, INK, 'center', line.weight || '400');
      y += 34;
    });
    if (foot) text(ctx, foot, 480, 486, 16, MUTED, 'center', '700');
  }

  function drawTitle(ctx, st) {
    text(ctx, 'WORDLINK', 480, 92, 72, TEAL_DARK, 'center', '800');
    text(ctx, 'Link every word. Chain the alphabet.', 480, 138, 20, MUTED, 'center', '400');
    // How-to-play panel — the rules, controls and twist, on screen.
    rr(ctx, 130, 168, 700, 330, 16);
    ctx.fillStyle = PANEL;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    text(ctx, 'HOW TO PLAY', 480, 198, 20, INK, 'center', '800');
    const rules = [
      '1.  Tap next-door tiles to spell a word (3+ letters), then SUBMIT.',
      '2.  THE TWIST — every word must start with the last letter of',
      '      the word before it. The gold letter is your next link.',
      '3.  Each link adds +25% points. Link 5 in a row for LINK FEVER: ×2.',
      '4.  Tiles you use fall away and new letters drop in. Beat the',
      '      target in 60 seconds to reach the next round. Clear all 3!',
    ];
    let y = 232;
    rules.forEach(function (line) { text(ctx, line, 160, y, 17, INK, 'left', '400'); y += 28; });
    text(ctx, 'Controls: mouse to tap tiles  •  Enter submit  •  Esc clear  •  S shuffle (−10)  •  H hint (−5)  •  P pause', 480, 452, 14, MUTED, 'center', '400');
    text(ctx, 'CLICK OR PRESS ENTER TO PLAY', 480, 560, 22, TEAL, 'center', '800');
    text(ctx, 'A fresh twist on wordplay: the chain is the game.', 480, 596, 14, MUTED, 'center', '400');
  }

  function drawPlaying(ctx, st, ui) {
    drawHud(ctx, st);
    drawGrid(ctx, st);
    drawPanel(ctx, st);
    if (st.paused) {
      overlay(ctx, 'PAUSED', ['Take a breath — the timer is stopped.', 'The chain is waiting for you.'], '#6b6353', 'Press P or click RESUME to keep playing');
    } else if (ui.showHowto) {
      ctx.fillStyle = 'rgba(43, 43, 43, 0.55)';
      ctx.fillRect(0, 0, C.VIEW_W, C.VIEW_H);
      rr(ctx, 130, 120, 700, 400, 16);
      ctx.fillStyle = PANEL;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = LINE;
      ctx.stroke();
      text(ctx, 'HOW TO PLAY', 480, 160, 24, INK, 'center', '800');
      const rules = [
        'Tap next-door tiles to spell a word of 3+ letters, then SUBMIT.',
        'THE TWIST: each new word must start with the last letter of',
        'the word before it. Gold dots mark tiles that can start it.',
        'Longer words pay more. Each link in the chain adds +25%.',
        'Link 5 words in a row for LINK FEVER: double points for 15s.',
        'SHUFFLE (−10) re-deals the board. HINT (−5) glows a word.',
        'Beat the round target in 60 seconds. Clear all 3 rounds to win.',
      ];
      let y = 205;
      rules.forEach(function (line) { text(ctx, line, 480, y, 17, INK, 'center', '400'); y += 30; });
      text(ctx, 'Click anywhere to close', 480, 478, 15, MUTED, 'center', '700');
    }
  }

  function drawRoundEnd(ctx, st) {
    drawHud(ctx, st);
    drawGrid(ctx, st);
    drawPanel(ctx, st);
    overlay(ctx, 'ROUND ' + st.round + ' CLEARED!', [
      'You scored ' + st.roundScore + ' points — target was ' + C.TARGETS[st.round - 1] + '.',
      'Total score: ' + st.totalScore + '   •   Best chain: ' + st.bestChain,
      'Round ' + (st.round + 1) + ' raises the target to ' + C.TARGETS[st.round] + ' points.',
    ], GREEN, 'CLICK OR PRESS ENTER FOR ROUND ' + (st.round + 1));
  }

  function drawGameOver(ctx, st) {
    drawHud(ctx, st);
    drawGrid(ctx, st);
    drawPanel(ctx, st);
    overlay(ctx, 'CHAIN BROKEN', [
      'Round ' + st.round + ' needed ' + C.TARGETS[st.round - 1] + ' points — you made ' + st.roundScore + '.',
      'Total score: ' + st.totalScore + '   •   Words played: ' + st.wordsPlayed,
      'Best chain: ' + st.bestChain + (st.longestWord ? '   •   Longest word: ' + st.longestWord : ''),
    ], RED, 'PRESS R OR CLICK TO TRY AGAIN');
  }

  function drawWin(ctx, st) {
    drawHud(ctx, st);
    drawGrid(ctx, st);
    drawPanel(ctx, st);
    overlay(ctx, 'WORDLINK MASTER!', [
      'All 3 rounds cleared — the chain never broke.',
      'Total score: ' + st.totalScore + '   •   Words played: ' + st.wordsPlayed,
      'Best chain: ' + st.bestChain + '   •   Longest word: ' + (st.longestWord || '—'),
    ], GOLD, 'PRESS R OR CLICK TO PLAY AGAIN');
  }

  function draw(ctx, st, ui) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, C.VIEW_W, C.VIEW_H);
    if (st.screen === 'title') drawTitle(ctx, st);
    else if (st.screen === 'playing') drawPlaying(ctx, st, ui);
    else if (st.screen === 'roundEnd') drawRoundEnd(ctx, st);
    else if (st.screen === 'gameover') drawGameOver(ctx, st);
    else if (st.screen === 'win') drawWin(ctx, st);
  }

  return { draw: draw };
})();

// Wordlink — configuration. One place for every number the game runs on,
// so tuning the feel never means hunting through the logic.
window.WL = window.WL || {};
window.WL.config = {
  // Board
  GRID: 6, // 6x6 letter tiles
  MIN_WORD: 3, // words must be at least this long
  MAX_WORD: 9, // longest word the grid can hold in one path
  // Rounds: three 60-second rounds, each with a score target.
  ROUND_SECONDS: 60,
  TARGETS: [120, 200, 300],
  // Chain: every word after the first must start with the last letter
  // of the previous word. A chain of this many words triggers LINK FEVER.
  FEVER_CHAIN: 5,
  FEVER_SECONDS: 15,
  FEVER_MULTIPLIER: 2,
  // Each extra word in a chain adds 25% to that word's points.
  CHAIN_BONUS_PER_LINK: 0.25,
  // Buttons
  SHUFFLE_COST: 10,
  HINT_COST: 5,
  HINT_SECONDS: 3,
  // Scrabble-style letter points.
  LETTER_POINTS: {
    A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5,
    L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4,
    W: 4, X: 8, Y: 4, Z: 10,
  },
  // Letter bag frequencies (out of 100 tiles) — common letters show up
  // often, so the grid usually holds a real word.
  LETTER_BAG: {
    A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1,
    L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2,
    W: 2, X: 1, Y: 2, Z: 1,
  },
  // Canvas layout (960x640).
  VIEW_W: 960,
  VIEW_H: 640,
  GRID_X: 36,
  GRID_Y: 118,
  TILE: 76,
  TILE_GAP: 8,
  PANEL_X: 560,
  PANEL_W: 364,
};

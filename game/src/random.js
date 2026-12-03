// Wordlink — seeded random numbers. One tiny generator (mulberry32) so a
// seed always deals the same board, which is what the staged screenshots
// and the autopilot rely on.
window.WL = window.WL || {};
window.WL.random = (function () {
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function fromSeed(seed) {
    const next = mulberry32(seed);
    return {
      next: next,
      int: function (lo, hi) {
        return lo + Math.floor(next() * (hi - lo + 1));
      },
      pick: function (arr) {
        return arr[Math.floor(next() * arr.length)];
      },
      // Fisher-Yates shuffle, in place, driven by this generator.
      shuffle: function (arr) {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(next() * (i + 1));
          const tmp = arr[i];
          arr[i] = arr[j];
          arr[j] = tmp;
        }
        return arr;
      },
    };
  }
  return { fromSeed: fromSeed };
})();

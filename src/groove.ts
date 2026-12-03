/** Display percentages for pairs 0/1 through E/F; independent of playback looping. */
export function swingPercentages(steps: readonly number[]): readonly (number | null)[] {
  return Array.from({ length: 8 }, (_, pair) => {
    const first = steps[pair * 2];
    const second = steps[pair * 2 + 1];
    // 00 skips a step; FF is unset. Neither participates in a displayed ratio.
    if (first === undefined || second === undefined || first <= 0 || second <= 0 ||
        first >= 0xff || second >= 0xff) return null;
    return Math.floor(1000 * first / (first + second)) / 10;
  });
}

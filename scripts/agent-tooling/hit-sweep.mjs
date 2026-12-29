// Share of a control's area that actually receives its taps. A centre click can pass while a
// neighbour owns much of the control. Pass a Playwright locator; 1 means every sampled point.
export function ownedShare(locator, steps = 5) {
  return locator.evaluate((el, n) => {
    const r = el.getBoundingClientRect();
    let owned = 0;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const hit = document.elementFromPoint(
          r.left + ((i + 0.5) * r.width) / n,
          r.top + ((j + 0.5) * r.height) / n,
        );
        if (hit && (hit === el || el.contains(hit))) owned += 1;
      }
    return owned / (n * n);
  }, steps);
}

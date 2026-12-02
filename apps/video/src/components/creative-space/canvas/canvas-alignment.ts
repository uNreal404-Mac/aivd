/** Find the closest edge or centre within a screen-scaled drag tolerance. */
export function closestAlignment(targets: number[], start: number, size: number, tolerance: number) {
  const offsets = size > 0 ? [0, size / 2, size] : [0];
  let closest: { target: number; delta: number } | undefined;
  for (const target of targets) {
    for (const offset of offsets) {
      const delta = target - start - offset;
      if (Math.abs(delta) <= tolerance && (!closest || Math.abs(delta) < Math.abs(closest.delta))) {
        closest = { target, delta };
      }
    }
  }
  return closest;
}

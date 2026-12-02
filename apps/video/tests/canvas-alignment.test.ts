import { describe, expect, it } from "vitest";

import { closestAlignment } from "@/components/creative-space/canvas/canvas-alignment";

describe("canvas drag alignment", () => {
  it("snaps the matching edge or centre to the nearest guide", () => {
    expect(closestAlignment([100, 200], 48, 100, 6)).toEqual({ target: 100, delta: 2 });
    expect(closestAlignment([100, 200], 197, 100, 6)).toEqual({ target: 200, delta: 3 });
    expect(closestAlignment([100, 200], 102, 100, 6)).toEqual({ target: 100, delta: -2 });
  });

  it("uses the nearest match and ignores distant guides", () => {
    expect(closestAlignment([100, 103], 98, 0, 6)).toEqual({ target: 100, delta: 2 });
    expect(closestAlignment([100], 110, 40, 6)).toBeUndefined();
  });
});

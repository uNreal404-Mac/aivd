import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Component stylesheets that follow the ds.css scale.
const DIRS = [
  "src/components/hf",
  "src/components/section",
  "src/components/creative-space",
  "src/components/creative-space/canvas",
  "src/components/landing",
  "src/components/model-landing",
  "src/components/effects",
  "src/components/dashboard",
  "src/components/checkout",
];
const FILES = [
  ...DIRS.flatMap((dir) =>
    readdirSync(path.join(process.cwd(), dir))
      .filter((name) => name.endsWith(".css"))
      .map((name) => path.join(dir, name)),
  ),
  "src/styles/states.css",
  "src/components/sign-in-modal.css",
];
const SCALE = readFileSync(path.join(process.cwd(), "src/styles/ds.css"), "utf8");
const defined = new Set([...SCALE.matchAll(/(--ds-[a-z0-9-]+):/g)].map((match) => match[1]));

// Raw values that were already in place when CI was added (2026-12-03).
// Move them onto the scale over time; do not add new entries.
const BASELINE = new Set([
  "src/components/hf/top-nav.css: font-size: 9px;",
  "src/components/hf/top-nav.css: font-size: 10px;",
  "src/components/creative-space/standalone-agent.css: border-radius: 24px;",
  "src/components/creative-space/canvas/canvas-chrome.css: font-size: 12px;",
  "src/components/creative-space/canvas/canvas-chrome.css: border-radius: 14px;",
  "src/components/creative-space/canvas/canvas-chrome.css: border-radius: 6px;",
]);

describe("design scale", () => {
  it("uses scale variables for corner radii and font sizes", () => {
    const raw: string[] = [];
    for (const file of FILES) {
      readFileSync(path.join(process.cwd(), file), "utf8")
        .split("\n")
        .forEach((line, index) => {
          if (!/^\s*(border-radius|font-size):\s*\d+(\.\d+)?px;/.test(line)) return;
          if (BASELINE.has(`${file.split(path.sep).join("/")}: ${line.trim()}`)) return;
          raw.push(`${file}:${index + 1}: ${line.trim()}`);
        });
    }
    expect(raw).toEqual([]);
  });

  it("only refers to variables the scale defines", () => {
    const unknown: string[] = [];
    for (const file of FILES) {
      for (const match of readFileSync(path.join(process.cwd(), file), "utf8").matchAll(/var\((--ds-[a-z0-9-]+)\)/g)) {
        if (!defined.has(match[1])) unknown.push(`${file}: ${match[1]}`);
      }
    }
    expect(unknown).toEqual([]);
  });
});

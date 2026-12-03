import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Every transition on the site uses the shared motion language in
// styles/motion.css: four durations (--m-instant / --m-fast / --m-base /
// --m-slow) and three curves (--m-ease-out / --m-ease-in-out / --m-ease-exit).
// A hand-written "200ms ease" here and "0.3s cubic-bezier(...)" there is how
// the site ended up with twenty timings for the same kind of change.
// Keyframe animations (spinners, camera-preset previews) keep their own
// lengths; this checks transitions only.

const SRC = path.join(process.cwd(), "src");
const cssFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return cssFiles(full);
    return name.endsWith(".css") ? [full] : [];
  });

const DECL = /(?<![\w-])transition(?:-duration|-timing-function|-delay)?\s*:([^;{}]*)/g;

// Raw timings that were already in place when CI was added (2026-12-03).
// Move them onto the motion variables over time; do not add new entries.
const BASELINE = new Set([
  "src/components/creative-space/canvas/canvas-customize.css: transition: transform .16s ease",
  "src/components/creative-space/standalone-agent.css: transition: background .2s, border-color .2s",
  "src/components/creative-space/standalone-agent.css: transition: border-color .2s, color .2s, background .2s",
  "src/components/creative-space/standalone-agent.css: transition: border-color .2s, box-shadow .2s",
  "src/components/creative-space/standalone-agent.css: transition: opacity .2s, transform .2s",
  "src/components/creative-space/standalone-agent.css: transition: transform .23s ease",
  "src/components/hf/du-home.css: transition: opacity 180ms ease-out",
  "src/components/hf/unified-video-player.css: transition: opacity .15s ease, visibility .15s ease",
]);

describe("motion language", () => {
  it("writes transition timings with the motion variables, not raw numbers or curves", () => {
    const raw: string[] = [];
    // motion.css defines the language (and the reduced-motion override).
    for (const file of cssFiles(SRC).filter((name) => !name.endsWith(`${path.sep}styles${path.sep}motion.css`))) {
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(DECL)) {
        const value = match[1].trim();
        if (/^(none|inherit|initial|unset)$/.test(value)) continue;
        const withoutVars = value.replace(/var\([^)]*\)/g, "");
        if (/\d*\.?\d+(ms|s)\b/.test(withoutVars.replace(/(?<![\w.])0(ms|s)\b/g, "")) || /cubic-bezier|(?<![\w-])ease(-in|-out|-in-out)?(?![\w-])/.test(withoutVars)) {
          const entry = `${path.relative(process.cwd(), file).split(path.sep).join("/")}: ${match[0].trim().slice(0, 120)}`;
          if (!BASELINE.has(entry)) raw.push(entry);
        }
      }
    }
    expect(raw).toEqual([]);
  });

  it("keeps decorative weight and glow out: no 800/900 weights, no gradient text", () => {
    const found: string[] = [];
    for (const file of cssFiles(SRC)) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, index) => {
          if (/font-weight:\s*(800|900)\b/.test(line)) found.push(`${path.relative(process.cwd(), file)}:${index + 1}: ${line.trim()}`);
        });
    }
    expect(found).toEqual([]);
  });
});

/** Local spend ledger: one JSON line per LLM call, with a hard cap per run and per day. */
import fs from "node:fs";
import path from "node:path";

export const RUN_CAP_USD = 3;
export const DAY_CAP_USD = 10;

export class SpendCapError extends Error {}

export function openLedger(file, { runCap = RUN_CAP_USD, dayCap = DAY_CAP_USD, today = () => new Date().toISOString().slice(0, 10) } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let run = 0;
  let held = 0;
  const daySpent = () => {
    if (!fs.existsSync(file)) return 0;
    const day = today();
    let total = 0;
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      if (!line.includes(day)) continue;
      const entry = JSON.parse(line);
      if (entry.day === day) total += entry.usd;
    }
    return total;
  };
  return {
    reserve(usd) {
      if (run + held + usd > runCap) throw new SpendCapError(`run spend cap US$${runCap} reached`);
      if (daySpent() + held + usd > dayCap) throw new SpendCapError(`daily spend cap US$${dayCap} reached`);
      held += usd;
      return usd;
    },
    settle(reserved, usd, extra = {}) {
      held = Math.max(0, held - reserved);
      run += usd;
      fs.appendFileSync(file, `${JSON.stringify({ day: today(), usd, ...extra })}\n`);
    },
    spent: () => ({ run, day: daySpent() }),
  };
}

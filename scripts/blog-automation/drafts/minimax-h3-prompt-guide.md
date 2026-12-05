---
slug: minimax-h3-prompt-guide
title: "MiniMax H3 Prompt Guide: Structures That Actually Stick (2026)"
description: "Copy-ready MiniMax H3 prompt patterns for text-to-video and start-frame clips on aivd.ai, plus how far 30 Google sign-up credits go."
primaryKeyword: "minimax h3 prompt guide"
tags: ["blog","prompts","minimax-h3"]
status: draft
locale: en
words: 972
qa: pass
---

# MiniMax H3 Prompt Guide: Structures That Actually Stick (2026)

**Short answer:** MiniMax H3 responds best to prompts that name **subject + action + camera + ending frame** in one tight paragraph. On [aivd.ai](https://aivd.ai), open [/models/minimax-h3](https://aivd.ai/models/minimax-h3), start in [/text-to-video](https://aivd.ai/text-to-video) or [/image-to-video](https://aivd.ai/image-to-video), and spend the Google gift of **30 credits (7 days)** on short drafts before you buy a pack from **US$4.9**.

## What H3 is good at (and what to avoid)

H3 is built for higher-resolution clips from text or a start frame. It rewards concrete nouns and verbs; it wastes credits on adjective stacks (“cinematic, epic, masterpiece, 8k, unreal engine”). Prefer one lighting cue and one camera move.

| Do | Don’t |
| --- | --- |
| “A red scooter turns left at a rainy Tokyo intersection, camera tracks from behind, ends on a neon shop sign” | “Beautiful cinematic Tokyo vibes, ultra detailed, masterpiece” |
| Lock the wardrobe color in the first sentence | Introduce three new characters mid-prompt |
| One shot intent per take | Ask for a full commercial storyboard in one render |

## Prompt skeleton (reuse this)

```
[SUBJECT + AGE/LOOK], [WARDROBE], [LOCATION + TIME OF DAY].
[PRIMARY ACTION in present tense].
Camera: [move] from [start framing] to [end framing].
Lighting: [one source]. Mood: [one word]. No text overlays.
```

### 12 copy-ready H3 prompts

1. **Product turntable** — “A matte-black wireless earbud case on a white seamless table. It rotates 180 degrees. Camera locked mid-shot. Soft overhead studio light. Clean, clinical mood.”
2. **Street food** — “A cook flips noodles in a steel wok at a night market stall. Oil sparks rise. Handheld camera pushes in from waist height to close-up of the wok. Warm sodium street light.”
3. **Architecture** — “Glass office tower at golden hour. Camera cranes upward along the façade, ending on the sky reflection. Crisp shadows. Quiet, corporate mood.”
4. **Portrait walk** — “Woman in a teal coat walks toward camera on a windy pier. Hair moves across her face. Steadicam retreats to keep medium shot. Overcast daylight.”
5. **Car insert** — “Dashboard POV at night: city lights streak past rain-dotted windshield. Slow push toward the speedometer. Cool blue dashboard glow.”
6. **Pet** — “Orange tabby leaps onto a sunlit windowsill, then sits and looks outside. Camera locked low. Soft afternoon side light.”
7. **Sports** — “Basketball player drives to the rim from the three-point line. Camera tracks laterally. Gym fluorescents. Ends at the layup release.”
8. **Nature** — “Fog lifts over a pine ridge at dawn. Slow aerial drift forward. Cool teal shadows, warm rim on the peaks.”
9. **Kitchen** — “Chef pours melted chocolate over a layered cake. Macro close-up. Warm practicals. Ends when the chocolate covers the top edge.”
10. **UX metaphor** — “Floating UI cards rearrange into a clean grid above a desk. Camera orbits 45 degrees. Soft gradient backdrop. Minimal, tech mood.”
11. **Start-frame lock** — Upload a still of your product, then: “Keep the exact product shape and logo. Camera slowly dollies left as soft light sweeps across the surface.”
12. **Before/after desk** — “Cluttered desk becomes organized in one continuous wipe from left to right. Locked wide shot. Daylight from a side window.”

## Settings that save credits

On aivd today, H3’s cheapest listed clip is about **4s · 768p for 65 credits** (US$0.47–0.64). Lengths: 4–15s. Resolutions: 768p, 2k.

Workflow:

1. Draft at the shortest length that still shows the action.
2. Change **one** variable per retry (prompt, start image, or duration).
3. Only then raise resolution.

## Budget with aivd facts

- **Trial Pack**: US$4.9 → 375 credits
- **Starter Pack**: US$9.9 → 800 credits
- **Standard Pack**: US$29.9 → 2600 credits
- **Pro Pack**: US$99.9 → 9000 credits

Google sign-up: **30 credits / 7 days**. That is enough for a few short H3 experiments if you stay on cheap presets—not a full campaign.

## FAQ

### Does MiniMax publish an official prompt bible?
Use MiniMax’s own docs when available, then adapt the skeleton above. Treat third-party “1000 prompts” lists as unverified.

### Should I put camera terms in English or Chinese?
On aivd’s English UI, English camera terms work well. Keep them short.

### Where do I generate?
[/text-to-video](https://aivd.ai/text-to-video) or [/image-to-video](https://aivd.ai/image-to-video) with MiniMax H3 selected; model page: [/models/minimax-h3](https://aivd.ai/models/minimax-h3).

## Related pages

- [MiniMax H3 model](https://aivd.ai/models/minimax-h3)
- [Pricing](https://aivd.ai/pricing)
- [All models](https://aivd.ai/models)


## Negative prompts and constraints

Tell H3 what to omit in a short trailing line: “no subtitles, no watermark, no extra fingers, no logo morphing.” Keep negatives under one sentence; long ban-lists dilute the positive direction.

When the subject is a product, lock brand colors in the first eight words. When the subject is a person, describe wardrobe once and never renegotiate mid-prompt.

## Shot list for a 15-second ad

1. 0–3s establishing wide  
2. 3–8s product hero with orbit  
3. 8–12s detail macro  
4. 12–15s end card still (generate separately if needed)

Generate each beat as its own clip on aivd, then edit externally. Paying for one 15s multi-beat miracle usually costs more retries than three short keeps.

## Common failure modes

- **Identity drift** between takes: switch to image-to-video with a locked still.  
- **Text gibberish** on signs: ban text overlays; add signage in post.  
- **Over-smoothed skin**: add “natural skin texture, visible pores” sparingly—once.  
- **Camera nausea**: remove “handheld shake” unless you truly want it.

## Credit math example

If a usable H3 take costs about 80–150 credits depending on preset, the Google gift of 30 credits funds a handful of experiments. Log every spend in a spreadsheet with prompt version IDs so you know which skeleton converted.

## Publishing checklist

Export at the resolution you actually need for the channel. Do not upscale with a second generative pass unless the brief requires it—that second pass is another billable generation on aivd.

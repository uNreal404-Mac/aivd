---
slug: minimax-h3-prompt-guide
title: "MiniMax H3 Prompt Guide: A Reusable Skeleton, 12 Prompts and Reference-Image Tips (2026)"
description: "How to prompt MiniMax H3 (the model behind Hailuo AI) for sharp, controlled clips: a five-line skeleton, 12 prompts by genre, how to use up to 9 reference images, and when 2K is worth its price."
primaryKeyword: "minimax h3 prompt guide"
tags: ["minimax-h3","prompts"]
status: published
locale: en
---

# MiniMax H3 Prompt Guide: A Reusable Skeleton, 12 Prompts and Reference-Image Tips (2026)

**Short answer:** MiniMax H3 rewards prompts that read like a shot description: **subject and look, one action in the present tense, a camera move with a start and end framing, one light source, and a short list of things to avoid.** Because H3 renders up to 2K, it is worth spending words on textures and surfaces, which it keeps sharp. Draft at 768p (65 credits for 4 seconds on aivd), and only re-run the winning prompt at 2K.

MiniMax is the company behind the Hailuo AI brand; on aivd the model you run is [MiniMax H3](https://aivd.ai/models/minimax-h3). For MiniMax's own documentation, see the [MiniMax video generation guide](https://platform.minimax.io/docs/guides/video-generation).

## The five-line skeleton

```
[Subject, age or look, wardrobe or material], [location], [time of day].
[One primary action, present tense].
Camera: [move] from [start framing] to [end framing].
Light: [one main source and its direction]. Texture: [surface details].
Avoid: [text overlays, logo changes, extra people].
```

Each line has a job:

- **Line 1 sets what stays fixed.** Put the colours and materials you care about here, early. Details mentioned late in a prompt are the first to drift.
- **Line 2 is the only thing that should change during the clip.** One action. If you need two, make two clips.
- **Line 3 gives the camera an ending.** "Ends on a close-up of the logo" gives H3 a target and keeps the move from wandering.
- **Line 4 is where H3's resolution pays off.** Wet asphalt, brushed aluminium, knit wool, condensation on glass: these are the details that look different at 2K.
- **Line 5 is short.** One line of exclusions. A long ban-list dilutes the positive direction.

## 12 prompts by genre

### Product

1. "A matte-black wireless earbud case on a white seamless table. The lid opens slowly. Camera locked at a three-quarter angle, ends on the open case. Light: soft box from above. Texture: fine matte grain, a thin highlight on the hinge. Avoid: text, extra objects."
2. "A glass perfume bottle on wet black stone. Water droplets roll down the glass. Camera slowly orbits 45 degrees left, ends front-on. Light: single hard light from behind. Texture: refraction through the liquid, beads of water. Avoid: changes to the bottle shape."
3. "A leather wallet on a walnut desk. A hand slides a card into it. Macro, camera pushes in to the stitching. Light: warm window light from the right. Texture: pebbled leather, visible thread."

### Architecture and places

4. "A glass office tower at golden hour. Camera cranes up along the façade, ends on the sky reflected in the top floors. Light: low sun from the left. Texture: window mullions, reflections of clouds."
5. "An empty concrete gallery with a single shaft of light on the floor. Dust drifts in the beam. Camera glides forward at eye level, ends at the light. Texture: raw concrete pores, floating dust."
6. "A narrow Lisbon street after rain. A yellow tram passes. Camera static, wide. Light: overcast, wet reflections. Texture: polished cobblestones."

### People

7. "A woman in a teal wool coat walks toward camera on a windy pier. Her hair moves across her face. Camera retreats to hold a medium shot. Light: overcast daylight. Texture: knit wool, sea spray. Avoid: extra people."
8. "An elderly potter shapes a bowl on a wheel. Wet clay rises between his fingers. Camera slow push-in to the hands. Light: warm lamp from the left. Texture: slick clay, wrinkles on the knuckles."
9. "A sprinter in the blocks at dusk. She explodes forward. Camera low, tracks beside her for three strides. Light: stadium floodlights behind. Texture: rubber track, sweat on skin."

### Atmosphere and B-roll

10. "Fog lifts off a pine ridge at dawn. Camera drifts forward slowly over the trees. Light: cool shadows, warm rim on the peaks. Texture: wet needles, layered mist."
11. "Rain on a café window at night, people blurred inside. Camera fixed, rack focus from the raindrops to the warm interior. Light: tungsten inside, blue outside."
12. "Molten chocolate poured over a layered cake. Macro, camera static. Ends when the chocolate covers the top edge. Light: warm practicals. Texture: glossy chocolate, crumb of the sponge."

## Using reference images

MiniMax H3 on aivd accepts **up to 9 reference images** per run, or one start frame. They change how you write the prompt:

| You upload | What it controls | How to prompt |
| --- | --- | --- |
| One start frame | Composition and look of frame one | Describe only the motion and the camera move; don't re-describe the picture |
| A product from several angles | Product shape, colour and logo | Name the product once ("the bottle"), describe the scene and action around it |
| One person from several angles | Face and outfit | Describe the action and setting; repeat the same references for every clip in a series |
| Mood or location images | Palette and setting | Say which elements to take ("the lighting and colour of the reference") |

Use images you own or have permission to use, and avoid uploading real people without their consent.

## What each setting costs

MiniMax H3 is silent on aivd and comes in two resolutions:

| Length | 768p credits | 2K credits |
| --- | ---: | ---: |
| 4s | 65 | 120 |
| 6s | 90 | 170 |
| 8s | 110 | 220 |
| 10s | 135 | 270 |
| 15s | 195 | 400 |

2K costs roughly double. A sensible split is **three or four drafts at 768p, then one final at 2K**: for an 8-second shot that is about 330 to 440 credits of drafts plus 220 for the final.

Packs start at **US$4.9 for 375 credits**, which covers, for example, four 6-second drafts at 768p (360 credits). The free Google sign-up gift of 30 credits does not cover an H3 clip; the cheapest H3 setting is 65 credits. More on budgets in our [MiniMax H3 pricing breakdown](https://aivd.ai/blog/minimax-h3-pricing).

## Troubleshooting table

| Problem | Fix |
| --- | --- |
| The subject changes between takes | Use reference images, and keep line 1 of the prompt identical across takes |
| Signs or labels come out as gibberish | Add "Avoid: text" and put lettering in during editing |
| Skin looks waxy at 2K | Add "natural skin texture" once in line 4; don't repeat it |
| The camera move feels random | Give it an end framing ("ends on the hands") |
| The clip looks flat | Name one directional light: "hard light from behind", "low sun from the left" |
| Too much happens | Cut line 2 to a single action and split the rest into another clip |

## A 15-second ad, shot by shot

Long multi-beat prompts cost more retries than they save. Build a 15-second spot from short clips instead:

1. **0–4s, wide establishing shot** at 768p (65 credits) — prompt 6 style.
2. **4–10s, product hero** with a slow orbit — prompt 2 style, 6 seconds.
3. **10–14s, macro detail** — prompt 3 style, 4 seconds.
4. **End card** — a still image or graphics in your editor.

Render all drafts at 768p, pick the takes, then re-run only the chosen prompts at 2K if the channel needs it. Since H3 is silent, add music and voiceover in your editor, or use the voice models in aivd's audio tools.

## FAQ

### Is MiniMax H3 the same as Hailuo AI?
Hailuo AI is MiniMax's consumer video brand. On aivd the model you run is MiniMax H3.

### Should prompts be long or short?
Five short lines is plenty. Every line should describe something visible; drop adjectives like "epic" or "masterpiece".

### Can MiniMax H3 make sound?
Not on aivd: it is listed as silent. Add audio in your editor, or use a model with sound such as Seedance 2.5 or Wan 3.0.

### How do I compare H3 with other models on the same prompt?
Use the comparison pages, for example [Seedance 2.5 vs MiniMax H3](https://aivd.ai/compare/seedance-2-5-vs-minimax-h3) and [Kling 4.0 vs MiniMax H3](https://aivd.ai/compare/kling-4-0-vs-minimax-h3), which show price, length and resolution side by side.

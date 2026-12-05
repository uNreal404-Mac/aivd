---
slug: wan-2-2-prompt-guide
title: "Wan 2.2 Prompt Guide: A 6-Part Structure That Carries Over to Wan 2.6 and Wan 3.0 (2026)"
description: "How to write Wan prompts: a six-part structure, a camera and lighting vocabulary, 10 example prompts, how to add sound cues for Wan 3.0, and what changes when you move from running Wan 2.2 yourself to Wan 2.6 or 3.0 on aivd."
primaryKeyword: "wan 2.2 prompt guide"
tags: ["wan","prompts"]
status: published
locale: en
---

# Wan 2.2 Prompt Guide: A 6-Part Structure That Carries Over to Wan 2.6 and Wan 3.0 (2026)

**Short answer:** Wan models follow prompts best when you write them in a fixed order: **subject, scene, motion, camera, light, style**, as plain descriptive sentences. The same structure works across Wan versions. On aivd.ai you can run the newer **Wan 2.6** (silent, 5 to 15 seconds, up to 1080p) and **Wan 3.0** (with sound, 2 to 30 seconds, up to 1080p); for Wan 3.0, add one more part: what we should hear.

Wan 2.2 itself is an open-weights release from the Wan team, published with code and model cards on [GitHub](https://github.com/Wan-Video/Wan2.2); if you run it on your own GPU, the repository is the authority on settings and resolutions. This guide is about the prompt, which is the part that carries over between versions.

## The six-part structure

| Part | What to write | Example |
| --- | --- | --- |
| 1. Subject | Who or what, with two or three visual details | "A young woman with short red hair in a denim jacket" |
| 2. Scene | Where and when | "on a rooftop in a rainy city at night" |
| 3. Motion | One main action, and how fast | "slowly turns from the railing to face the camera" |
| 4. Camera | One move or a fixed framing | "the camera pushes in from a medium shot to a close-up" |
| 5. Light | Main source and direction | "lit by pink and blue neon signs from the left" |
| 6. Style | Look and texture, briefly | "cinematic, shallow depth of field, rain streaks in the foreground" |

Joined up: *"A young woman with short red hair in a denim jacket stands on a rooftop in a rainy city at night. She slowly turns from the railing to face the camera. The camera pushes in from a medium shot to a close-up. Lit by pink and blue neon signs from the left. Cinematic, shallow depth of field, rain streaks in the foreground."*

Writing it as sentences rather than a comma-separated keyword list keeps the relationships clear: who is doing what, where the camera is, where the light comes from.

## Camera and lighting vocabulary

Wan responds to ordinary film language. These phrases are short and unambiguous:

| Camera | Effect |
| --- | --- |
| "static shot", "locked-off camera" | No camera movement; good for products and faces |
| "slow push-in" / "pulls back" | Moves toward or away from the subject |
| "pans left" / "tilts up" | Camera turns in place |
| "tracking shot following the subject" | Camera moves alongside the action |
| "orbits around the subject" | Circular move; keep it slow |
| "aerial drone shot rising" | Reveals the landscape |
| "handheld" | Slight shake; documentary feel |

| Light | Effect |
| --- | --- |
| "golden hour backlight" | Warm rim light, long shadows |
| "overcast, soft diffused light" | Even, low-contrast look |
| "hard light from a window on the left" | Strong shadows, directional |
| "neon signs", "streetlights" | Coloured night look |
| "candlelight", "fireplace glow" | Warm, flickering, low key |

## 10 example prompts

1. **Product:** "A matte white ceramic mug sits on a wooden table. Steam rises from the coffee. Static close-up shot. Soft morning light from a window on the right. Clean, minimal, shallow depth of field."
2. **Food:** "Hands pull apart a fresh loaf of sourdough on a floured board. Steam escapes from the crumb. Slow push-in. Warm kitchen light from above. Rustic, natural textures."
3. **Fashion:** "A model in a long camel coat walks toward the camera down an empty Paris street at dawn. Tracking shot moving backward in front of her. Soft pink light at the end of the street. Editorial, calm."
4. **Nature:** "Waves crash against black volcanic rocks, spray rising into the air. Aerial drone shot slowly rising. Overcast sky, soft diffused light. Moody, high contrast."
5. **Urban:** "A cyclist rides through a busy crossing in Tokyo at night. Tracking shot from the side at street level. Neon signs and car headlights. Motion blur on the background."
6. **Portrait:** "An elderly fisherman with a white beard looks out to sea from a wooden pier. He slowly closes his eyes. Static medium close-up. Golden hour backlight. Detailed skin texture, warm tones."
7. **Animal:** "A red fox steps out of tall snowy grass and looks around. Static wide shot. Pale winter morning light. Natural documentary style."
8. **Sports:** "A surfer carves along the face of a wave, spray flying from the board. Tracking shot from the water. Bright midday sun. Fast, energetic."
9. **Interior:** "Sunlight moves slowly across an empty living room with a green velvet sofa. Dust floats in the beam. Static wide shot. Calm, quiet, film grain."
10. **Abstract:** "Drops of gold paint fall into black liquid and spread into swirling patterns. Macro, static camera. Single light from above. High contrast, glossy."

## Adding sound for Wan 3.0

Wan 3.0 on aivd generates sound with the picture. Add a seventh part after the style line:

- **Ambience:** "Sound: rain on the rooftop, distant traffic."
- **An effect tied to the action:** "the bread crust crackles as it tears."
- **Short speech, in quotes:** she says, "Right on time."

Keep it to one or two sounds that match what is on screen. Prompt 2 above becomes: *"…Rustic, natural textures. Sound: the crust crackling, a quiet kitchen."*

## Which Wan to use on aivd, and what it costs

| | [Wan 2.6](https://aivd.ai/models/wan-2-6) | [Wan 3.0](https://aivd.ai/models/wan-3-0) |
| --- | --- | --- |
| Sound | No | Yes |
| Lengths | 5, 10 or 15 seconds | 2 to 30 seconds |
| Resolutions | 720p, 1080p | 480p, 720p, 1080p |
| Cheapest clip | 115 credits (5s · 720p) | 35 credits (2s · 480p) |
| 10s · 720p | 210 | 210 |
| 10s · 1080p | 310 | 405 |
| 15s · 1080p | 310 | 600 |

Two pricing details worth using:

- **On Wan 2.6, 15 seconds costs the same as 10 seconds** (210 credits at 720p, 310 at 1080p). If you might need the extra length, take 15.
- **On Wan 3.0, 480p is a cheap draft setting**: 65 credits for 5 seconds, 115 for 10. Test the prompt there, then re-render at 720p or 1080p.

For a direct comparison see [Wan 3.0 vs Wan 2.6](https://aivd.ai/compare/wan-3-0-vs-wan-2-6).

## Moving from Wan 2.2 on your own GPU to aivd

| On your own machine (Wan 2.2) | On aivd (Wan 2.6 / 3.0) |
| --- | --- |
| You install the model and its dependencies | Nothing to install; runs in the browser |
| Cost is your hardware and time | Cost is credits, shown before each run |
| You set resolution, frame count and steps yourself | You pick length and resolution from a menu |
| No sound unless you add it in post | Wan 3.0 adds sound in the same run |
| Fine-tuning and custom pipelines are possible | Fixed models, no fine-tuning |

Your prompts move across unchanged. If you have a library of Wan 2.2 prompts, start by running them on Wan 3.0 at 480p, then add a sound line.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Keyword soup: "masterpiece, 8k, best quality, cinematic" | Replace with a light direction and one style phrase |
| Several actions in one clip | One main action per clip; cut clips together in editing |
| Conflicting camera moves | Pick one: push-in, pan, track or orbit |
| Asking for readable text | Add titles in your editor |
| Fast motion close to the lens | Slow the action or widen the shot to avoid distortion |

## FAQ

### Can I run Wan 2.2 on aivd?
No. aivd runs Wan 2.6 and Wan 3.0. Wan 2.2 is available as open weights on GitHub if you want to run it yourself.

### Do Wan 2.2 prompts work on Wan 3.0?
Yes. The six-part structure is the same. For Wan 3.0, add a short line describing the sound.

### How long should a Wan prompt be?
Three to five sentences, roughly 40 to 80 words, is enough to cover all six parts without contradicting yourself.

### What is the cheapest way to test Wan prompts on aivd?
Wan 3.0 at 480p: 35 credits for 2 seconds or 65 for 5 seconds. Packs start at US$4.9 for 375 credits. Google sign-up gives 30 free credits for 7 days, just short of the cheapest Wan clip.

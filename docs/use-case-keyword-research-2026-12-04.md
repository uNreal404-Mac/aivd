# aivd.ai 用途页 + 提示词库 + 预热模型页：选题调研（审计第 8 行，2026-12-04）

> 只做调研，没改代码。下面的数字全部来自本轮哥伦布（columbus）工具的真实调用结果。哥伦布的关键词数据是 **2026-10 月快照**；趋势数据截至 2026-12-04。

## 0. 先说清楚：数据口径和缺口

- **哥飞工具箱（webcafe）没能用**：第一次调用（`load_guide keyword`，2 积分）就被拒了，原因是“积分余额不足，当前可用 0”，这次没有扣费。按工具规定我停止调用，没有换别的接口重试。所以：
  - **表里没有“哥飞版 KD”**。表里的 KD 是**哥伦布 KD（0–100）**，跟哥飞版 KD 不是一个口径，不能拿来直接比大小。
  - 搜索量是哥伦布的数字，不是 Google Ads 关键字规划师口径（`keyword_volume`）。
  - 本次花掉的 webcafe 积分：**0**。
- 哥伦布的词库只收录“被它跟踪的 AI 站在做的词”。**explainer（讲解视频）、real estate（房产）、TikTok/Shorts 创作类、commercial（广告片）在库里都查不到**。查不到不等于没人搜，只是这次没法给出数字。
- 同一个词在两个接口里的搜索量对不上：`list_keywords` 给的是全球汇总数，`get_keyword_sites` / 竞品站点出词给的是另一套口径（例如 `hotel lobby ai video`：60,337 对 8,580）。表里两个数都列出来了。
- **负责人充值 webcafe 之后要补做的**：给表里前 6 个词跑 `keyword_difficulty`（哥飞版 KD）+ `keyword_volume`，预计花 2×6 + 约 5 = 约 17 积分。

## 1. 推荐先做的 5 个用途页（按优先级排）

| # | 主关键词 | 搜索量（哥伦布） | 哥伦布 KD | 意图 | 建议 URL | 为什么选它 |
|---|---|---|---|---|---|---|
| 1 | hotel lobby ai video | 60,337（站点口径 8,580） | **9** | 信息 + 商业 | `/templates/hotel-lobby-ai-video` | 难度最低、量最大。同族词：`hotel lobby ai video generator` 22,002 / KD 1；`hotel lobby ai` 49,820（aireel.net 第一大流量词）。aireel.net（DR 43，2026-10 月访问 100 万）、renoise.ai（2026-03 注册，访问 37 万）都靠这类模板页拿流量。**这是梗（meme）类词，热度可能会退，要尽快上线。** |
| 2 | product photo to ads | 68,989（站点口径 28,220） | 36 | 商业 + 交易 | `/use-cases/product-ads` | 量大，KD 低于 40。在做这个词的都是新小站：vidpexai.com（2026-01 注册，访问 24.3 万，环比 +101%）、adsmaker.ai、adconvert.org。没有大站把持。aivd 的 Kling 4.0 参考图 / Seedance 2.5 刚好能用。 |
| 3 | ai ugc（+ ai ugc video generator） | 10,950 / 3,120 | 45 / **33** | 商业 + 交易 | `/use-cases/ugc-ads` | CPC 很高（8.48 / 17.33 美元），说明来的是愿意付钱的人。SERP 第 1 名 createugc.ai 只有 DR 23；creatify.ai 用的就是 `/use-cases/ugc` 这种 URL 结构，可以印证我们的做法。同族词：`ugc videos` 8,500 / KD 53。 |
| 4 | ai anime generator | 11,445 | 64 | 商业 + 交易 | `/use-cases/anime-video` | 难度偏高（`ai anime` 7,950 / KD 82），但需求稳定，而且 Midjourney 的 Niji 8 刚在 2026-11-24 发布，能带一波搜索。主打“动漫图片转视频”这个角度，避开纯图片生成器的竞争。 |
| 5 | ai avatar video generator | 5,926 | 55 | 商业 + 交易 | `/use-cases/ai-avatar-video` | 中等难度。aivd 有 Veo 3.1 / Seedance 2.5 / Grok Imagine 1.5 这几个带同步声音的模型，可以做“会说话的人物 / 口播”。**动手前先确认现有模型能不能稳定对口型**，做不到就换成第 6 名。 |

**候补和不建议先做的：**

| 关键词 | 搜索量 | 哥伦布 KD | 结论 |
|---|---|---|---|
| image to video free / image to video generator | 23,650 / 10,765 | 39 / 44 | 这是工具词，不是用途词。应该交给 `/ai/video` 工具页或者图生视频落地页去接，不建用途页。 |
| ai music video generator / ai music video | 8,130 / 10,157 | 79 / 77 | 太难，先放着。等 Suno V6 + 视频模型能串成一条流程时再做。 |
| migos ai video / migos ai video generator | 32,035 / 10,033 | 1 / 0 | 难度几乎为零，但这是**真实艺人的肖像**（Migos 是一个说唱组合），有肖像权和平台政策风险。在做这个词的都是 2026-09 底新注册的站（migosai.com、migosaivideo.com）。**要不要做由负责人定，我不建议做。** |
| flex aura ai video / no scrubs ai video | 趋势词，无搜索量 | — | 2026-11 下旬冒出来的梗，曲线形状是 choppy（忽高忽低），先观察。 |
| explainer / real estate / TikTok 创作 | 查不到 | — | 哥伦布库里没有。等 webcafe 充值后用 `keyword_ideas` 补查。 |

### 每页的示例提示词（可一键套用，英文是给工作室用的原文）

**1. `/templates/hotel-lobby-ai-video`**（用 9:16，带同步声音的模型优先，比如 Veo 3.1 / Seedance 2.5）
1. `A grand 1920s hotel lobby with marble floors and a crystal chandelier; a bellhop pushes a brass luggage cart toward the camera, soft jazz in the background, slow dolly-in, warm golden light, 9:16.`
2. `A modern minimalist hotel lobby at night, a guest in a long coat walks to the reception desk, reflections on polished concrete, handheld follow shot, ambient lounge music.`
3. `An overgrown abandoned hotel lobby reclaimed by plants, sunlight through broken skylights, dust in the beams, slow crane down, eerie quiet.`
4. `A cozy alpine ski-lodge hotel lobby, fireplace crackling, snow falling outside tall windows, camera glides past leather armchairs, cinematic.`
5. `A neon cyberpunk capsule-hotel lobby, robot concierge bows to the camera, rain streaks on glass doors, smooth orbit shot.`

**2. `/use-cases/product-ads`**（上传产品图做参考图，用 Kling 4.0 参考图 / Seedance 2.5）
1. `The product from the reference image rotates slowly on a glossy black pedestal, rim light sweeps across it, droplets of water fall in slow motion, premium commercial look, 5s.`
2. `Place the product on a sunlit marble kitchen counter, a hand reaches in and picks it up, shallow depth of field, bright lifestyle ad style, 9:16.`
3. `The product floats in mid-air while colorful paint splashes explode around it in slow motion, studio lighting, high-energy social ad.`
4. `Unboxing shot: the box lid lifts and the product rises out with soft light spilling from inside, clean white background, satisfying ASMR-style sound.`
5. `Outdoor adventure ad: the product sits on a rock by a mountain lake at sunrise, camera pushes in from wide to close-up, epic orchestral swell.`

**3. `/use-cases/ugc-ads`**（9:16，手持镜头感，带声音的模型）
1. `A young woman in a bright bedroom holds the product up to a phone camera and talks excitedly about it, natural window light, handheld selfie framing, casual UGC style, 9:16.`
2. `A man in his car parked at sunset reviews the product to the camera, slight handheld shake, authentic testimonial tone.`
3. `Get-ready-with-me style: a creator at a vanity mirror applies the product, quick cuts, upbeat voice, ring-light glow.`
4. `A friend hands the product to another person on a couch, both react with genuine surprise, phone-shot look, living-room ambience.`

**4. `/use-cases/anime-video`**（支持上传动漫图做首帧）
1. `Anime style: a schoolgirl stands on a rooftop at sunset, wind lifts her hair and scarf, cherry blossom petals drift past, camera slowly orbits, Studio-quality cel shading.`
2. `Anime action scene: a swordsman dashes through a bamboo forest, speed lines, leaves slicing in the air, dynamic tracking shot.`
3. `Cozy anime slice-of-life: a cat sleeps by a rainy window in a small apartment, steam rising from a cup of tea, gentle push-in, lo-fi mood.`
4. `Animate the uploaded anime illustration: subtle breathing, blinking, hair swaying in the breeze, background clouds drifting, loopable.`

**5. `/use-cases/ai-avatar-video`**
1. `A friendly presenter in a bright studio looks into the camera and says: "Here are three tips to save time every morning." Medium shot, natural gestures, clean background.`
2. `A 3D stylized cartoon avatar waves and introduces a new app feature with an upbeat voice, colorful flat background, 9:16.`
3. `A news-anchor style avatar at a desk delivers a 10-second product update, calm professional tone, subtle camera push-in.`

## 2. 提示词库选题（`/prompts/<topic>`，也可以放在 `/templates` 下面）

| 选题 | 搜索量（哥伦布） | 哥伦布 KD | 意图 | 建议 URL | 对应 aivd 模型 |
|---|---|---|---|---|---|
| 1980s photo prompt | 104,002 | **3** | 信息 | `/prompts/1980s-photo` | Nano Banana 2.1 / Pro、GPT Image 2.6（图片）。2026-09 首次出现，是新词 |
| character sheet prompt | 7,680 | **4** | 信息 | `/prompts/character-sheet` | 图片模型出角色设定图，再接 Kling 4.0 参考图生视频，保持角色一致 |
| json prompt | 7,728 | **4** | 信息 | `/prompts/json-video-prompt` | Veo 3.1 / Seedance 2.5 结构化镜头提示词 |
| nano banana prompts | 6,120 | 35 | 信息 + 商业 | `/prompts/nano-banana` | Nano Banana 2.1 / Pro（站内已有） |
| ai video prompt | 3,230 | 65 | 信息 + 交易 | `/prompts`（汇总页） | 全部视频模型 |
| image to video prompt | 1,023 | 47 | 信息 | `/prompts/image-to-video` | 全部图生视频模型 |
| prompt library | 23,660 | 46 | 信息 + 导航 | `/prompts` 汇总页的 title 里带上这个词 | — |

另外有一个工具型的机会：`video to prompt` 12,260 / KD 30，`video to prompt generator` 4,370 / KD 37。这需要单独开发一个工具，不在这次范围内，记作后续可选项。

## 3. 竞品在做什么（用途 / 模板类）

- **aireel.net**：DR 43，2026-10 月访问 1,004,060，自然搜索占 43%。哥伦布给它打的 SEO 打法标签是 `model_pages, programmatic_seo, tool_cluster, use_case_pages`。前 5 个流量词里有 4 个是 hotel lobby 系列（`hotel lobby ai` 49,820 等），还有一个是品牌词。说明**一个爆款模板页就能撑起一个百万访问的站**。
- 做 `hotel lobby ai video` 的站：aireel.net、renoise.ai（访问 37 万，环比 +36%）、supermaker.ai、affogato.ai、visiojoy.com。
- 做 `product photo to ads` 的站：vidpexai.com、pixelpanda.ai、imagetolayers.com、usemintly.com、adsmaker.ai、adconvert.org，全是 2025–2026 年注册的新站。
- `ai ugc` 的 SERP：createugc.ai（DR 23，第 1）、reddit、makeugc.ai（DR 58）、heygen `/avatars/ugc`、higgsfield `/ugc`、arcads `/features/ai-ugc-video`、creatify `/use-cases/ugc`。

## 4. 值得做预热页的 5 个视频模型（都还不在 aivd 的模型菜单里）

aivd 现有视频模型（`apps/video/src/lib/nav-models.ts`）：Veo 3.1、Wan 2.6、Seedance 2.5 / 2.5 Flash、Kling 4.0 / 4.0 Flash、Gemini Omni Flash 1.2、MiniMax H3、Wan 3.0、Grok Imagine / 1.5、HappyHorse 1.1。

| # | 模型 | 状态（哥伦布） | 搜索信号 | 建议 URL |
|---|---|---|---|---|
| 1 | **Seedance 3.0**（字节跳动） | 还没发布；趋势词 `seedance3ai` 2026-11-26 首次出现 | `seedance 3.0 release date` 8,873 / KD 63；`seedance 3.0` 8,290 / KD 60；`seedance 3` 7,214 / KD 72。CPC 5.78–7.95，很高 | `/models/seedance-3`（预热 + 上线提醒） |
| 2 | **Magi-2**（Higgsfield） | 趋势 new_burst，2026-11-25 首次出现，评分 80–83 | `magi 2 vs seedance 2.5` 对比需求在冒头（new_burst，72 分）。哥伦布词库里还没有搜索量 | `/models/magi-2` + 以后做 `/compare/magi-2-vs-seedance-2-5` |
| 3 | **PixVerse V6** | 2026-03-26 已发布 | 品牌词 `pixverse ai` 586,368 / KD 66；`pixverse` 295,510 / KD 71（偏导航意图，主要是找官网） | `/models/pixverse-v6` |
| 4 | **Vidu Q3**（含 Q3 Turbo / Mix） | 2026-02-10 到 04-13 陆续发布 | `vidu` 44,100 / KD 63；`vidu ai` 33,780 / KD 71 | `/models/vidu-q3` |
| 5 | **MiniMax H3 Max** | 2026-09-03 已发布（站内只有 H3） | 哥伦布没有单独的词；`hailuo ai` 187,430 / KD 79 是这个家族的品牌词 | `/models/minimax-h3-max` |

再往后观察：趋势词 `seedance 5.5`（11-18，可能是误拼或传闻）、`kandinsky video`、`heygen video 1`、`wan 2.3`，都是 new_burst / choppy，但还没有搜索量。PixVerse、Vidu、H3 Max 已经发布，如果 KIE 或上游能接，就直接做正式可索引页；接不了才用审计第 9 行说的 `preindex` 预热状态。

## 5. 给建页的下一个人

- 每页结构：H1 用主关键词 → 3–5 条可一键套用的提示词卡片（跳到 `/ai/video?model=…` 并自动填好提示词）→ 真实生成的样片 → FAQ → 内链到对应模型页。
- 模板改动集中在 `lib/home-templates.ts`；新路由 `/use-cases/[slug]` 和 `/prompts/[slug]`；`app/sitemap.ts`、`config/indexing-paths.ts` 各加最少的几行。
- 样片必须是真实生成的，不要用素材图。不要用真实艺人或品牌的名字（所以排除 migos）。

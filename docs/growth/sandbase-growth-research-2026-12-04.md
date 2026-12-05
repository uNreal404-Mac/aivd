# aivd.ai 增长调研：DataForSEO 关键词 + AI 搜索引用（GEO），2026-12-04

> 仓库存档说明：这是调研报告原文。原始 JSON（`sandbase-raw/`）不进仓库；第 1 节第 1、2、4、6、10 项的落地见对应 PR。

> 只做了调研，没改代码，也没提交。所有数字都来自本轮 SandBase → DataForSEO 的真实调用结果。原始 JSON 在 `docs/sandbase-raw/`（未提交；仓库是公开的，提交前要先决定要不要放进去）。
> 本轮花费 **$4.15**（预算 $15）。逐次费用见 `docs/sandbase-raw/spend.log`，汇总在第 6 节。

## 0. 结论先看

1. **aivd.ai 在 AI 回答里几乎不存在。** 34 条购买类提示词 × 4 家（ChatGPT / Claude / Gemini / Perplexity），一共 136 条回答，**aivd.ai 被提到 0 次、被引用 0 次**。只有直接问“aivd.ai 靠谱吗”时才被提到，而且 4 家里有 3 家把它跟荷兰情报局 AIVD（aivd.nl）搞混，ChatGPT 还反问是不是 aivid.ai / aivvid.ai。
2. **在 DataForSEO 的美国库里，aivd.ai 一个排名词都没有**（ranked_keywords 返回 0 条）。
3. **AI 回答引用最多的，是一批小的新站做的“事实型”页面**，不是大媒体：aliteq.com（10 次）、mage.space（9）、modellix.ai（8）、camclo3d.com（7）、seedance.tv（7）、fuser.studio（5）、melius.com（5）。它们的页面就是 aivd 已经有、或者很容易做出来的那类：“X 的价格”“A vs B”“带声音的视频生成器推荐”“Higgsfield 替代品”。说明**新站也能被引用**，关键看页面格式和更新时间。
4. **哥伦布给的搜索量明显偏高**。按 DataForSEO 美国数据：`hotel lobby ai video` 是 880（哥伦布 60,337），`1980s photo prompt` 美国只有 40（全球 33,100），`product photo to ads` 在美国库和全球 Google Ads 里都**没有数据**。原来的用途页优先级要调整（见 2.1）。

## 1. 按影响 / 工作量排的行动清单

| # | 行动 | 依据（真实数字） | 影响 | 工作量 |
|---|---|---|---|---|
| 1 | **把现有的对比页、替代页改成“能被引用”的格式**：页面最上面放一张事实表（每秒价格 / 时长 / 分辨率 / 带不带声音 / 能不能上传参考图），标注“核对日期”，再加 FAQ。先改 `/compare/veo-3-1-vs-kling-4-0`、`seedance-2-5-vs-kling-4-0`、`seedance-2-5-vs-veo-3-1`、`/alternatives/higgsfield`、`/alternatives/pollo-ai` | 这 5 条提示词的回答里，引用的全是做了同样格式的小站：fuser.studio、seedance.tv、jxp.com、scenastudio.io、wavespeed.ai、heygen.com/blog、fliki.ai/blog。aivd 已经有这些页面，但 0 次被引用 | 高 | 小（页面已有） |
| 2 | **新建“每个模型的价格”页**：`/models/veo-3-1/pricing`、`/models/seedance-2-5/pricing`、`/models/kling-4-0/pricing`，写清楚“在 aivd 上每秒 / 每条多少钱、和官方渠道的对比”，再加一个“每秒价格总表” | “cheapest way to use Veo 3.1”被引用的是 camclo3d.com/blog/veo-3-pricing（3 次）、modellix.ai/blog/veo-3-1-price（3 次）、toyboxai.io；“每秒多少钱”这一题引用 cloudzero.com、kling.ai。搜索量（美国）：`kling ai pricing` 1,300 / KD 12，`seedance 2.5 price` 390 / KD 12，`seedance pricing` 480 / KD 2，`veo 3.1 price` 320 / KD 58。aivd 的卖点正好是按次付费，这是最对口的一类页 | 高 | 小 |
| 3 | **去第三方目录站和榜单登记**（见第 4 节名单）。先做 aitoolsrecap.com（Perplexity 回答“aivd.ai 靠谱吗”时用的就是它的 aivd 条目，上面写着“还没有用户评价”）、Trustpilot、Product Hunt、AlternativeTo、G2 | Trustpilot 在品牌查询里被 2 家引用；g2.com 被引用 3 次；reddit.com 15 次（排第 2） | 高（品牌信任 + 消除和 aivd.nl 的混淆） | 小 |
| 4 | **做 `/about` 页和品牌说明**：第一句话就写“aivd.ai 是一个 AI 视频 / 图片生成平台，和荷兰情报局 AIVD 无关”，加上 Organization 结构化数据（sameAs 指向各个社媒和目录站的主页） | 4 家里 3 家回答“aivd.ai 靠谱吗”时提到了 AIVD 情报局；引用来源有 english.aivd.nl、bitsoffreedom.nl、zoominfo.com/c/the-aivd | 中高 | 极小 |
| 5 | **新建模型 / 品牌词落地页**（照 pollo.ai 的 `/m/<模型>` 做法），先做 aivd 已经接入的模型 | 竞品排名证据见 2.2 A 组：`grok imagine` 60,500 / KD 21（higgsfield 第 9）、`hailuo ai` 33,100 / KD 28（pollo 第 4）、`vidu ai` 18,100 / KD 17、`kling ai free` 2,900 / KD 15、`grok video` 4,400 / KD 8 | 高 | 中 |
| 6 | **把“图生视频”工具页扩成一组同义词页**，或者在一个页面里把这些说法都覆盖到 | aireel.net 一个 `/image-to-video` 页面排名的词：`images to video` 27,100 / KD 35、`image to video ai free unlimited` 8,100 / KD 22、`turn photo into video` 3,600 / KD 34、`free image to video` 3,600 / KD 30 | 中高 | 小 |
| 7 | **“特效 / 模板”页**：zoom to earth、bullet time、hotel lobby | `zoom in on earth` 74,000 / KD 1（higgsfield 第 4）、`bullet time` 3,600 / KD 10（higgsfield 第 3）、`hotel lobby ai` 2,900 / KD 17（aireel 第 17） | 中高 | 中（要配真实样片） |
| 8 | **用途页**，按新数据重新排序：AI 网红 / 数字人、UGC 广告、动漫、动画 | `ai influencer generator` 90,500 / KD 25（higgsfield 第 3）；`ugc videos` 2,400 / KD 1（CPC $16.39）；`ai ugc` 1,900 / KD 37（CPC $16.32）；`anime ai generator` 2,900 / KD 37；`ai animation` 6,600 / KD 28 | 中 | 中 |
| 9 | **争取被经常引用的榜单文章收录**（发邮件、提交工具）：zapier.com/blog/best-ai-video-generator、heygen.com/blog 的榜单、aliteq.com、mage.space、melius.com、fuser.studio | 见 4.2 | 中 | 中（看对方回不回） |
| 10 | **中文页面写同样的事实表**，并且在中文页标题里同时带“可灵 / Kling”“即梦 / Seedance” | 中文提示词的回答引用的是 ir.kuaishou.com、seed.bytedance.com、apps.apple.com 这些官方来源，**没有引用任何中文对比站**，说明这块还是空的 | 中 | 小 |

## 2. SEO：关键词数据核对和缺口

### 2.1 原调研里的词，用 DataForSEO 重新核对

美国 = DataForSEO Labs（location 2840，有 KD 0–100）；全球 = Google Ads search_volume（不填地区）。KD 是 DataForSEO 的口径，跟哥伦布、哥飞的 KD 都不一样。

| 关键词 | 美国量 | 美国 KD | 美国 CPC | 全球量 | 哥伦布原值 | 结论 |
|---|---|---|---|---|---|---|
| hotel lobby ai video | 880 | — | $6.25 | 1,600 | 60,337 / KD 9 | 量比哥伦布小很多，但 KD 低，仍然值得做一个模板页 |
| hotel lobby ai | 2,900 | 17 | $6.58 | 5,400 | 49,820 | 同上 |
| hotel lobby ai video generator | — | — | — | 590 | 22,002 | |
| product photo to ads | 无数据 | — | — | 无数据 | 68,989 / KD 36 | **两个库都查不到**，不要用这个词当页面主词 |
| ai product video generator | 260 | 33 | $18.99 | 1,300 | — | 产品广告页可以用这个当主词 |
| ai commercial generator | 590 | 21 | $26.42 | 880 | — | CPC 很高，产品广告页的副词 |
| ai ugc | 1,900 | 37 | $16.32 | 6,600 | 10,950 / KD 45 | 可以做 |
| ai ugc video generator | 390 | 23 | $18.96 | 1,900 | 3,120 / KD 33 | |
| ugc videos | 2,400 | **1** | $16.39 | 18,100 | 8,500 / KD 53 | 难度最低 |
| ai anime generator | 5,400 | 41 | $4.91 | 14,800 | 11,445 / KD 64 | 比哥伦布说的容易 |
| ai anime | 5,400 | 60 | $3.83 | 27,100 | 7,950 / KD 82 | |
| ai avatar video generator | 590 | 38 | $11.49 | 5,400 | 5,926 / KD 55 | |
| image to video free | 5,400 | 46 | $2.58 | 40,500 | 23,650 / KD 39 | |
| image to video generator | 3,600 | 48 | $4.39 | 18,100 | 10,765 / KD 44 | |
| ai music video generator | 8,100 | 58 | $9.72 | 18,100 | 8,130 / KD 79 | |
| ai music video | 2,900 | 38 | $8.70 | 6,600 | 10,157 / KD 77 | 比哥伦布说的容易 |
| migos ai video | — | — | — | 480 | 32,035 | 量很小，加上肖像权风险，放弃 |
| 1980s photo prompt | 40 | — | $1.52 | 33,100 | 104,002 / KD 3 | 主要是美国以外的流量 |
| character sheet prompt | 90 | 0 | $7.07 | 1,900 | 7,680 / KD 4 | |
| json prompt | 720 | 2 | $12.39 | 9,900 | 7,728 / KD 4 | 可以做 |
| nano banana prompts | 1,900 | 25 | $3.92 | 60,500 | 6,120 / KD 35 | **提示词库里最值得先做的** |
| ai video prompt | 720 | **0** | $4.60 | 18,100 | 3,230 / KD 65 | 比哥伦布说的容易得多 |
| ai video prompt generator | 480 | 49 | $5.18 | 5,400 | — | |
| image to video prompt | 170 | 37 | $2.27 | 1,900 | 1,023 / KD 47 | |
| prompt library | 1,600 | 38 | $4.54 | 18,100 | 23,660 / KD 46 | |
| video to prompt | 1,300 | **2** | $2.00 | 22,200 | 12,260 / KD 30 | 做一个小工具值得 |
| video to prompt generator | 480 | 5 | $2.42 | 9,900 | 4,370 / KD 37 | |
| seedance 3.0 | 720 | 37 | $8.38 | 3,600 | 8,290 / KD 60 | 预热页 |
| seedance 3.0 release date | 90 | 3 | $32.34 | 390 | 8,873 | |
| pixverse ai | 49,500 | 28 | $1.69 | 1,220,000 | 586,368 / KD 66 | |
| vidu ai | 18,100 | **17** | $2.89 | 165,000 | 33,780 / KD 71 | 比哥伦布说的容易得多 |
| hailuo ai | 33,100 | 28 | $4.87 | 823,000 | 187,430 / KD 79 | 同上 |
| seedance 2.5 | 18,100 | 68 | $13.50 | 165,000 | — | |
| veo 3.1 | 14,800 | 70 | $11.46 | 165,000 | — | |
| kling 4.0 | 880 | 37 | $6.55 | 4,400 | — | |
| ai video generator | 246,000 | 65 | $6.05 | 1,500,000 | — | |
| best ai video generator | 22,200 | 35 | $12.72 | — | — | KD 只有 35，可以做一篇榜单页 |
| ai video generator with sound | 170 | 45 | $4.06 | 480 | — | 量小，但它是 AI 回答里的主问题之一 |
| higgsfield alternative(s) | 480 | 0 | $7.42 | 3,600 | — | 已经有页面，改格式 |
| higgsfield ai pricing | 3,600 | **7** | $1.91 | — | — | 可以写在替代页里，或者单独做一个“Higgsfield 价格对比”页 |
| pollo ai alternative | — | — | — | 480 | — | |
| seedance vs kling / kling vs seedance | 210 / 170 | 0 | $8.84 / $6.32 | — | — | 已有对比页 |
| kling ai free | 2,900 | 15 | $6.34 | — | — | |
| veo 3.1 free | 590 | 21 | $5.39 | — | — | |
| seedance free | 720 | 16 | $4.10 | — | — | |
| kling api | 590 | 21 | $10.46 | — | — | 有没有对外 API 是产品决定 |

### 2.2 竞品排名词缺口（美国，搜索量 > 500，KD < 40，竞品排在前 20，去掉了竞品自己的品牌词）

拉的是 higgsfield.ai（符合条件的词 392 个）、pollo.ai（452 个）、aireel.net（135 个；第 3 个竞品选它，因为原调研说它月访问约 100 万，而且主要靠模板页拿流量）。aivd.ai 本身 0 个排名词，所以下面全都是缺口。成人 / 无审查类、影视剧名、手相这类和 aivd 不相关的词已经去掉。

**A. 模型 / 平台品牌词页面**（pollo 用 `/m/<模型>`，higgsfield 用 `/<模型>`）
| 关键词 | 量 | KD | 谁在排 |
|---|---|---|---|
| kling ai | 135,000 | 35 | pollo #6 `/m/kling-ai`，higgsfield #16 |
| grok imagine | 60,500 | 21 | higgsfield #9 `/grok-imagine` |
| pixverse ai / pixverse | 49,500 | 28 / 20 | pollo #4 `/m/pixverse-ai` |
| hailuo ai | 33,100 | 28 | pollo #4 `/m/hailuo-ai` |
| vidu ai | 18,100 | 17 | pollo #7 `/m/vidu-ai` |
| wan 2.2 / wan ai | 14,800 / 9,900 | 26 / 36 | higgsfield #15 / #9 |
| seedance 2 free / seedance 2.0 free | 12,100 | 17 / 8 | pollo #17 / #19 `/m/seedance-2-0` |
| kling 3.0 | 9,900 | 27 | higgsfield #4 |
| sora 2 ai video generator | 8,100 | 35 | higgsfield #11（Sora 已经停服，不建议做） |
| runway gen 3 | 8,100 | 11 | pollo #13 |
| grok video / grok videos | 4,400 | 8 / 14 | higgsfield #9 |
| grok imagine spicy mode | 1,300 | 0 | aireel #11（成人方向，不建议做） |

→ 页面建议：aivd 已经有 `/models/*`。给已经接入的模型（Grok Imagine、Kling、Seedance、Wan、MiniMax/Hailuo）在标题和 H1 里加上品牌词的叫法（例如“Grok Imagine Video — Free Trial & Price”），再给没接入、但量大的（PixVerse、Vidu）做“替代 / 对比”页，不要冒充官方页面。

**B. 竞品工具测评 / 替代页**（pollo 的 `/m/` 和 `/hub/*-review`）
`d id` 201,000 / KD 34，`akool` 22,200 / 19，`dreamina ai` 14,800 / 22，`hedra.ai` 9,900 / 19，`magic hour ai` 9,900 / 0，`arcads.ai` 5,400 / 26，`chatgpt video generator` 5,400 / 22，`runway ai video generator` 14,800 / 30，`pika labs` 18,100 / 20。
→ 页面建议：扩 `/alternatives/*`，先做 arcads（UGC 方向）、dreamina、hedra、magic hour。

**C. 图生视频同义词**（aireel `/image-to-video`）：`images to video` 27,100 / 35，`image to video ai free unlimited` 8,100 / 22，`free image to video` 3,600 / 30，`turn photo into video` 3,600 / 34，`turn picture into video` 3,600 / 35，`make pics into videos` 3,600 / 34，`image to video ai generator` 3,600 / 34，`free ai video generator from image` 2,400 / 37，`best image to video ai free` 1,300 / 27。
→ 页面建议：加强 aivd 现有的 image-to-video 工具页（标题、H2 用这些说法），另外做一个 `/image-to-video/free` 页（前提是免费积分够生成一条视频，见增长诊断第 2 项）。

**D. 特效 / 模板**：`zoom in on earth` 74,000 / 1，`zoom to earth` 74,000 / 13，`bullet time` 3,600 / 10，`different angle` 4,400 / 20，`hotel lobby ai` 2,900 / 17，`ai kiss video` 1,000 / 27。
→ 页面建议：`/templates/earth-zoom`、`/templates/bullet-time`、`/templates/hotel-lobby-ai-video`，每页放真实样片 + 一键套用的提示词。

**E. 用途**：`ai influencer generator` 90,500 / 25（higgsfield #3），`ai influencer` 60,500 / 33（higgsfield #1），`ai animation` 6,600 / 28，`ai avatars` 4,400 / 38，`ai movie maker` 2,900 / 21，`anime ai generator` 2,900 / 37。
→ 页面建议：`/use-cases/ai-influencer`（角色一致性 + 参考图），`/use-cases/anime-video`，`/use-cases/ugc-ads`。

**F. aivd 没有的工具（要不要做是产品决定，这里只列数字）**：`face swap video` 14,800 / 23，`video upscaler` 9,900 / 34，`ai voice cloning` 6,600 / 20，`ai headshot generator` 18,100 / 38，`color grading` 9,900 / 23。

## 3. GEO：35 条提示词 × 4 家 AI 的结果

设置：ChatGPT（gpt-5-mini，联网）、Claude（claude-haiku-4-5，联网）、Gemini（gemini-3-flash-preview，联网）、Perplexity（sonar）。140 条回答全部成功。每条回答的品牌、引用域名、摘要在 `sandbase-raw/geo_summary.json`，原始回答在 `sandbase-raw/geo/<厂商>_<序号>.json`。

### 3.1 aivd.ai 的出现情况
- 购买类提示词（序号 0–28、30–34，共 136 条回答）：**被提到 0 次，被引用 0 次**。
- 序号 29“is aivd.ai legit”：4 家都提到了，但 ChatGPT 反问是不是 aivid.ai / aivvid.ai / aivd.nl；Claude 说“找不到 aivd.ai 本身的信息”；Gemini 主要在讲它和荷兰情报局不是一回事；Perplexity 说“是一个很新的 AI 视频服务，还没有用户评价”，依据是 aitoolsrecap.com/Product/aivd。

### 3.2 被推荐最多的品牌（在 140 条回答里出现的次数）
Kling 83，Veo / Flow 65，Runway 62，Seedance / Dreamina 61，HeyGen 45，Pika 38，Luma 27，Synthesia 23，CapCut 23，Hailuo / MiniMax 20，**Higgsfield 17**，Vidu 15，OpenArt 12，Wan 12，Kaiber 11，LTX 11，PixVerse 10，InVideo 9，Creatify 8，Arcads 6，**Pollo AI 5**。
像 aivd 这样的“多模型合集”平台里，被推荐的有 Higgsfield、OpenArt、Pollo、Krea、fal.ai，还有被引用的 pixara.ai、zemith.com。

### 3.3 被引用最多的域名（在多少条回答里被引用）
heygen.com 18，reddit.com 15，aliteq.com 10，dreamina.capcut.com 10，runway.com 9，openart.ai 9，youtube.com 9，mage.space 9，higgsfield.ai 8，modellix.ai 8，synthesia.io 7，zapier.com 7，camclo3d.com 7，kling.ai 7，media.io 7，seedance.tv 7，ltx.io 7，magichour.ai 7，fal.ai 7，renderforest.com 6。

被引用最多的具体页面：heygen.com/blog/best-ai-video-generators-tested-and-reviewed（4 次）；officialairanking.com 的 AI 视频生成器推荐榜、camclo3d.com/blog/veo-3-pricing、aliteq.com/best-ai-video-generator-with-audio、zapier.com/blog/best-ai-video-generator、modellix.ai/blog/veo-3-1-price、heygen.com/blog/higgsfield-alternatives、fliki.ai/blog/best-higgsfield-alternatives（各 3 次）。

### 3.4 每条提示词：推荐了谁、引用了谁（括号里是 4 家中出现的次数）

| # | 提示词 | 推荐的品牌 | 被引用的域名 |
|---|---|---|---|
| 0 | best AI video generator with sound | Kling 4, Veo 4, HeyGen 4, Runway 3 | runway.com, aliteq.com, melius.com, mage.space |
| 1 | best AI video generator in 2026 | Kling, Veo, Runway, HeyGen, Synthesia（各 4） | zapier.com 4, kompozy.io, curiousrefuge.com, heygen.com |
| 2 | cheapest way to use Veo 3.1 | Veo 4, Higgsfield 1 | camclo3d.com, modellix.ai, toyboxai.io, 8frame.co |
| 3 | cheapest way to use Seedance 2.5 | Seedance 3, CapCut 2 | reddit.com, aliteq.com, costperclip.com, camclo3d.com |
| 4 | Kling 4.0 without a subscription | Kling 4, Krea 2 | kling.ai 3, klingv4.com 2, krea.ai |
| 5 | Higgsfield alternative | Kling, Runway, Pika, OpenArt | ai-pirates.com, air.inc, alstudio.ai, cuty.ai |
| 6 | cheaper alternative to Higgsfield | Kling 4, Seedance 3, OpenArt 3 | openart.ai, reddit.com, ryandoser.com, shhots.ai |
| 7 | Pollo AI alternative | Runway 4, Pika 4, HeyGen 4, Kling 3 | reddit.com, brandgene.io, media.io |
| 8 | Kling 4.0 vs Seedance 2.5 | Kling 4, Seedance 4, Fuser 1 | fuser.studio 2, seedance.tv 2, blog.sandbase.ai, atlascloud.ai |
| 9 | Veo 3.1 vs Kling 4.0 | Kling 4, Veo 4 | scenastudio.io 2, wavespeed.ai 2, blog.google |
| 10 | Seedance 2.5 vs Veo 3.1 | Seedance 4, Veo 4 | jxp.com 2, seedance.tv 2, miraflow.ai 2, trezalabs.com 2 |
| 11 | AI UGC ad generator | HeyGen 3, Arcads 2, Creatify 2, MakeUGC 2 | gotolstoy.com 2, avastudio.com, morphic.com |
| 12 | UGC video ads for ecommerce | Arcads 4, Creatify 4, HeyGen 3, MakeUGC 3, Tagshop 3 | theinfluencer.ai 2, avocadoai.co |
| 13 | product photos → video ads | Runway 4, Pika 2, Kling 2 | avocadoai.co 2, shhots.ai |
| 14 | best image to video AI with audio | Kling 4, Veo 4, Runway 3 | ltx.io 2, openrouter.ai 2 |
| 15 | best free AI video generator no watermark | Pika 4, CapCut 3 | higgsfield.ai 2, renderforest.com 2 |
| 16 | pay as you go, no subscription | Kling, Seedance, Veo, Runway, Hailuo（各 2） | creativeclaw.co 3, maxvideoai.com 3, genmagic.co 2 |
| 17 | one platform with Veo, Kling and Seedance | Kling 4, Seedance 4, Veo 4, OpenArt 2 | pixara.ai 3, zemith.com 2, layer.ai 2 |
| 18 | best AI anime video generator | Kling 4, Seedance 4, PixVerse 3, Vidu 3 | ovideo.io 2, reddit.com 2, openart.ai 2 |
| 19 | AI avatar talking video with lip sync | HeyGen 4, Synthesia 3 | heygen.com 3, reddit.com 2 |
| 20 | best AI music video generator | Runway 4, Kling 3, Kaiber 3, Vidu 3 | aimusicpreneur.com 2, renderforest.com 2 |
| 21 | cost per second Veo vs Kling vs Seedance | Kling 4, Seedance 4, Veo 4 | cloudzero.com 2, kling.ai, seedance.film |
| 22 | text to video for Shorts / TikTok | Runway 4, Kling 3, Pika 3, CapCut 3 | revid.ai 2 |
| 23 | Grok Imagine video alternative | Veo 4, Pika 4, Runway 3 | officialairanking.com, itechguides.com |
| 24 | Wan 2.6 vs Seedance 2.5 | Seedance 4, Wan 4 | docs.byteplus.com, hkubs.hku.hk |
| 25 | realistic people | Kling 4, Veo 4, HeyGen 4 | aliteq.com 2, heygen.com 2, dreamina.capcut.com 2 |
| 26 | reference images, consistent characters | Runway 4, Kling 3, Seedance 3, Vidu 3 | melius.com 3 |
| 27 | Nano Banana Pro alternative | Midjourney 2 | picsart.com 3, otoy.studio 2 |
| 28 | hotel lobby AI video generator | Kling, Runway, Pika, Luma（各 2） | hotellobby.ai, makehotellobby.com, taptovideo.com |
| 29 | is aivd.ai legit | aivd.ai 4 | wikipedia 2, english.aivd.nl 2, linkedin 2, trustpilot 2 |
| 30 | 可灵 和 Seedance 哪个好 | Kling 4, Seedance 4 | ir.kuaishou.com, seed.bytedance.com, apps.apple.com |
| 31 | 最便宜的 Veo 3.1 使用方法 | Veo 4，fal / Replicate / Kie.ai 各 1 | camclo3d.com 2, costperclip.com |
| 32 | 有声音的 AI 视频生成器推荐 | Runway 3, Kling 3 | descript.com, docs.d-id.com |
| 33 | Higgsfield 替代品 | Kling 3, Runway 3, HeyGen 3 | aliteq.com, openart.ai, reddit.com |
| 34 | 国外 AI 视频网站 哪个性价比高 | Runway 4, Kling 3 | heygen.com 2, pexo.ai 2 |

## 4. GEO 计划

### 4.1 aivd.ai 上要新建或重写的页面（按可能被引用的程度排）

| 页面 | 对应的提示词 | 现在被谁引用 | 格式要求 |
|---|---|---|---|
| 重写 `/compare/veo-3-1-vs-kling-4-0`、`seedance-2-5-vs-kling-4-0`、`seedance-2-5-vs-veo-3-1` | #8 #9 #10 #30 | fuser.studio、seedance.tv、jxp.com、scenastudio.io、wavespeed.ai | 第一屏放结论（“选 A 如果…，选 B 如果…”）+ 参数表（时长、分辨率、声音、参考图数量、每秒价格）+ 同一个提示词的两段样片 + “核对日期 2026-12-xx” + FAQ |
| 新建 `/compare/wan-2-6-vs-seedance-2-5`（现在只有 wan-3-0 的） | #24 | docs.byteplus.com、hkubs.hku.hk，**还没有做对比页的站被引用** | 同上 |
| 新建模型价格页 + `/pricing/ai-video-cost-per-second` 总表（可以并进现有的 `/video-cost-calculator`） | #2 #3 #16 #21 #31 | camclo3d.com、modellix.ai、toyboxai.io、costperclip.com、cloudzero.com、creativeclaw.co、maxvideoai.com | 一张按模型的表：分辨率 × 时长 × 带不带声音 → 积分 → 美元；写清楚“没有订阅，也能按次买”；每个月更新，写上更新日期 |
| 重写 `/alternatives/higgsfield`、`/alternatives/pollo-ai` | #5 #6 #7 #33 | heygen.com/blog、fliki.ai/blog、ryandoser.com、shhots.ai、brandgene.io、media.io | 对比表（价格、包含哪些模型、有没有订阅、免费积分）+ “什么情况下选 aivd、什么情况下不选”+ FAQ。替代页之间相似度 0.60 的问题（增长诊断里提到的）要一起解决 |
| 新建 `/best/ai-video-generator-with-sound`（或者写进 `/guides`） | #0 #14 #32 | aliteq.com、melius.com、mage.space、runway.com、ltx.io | 榜单格式：每个模型一行（声音类型、时长、价格、最适合做什么），aivd 写成“在一个地方都能用”。`best ai video generator` 美国 22,200 / KD 35 |
| 新建 `/use-cases/ugc-ads` | #11 #12 | gotolstoy.com、theinfluencer.ai、avocadoai.co；推荐的是 Arcads / Creatify / MakeUGC | 要讲清楚和 Arcads 这类数字人工具的区别；放真实样片；写每条成本 |
| 新建“一个平台用 Veo / Kling / Seedance”的落地页（首页也可以加一段） | #17 | pixara.ai、zemith.com、layer.ai | 模型清单表 + 每个模型的价格 + “不用订阅”。这是 aivd 最核心的卖点，但现在被引用的都是别人 |
| `/about` + 品牌说明 | #29 | english.aivd.nl、wikipedia | 见第 1 节第 4 项 |
| 中文对比页（`/zh/compare/...`）加“可灵 vs 即梦 Seedance” | #30 #31 #34 | 只有官方来源 | 中文标题、中文 FAQ |

通用要求（从被引用页面的共同点看出来的）：标题里直接写问题原文；第一段就给答案；有表格；有具体价格数字和核对日期；页面能直接抓取（服务端渲染，不靠 JS 显示内容）；`llms.txt` 里列出这些页面。

### 4.2 要去登记、争取收录的第三方站（按被引用次数排）

| 类型 | 站点（括号里是被引用的回答数） | 做法 |
|---|---|---|
| 社区 | reddit.com（15）、youtube.com（9） | 在 r/aivideo 之类的版块发真实的对比测试（同一个提示词、不同模型），遵守版规，不要硬广；YouTube 发对比短视频 |
| 小站做的榜单 / 价格文章 | aliteq.com（10）、mage.space（9）、modellix.ai（8）、camclo3d.com（7）、seedance.tv（7）、fuser.studio（5）、melius.com（5）、ovideo.io（4）、8frame.co（4）、costperclip.com（3）、officialairanking.com（3）、itechguides.com（4） | 给作者发邮件，提供 aivd 的价格表和测试积分，请他们把 aivd 加进榜单 |
| 大站榜单 | zapier.com/blog/best-ai-video-generator（7）、heygen.com/blog（18，但它是竞品）、synthesia.io/post（7，竞品） | Zapier 那篇值得争取；竞品的博客争取不了，就做能和它比的页面 |
| 目录 / 评价站 | trustpilot.com、g2.com（3）、aitoolsrecap.com（aivd 已经有条目，但没有评价）、Product Hunt、AlternativeTo、There's An AI For That、Futurepedia、Toolify | 本周提交；邀请真实付费用户在 Trustpilot / G2 写评价（不要刷评价） |
| 合集 / 替代平台的博客 | openart.ai（9）、media.io（7）、magichour.ai（7）、fliki.ai（5）、brandgene.io、ryandoser.com、shhots.ai | 这些是 Higgsfield / Pollo 替代品榜单的来源，联系作者把 aivd 加进去 |

## 5. 数据口径和局限

- DataForSEO Labs 的美国数据有 KD，全球数据（Google Ads）没有 KD，只有 competition（LOW / MEDIUM / HIGH）。
- “竞品缺口”只拉了每个竞品按搜索量排前 100 的词（过滤条件：量 > 500、KD < 40、排名 ≤ 20、排除竞品自己的品牌词），不是全部词。
- LLM 接口返回的是 API 版本的回答，不一定和登录用户在网页版看到的一样。每条提示词只跑了 1 次，回答本身有随机性，次数可以看趋势，不能当精确数字。
- 品牌是用正则从回答文本里识别的；“Veo”这一组也包含了 Google Flow 和 Gemini Omni。Gemini 的引用地址是 Google 的跳转链接，域名取的是引用标题。
- 序号 29 是品牌查询，统计“推荐了谁”的时候没算进去。但 3.2 的总次数里包括了提示词本身就带品牌名的情况（例如 Higgsfield 17 次里，有 12 次来自 3 条问“Higgsfield 替代品”的提示词；Pollo 5 次里有 4 次来自问“Pollo 替代品”的那条）。
- **余额说明**：开始时余额 $158.76，结束时 $92.96，但其中只有 $4.15 是本轮花的（每次运行都用 `runs get` 核对过）。其余的应该是同一个 SandBase 账号下别的会话在用，建议负责人去看一下。

## 6. 费用（每次调用的明细在 `sandbase-raw/spend.log`）

| 项目 | 次数 | 美元 |
|---|---|---|
| Labs keyword_overview（美国） | 2 | 0.0341 |
| Google Ads search_volume（全球） | 1 | 0.0900 |
| Labs ranked_keywords（aivd + 3 个竞品，higgsfield 跑了 2 次：第一次没加排名过滤） | 5 | 0.1080 |
| 测试模型名（每家 1 次） | 4 | 0.1308 |
| GEO：ChatGPT gpt-5-mini | 35 | 0.4883 |
| GEO：Claude haiku-4.5 | 35 | 0.7999 |
| GEO：Gemini 3 flash preview | 35 | 2.2891 |
| GEO：Perplexity sonar | 35 | 0.2092 |
| **合计** | 152 | **4.1493** |

模型名填错被拒绝的调用（gemini-2.5-flash、gemini-3-flash 等）没有生成运行，也没有扣费。

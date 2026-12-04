# Aivd.ai 跨模型交接手册（Single Source of Truth）

> **所有 AI 模型（Claude / Antigravity / Codex / DeepSeek / Grok）共享这份文件作为唯一交接台。**
> **安全红线**：本仓库 `uNreal404-Mac/aivd` 为**公开仓库**，严禁在本文件、提交、PR 或日志中写入任何密钥、Token、Webhook URL、邮箱名单或服务账号 JSON。

---

## 1. 正式站当前状态 & 部署 / 回退

| 项目 | 当前值 |
| --- | --- |
| 线上域名 | `https://aivd.ai`（`http://` 与 `www.` 均 301 跳转至根域） |
| 当前线上版本 | **r17**（Cloudflare Workers 版本 `8633ec7b`，含 PR #109 生成故障诊断） |
| 线上回退点 | **r16**（Cloudflare Workers 版本 `a6a7c791`；r15 为 `7856c576`，`macv-001` 分支与 `macv-001-r13` 标签仍保留 r13 源码） |
| 生产部署分支 | **`codex/featured-prod-20261204`**（保留年付按月发积分 `0009_credit_installments`；r17 发布后合入的 PR #110 尚未部署） |
| 主应用目录 | `apps/video/`（Next.js 16 + OpenNext on Cloudflare Workers + D1 + R2） |
| Cloudflare 资源 | Prod Worker: `aivd-prod` · Prod D1: `aivd-prod` · Preview Pages: `aivd-preview.pages.dev` |
| 上游模型供应商 | **SandBase**（主上游，余额约 $170+）；KIE 配置保留在代码中作备用参考 |
| 支付状态 | **Stripe 正式收款已开启**（`STRIPE_LIVE_MODE=true`、`NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED=true`，积分包 375/800/2600/9000 + 年付按月发积分） |

### 常用检查、部署与回退命令
```bash
# 1. 拉取最新代码
git fetch --all --prune && git pull --ff-only origin main

# 2. 本地验证（提交 PR 前必跑）
pnpm --dir apps/video typecheck
pnpm --dir apps/video pricing:check
pnpm --dir apps/video test

# 3. 正式站验收脚本（只读）
pnpm --dir apps/video check:site https://aivd.ai

# 4. 正式站部署（从生产分支合并 main；提交中的 wrangler.prod.jsonc 仍有占位值）
git checkout codex/prod-deploy-20261204 && git merge origin/main
# 构建前从当前 aivd-prod Worker 绑定恢复本地生产配置，并启用 keep_vars；不要提交真实配置或覆盖线上 Secret。
SKIP_ENV_VALIDATION=1 pnpm --dir apps/video cf:deploy:prod

# 5. Cloudflare 紧急回退（方式 A：Dashboard → Workers → aivd-prod → Deployments → Rollback 到 a6a7c791）
# 方式 B：CLI（需已登录 wrangler）
npx --prefix apps/video wrangler rollback --name aivd-prod
```

---

## 2. 数据看板与外链入口地图

| 数据 / 工具 | 位置 / 方式 | 说明 |
| --- | --- | --- |
| **网站增长后台（含 GSC）** | `https://aivd.ai/admin/growth` | 支持白名单 Google 账号直登（Worker Secret `ADMIN_GOOGLE_EMAILS`）；已接通 D1 + Google Search Console（Worker Secret `GSC_SERVICE_ACCOUNT_JSON`） |
| **飞书多维表格（每 10 分钟自动同步）** | `.github/workflows/feishu-table-sync.yml` | 同步表：每日数据、用户增长、获客数据、获客明细、访客明细、渠道汇总、外链进度、用户、生成记录、动态流水（及 GSC 搜索表现表，配好 Repo Secret 后自动开启） |
| **飞书日报 & 报错同步** | `.github/workflows/site-ops-report.yml` & `seo-geo-report.yml` | 定时推送运营日报、诊断建议、用户生成失败告警与 SEO/GEO 简报 |
| **外链库更新** | GitHub Secret `BACKLINKS_CSV` | 不要提交进公开仓库！更新命令：`gh secret set BACKLINKS_CSV < your-backlinks.csv` |
| **内部账号排除名单** | GitHub Secret `ANALYTICS_INTERNAL_EMAILS` | 逗号分隔邮箱，自动从飞书报表与看板中剔除团队测试流量 |
| **生产 D1 快捷只读查询** | `npx --prefix apps/video wrangler d1 execute aivd-prod --remote --json --command "..."` | 需本机已登录 wrangler |

---

## 3. 任务看板（随时保持更新）

### 🟡 卡在人工操作（仅项目负责人可点）
- [x] **把飞书应用机器人「老三」（署名 Grok Bot · AI视频项目专属机器人）拉进 `Aivd.ai` 项目群**：已于 2026-12-04 15:56 完成，群机器人增至 3 个（`老三`、`五条悟`、`象牙山老四`），积压版本公告 10 分钟内自动补发。
- [x] **配置 GitHub Secret `GSC_SERVICE_ACCOUNT_JSON`**：已于 2026-12-04 15:31 完成并在 15:46 飞书定时同步实测通过，自动建好「正式站·Google搜索」表（0 报错）。
- [ ] **真卡 Stripe 闭环测试（仅负责人/有卡测试员可操作）**：目前用户反馈暂时无法自测真卡，可在方便时或找海外测试员走通 1 笔 $4.9 闭环并退款。
- [ ] **开通邮箱登录（负责人自己配 Resend）**：在 Resend 验证发信域名（MX + SPF TXT + DKIM TXT，建议加 DMARC TXT，具体值以 Resend 控制台为准），然后 `npx --prefix apps/video wrangler secret put RESEND_API_KEY --name aivd-prod`；`RESEND_FROM` 必须是已验证域名下的地址（未配则同样 `secret put RESEND_FROM`）。两项都在时登录框自动出现邮箱登录（`/api/auth/providers` 运行时判断），没配时只显示 Google，不用重新部署。

### 🔵 待审 / 挂起 PR
- **PR #104**（`feat/conversion-funnel`）：转化漏斗补齐 + 注册赠送分档 + GA4 漏斗事件。Google 注册送 `GOOGLE_SIGNUP_GIFT_CREDITS`=30（正好够最便宜的 Gemini Omni Flash 1.2 · 3 秒 · 360p 一条，测试会在价格变化时报错），邮箱注册仍送 20；`sign_up` 事件带 provider/credits。`sign_up`、`generation_started`、`generation_succeeded`、`purchase_completed`（成功页，带 value/currency，按 session 去重）、`auth_failed` 在 gtag 已加载时同时发到 GA4，D1 照常记录。
- **PR #59**（`claude/project-thread-wvcc41`）：带标签 Issue 自动发飞书群公告。
- **PR #24**（`claude/project-thread-uq4j7q`）：后台数据分析补收入金额与上游毛利（基于早期 `admin001`，待视需要适配 `main`）。

### 🚀 下一步高优队列
1. **激活 24 小时未付费邮件召回（1 条命令）**：在 `aivd-prod` Worker 配好 `RESEND_API_KEY`（`RESEND_FROM` 已配），r11 内置的 `/api/v1/growth/signup-followup` 定时任务即刻自动开始发信召回。
2. **持续获客与外链冲首单**：GitHub 公开成本基准已迁至可公网 200 访问的 [`uNreal404-Mac/aivd`](https://github.com/uNreal404-Mac/aivd)（含 `README.md`、`docs/ai-video-pricing-benchmark.md` 与 `docs/video-model-costs.csv`；注：原 `CharlesHarry7` 账号被 GitHub 限流隐藏导致公网 404，不再用于外链）；AlternativeTo / Toolify 需本人在浏览器点过 Cloudflare 人机验证后提交；继续推进免费免验证 AI 目录提交、Reddit/X 实测横评与中腰部 AI 博主积分置换。
3. **真卡 Stripe 闭环测试（仅负责人/有卡测试员可操作）**：方便时走通 1 笔 $4.9 线上闭环并退款。

---

## 4. 多模型防撞车与交接纪律

1. **开工前**：先执行 `git fetch --all --prune && git pull --ff-only origin main`，读完本文件再动手。
2. **开发隔离**：所有改动必须从最新 `origin/main` 切新分支并提 PR，绝不直接 push 到 `main`；不覆盖其他模型未合并的 WIP 分支；**永远不要 `git add .` 或触碰本地未跟踪的 `color/` 目录**。
3. **验证再合并**：改动 `apps/video/` 时必须通过 `pnpm --dir apps/video typecheck` 与相关 `vitest` 用例；改动 `scripts/` 时运行对应 `node --test scripts/test-*.mjs`。
4. **收尾更新本文件**：每完成一个 PR、部署新版本或额度即将耗尽前，把最新进度、版本号和下一棒事项写回本文件并提交推送。

### 10 秒接棒口令（切换模型时直接复制粘贴）
```text
先 git pull origin main，阅读根目录 HANDOFF.md 了解当前线上状态、待办与规矩；
然后直接接手推进：【填写具体任务，或写“按高优队列第 1 项继续”】。
完成后同步更新 HANDOFF.md 并提 PR。
```

---

## 5. 最近交接日志

- **2026-12-05（Codex · 画布提交等待上限）**：核对用户 00:01 的图片任务实际于 00:02:22 成功，画布于 00:02:24 保存为完成，诊断代码没有屏蔽错误。画布提交请求新增 90 秒等待上限；超时或 5xx 后先按相同请求标识查询已有任务，查到则继续轮询，查不到则显示提交异常并允许沿用原请求重试，避免重复扣积分。待 PR 合入并发布正式站。
- **2026-12-04（Codex · r17 生成故障诊断）**：PR #109 已合入 `main` 并发布 **r17**（Cloudflare `8633ec7b`；回退点 r16 / `a6a7c791`）。图片/视频生成接口 5xx、画布与工作室提交失败写入生产 D1 `analytics_events`（`event_name='generation_diagnostic'`），按 `user_id`、时间和请求 UUID 查询；只记阶段、状态码、错误码、模型、Cloudflare Ray、客户端发生时间，不保存提示词或素材。浏览器断网时暂存报告，联网或再次生成时补发；增长漏斗排除该事件。PR CI、生产分支类型检查通过；线上健康和首页 HTTP 200，诊断接口未登录 HTTP 401，D1 可查询（上线时 0 条）。用户重试后核对事件与 `videos.idempotency_key`。PR #110 在本次发布后进入 `main`，不在 r17 内。
- **2026-12-04（Codex · r16 匿名请求鉴权短路）**：r15 上线验收时发现未登录生成、余额接口偶发 500，健康接口稳定。PR #106 已合入 `main` 并发布 **r16**（Cloudflare `a6a7c791`；回退点 r15 / `7856c576`）。`getAuthUser` 无凭证时直接返回未登录，保留 Cookie 和 Authorization 的会话校验。CI 与定向测试、类型检查通过；上线后健康接口 5/5、首页 3/3 为 HTTP 200，未登录余额和生成接口各 20/20 返回预期的 HTTP 401。
- **2026-12-04（Codex · r15 画布内容审核异常分类）**：PR #105 已合入 `main` 并从保留年付按月发积分的生产分支部署 **r15**（Cloudflare `7856c576`；回退点 r14 / `ac996358`），15 项 Secret 保留，首页中英文与健康接口 HTTP 200。审查确认内容审核发生在任务入库前；画布不再把审核服务 503 误报为“网络中断”，审核服务返回格式异常也不再误报用户参数错误。完整测试 135 文件 / 1434 项、类型检查和生产分支定向测试通过。
- **2026-12-04（Codex · r14 Featured on 框架）**：PR #101 合入 `main`，页脚加入配置驱动的「Featured on」徽章条，统一 54px 高度、横向滚动、图片懒加载，链接默认不加 `nofollow`。徽章配置位于 `apps/video/src/config/featured-on.ts`；当前列表为空，按负责人要求待合伙人提供正式图片和链接后再填入，线上不会显示空区块。已从生产分支合入最新 `main` 并部署 **r14**（Cloudflare `ac996358`；回退点 `r13` / `d869a2e1`），保留 15 项 Secret；首页中英文及健康接口均 HTTP 200。
- **2026-12-04（Codex · r13 后台权限）**：PR #99 合入 `main`，为生产后台账号增加独立的 `can_grant_super_account` 权限；生产 `ADMIN_DB` 已执行 `0002_super_account_grant_permission`，仅按负责人要求为指定账号开启此权限，账号本身仍为普通用户。已从含年付按月发积分的生产分支合入最新 `main` 并部署 **r13**（Cloudflare `d869a2e1`；回退点 `r12` / `19baefaa`），保留 15 项 Secret。CI 完整测试通过；线上健康接口和后台登录页 HTTP 200，未登录授权接口 HTTP 401。生产部署配置启用 `keep_vars`。
- **2026-12-04（Claude · 计算器可下载价格表）**：新增 `/video-model-costs.csv`（由计费配置实时生成，和 `/video-cost-calculator` 的对比表同源，预览环境返回 404），计算器页口径说明后加「下载这张表（CSV）」链接，便于外部文章引用；`docs/video-model-costs.csv` 是手工快照，以站内这份为准。待合并后部署并用 IndexNow 推送该地址。

- **2026-12-04（Antigravity / Gemini · 第五轮 · r12 上线 & 公开基准迁入主仓）**：排查发现 `CharlesHarry7` 账号被 GitHub 隐藏导致公网 404，已将 2026 AI 视频单条成本基准（`README.md`、`docs/ai-video-pricing-benchmark.md`、`docs/video-model-costs.csv`）直接迁入公网 200 可见的 `uNreal404-Mac/aivd` 主仓；合入 PR #66（防发版白屏自动恢复）与 PR #88（24 小时未付费新用户自动邮件召回，零迁移幂等防重）；发布正式站 **r12**（Cloudflare `19baefaa`，回退点 `r11` / `1707088e`，已完整包含 Codex 画布更新、Claude 12 个 `/guides/*` SEO 指南页、PR #66 与 PR #88）；向 IndexNow 推送全部 **94 条**正式站 URL（HTTP 200，含 `/guides/*` 与 `/video-cost-calculator`）；修复 `tests/motion-language.test.ts`（`video-cost-calculator.css` 切齐动效变量与字重，2/2 通过）。
- **2026-12-04（Codex · r11 画布与 Agent）**：`main` 提交 `fcce8a6`：画布视频结果新增复制为独立素材节点、按播放器当前进度截帧、拖入 `.txt` 建文本节点；Agent 提示词按图片/视频类型进入对应工作室。发布 **r11**（Cloudflare `1707088e`；回退点 `r10` / `2dcecff6`），站点检查 162 页 0 错误。
- **2026-12-04（Claude · SEO 指南页）**：新增「不订阅怎么用某模型」指南页 `/guides/<模型>-without-subscription`（每个在线视频模型一页，共 12 页，中英文），内容全部由模型与定价配置生成（`src/lib/model-guides.ts`），不写第三方价格；已进站点地图、`llms.txt`，模型页底部有入口（已随 r11/r12 上线并完成 IndexNow 推送）。
- **2026-12-04（Claude · SEO 对比页）**：按 Neon 关键词调研补 3 个模型对比页（`/compare/gemini-omni-flash-1-2-vs-veo-3-1`、`/compare/wan-3-0-vs-wan-2-6`、`/compare/gemini-omni-flash-1-2-vs-wan-3-0`），内容照旧由模型与定价配置生成；合并后需部署并用 IndexNow 推送这 3 个 URL。外链库在项目文件 `backlinks/library.csv`。
- **2026-12-04（Antigravity / Gemini · 第四轮 · r10 流量上线）**：合并 PR #84 并发布正式站 **r10**（Cloudflare `2dcecff6`，回退点 `r9` / `785cc14b`），上线免费免登录引流工具页 `/video-cost-calculator`（中英双语 + 实时单条美元成本对比表 + `SoftwareApplication` / `FAQPage` JSON-LD + Cloudflare 边缘缓存 + 全站页脚与 12 个模型对比页内链）；向 IndexNow 推送全部 82 条正式站 URL（HTTP 200），发布 r10 飞书版本公告，并产出含专属 UTM 的高权重目录提交、Reddit/X/IndieHackers 实测帖、AI 博主积分置换与 GitHub 开源对比表获客执行包。
- **2026-12-04（Antigravity / Gemini · 第三轮 · r9 上线）**：将 `main`（PR #76–#79）合入生产部署分支 `claude/project-thread-u7l654`（保留年付按月发积分 `0009_credit_installments`），部署正式站 **r9**（Cloudflare `785cc14b`，回退点 `r8` / `19e328b2`）；实测 13 个核心路由全 HTTP 200、`/robots.txt` 参数封堵与 `/pricing` 信任条生效；向 IndexNow 成功推送 78 条正式站 URL（HTTP 200），并在 `feishu-announce` 分支发布 r9 公告卡片。
- **2026-12-04（Antigravity / Gemini · 第二轮）**：合并 PR #78（补齐 5 个转化归因埋点 `paywall_hit` / `pricing_plan_clicked` / `auth_modal_opened` / `checkout_error` / `checkout_abandoned`，接入 `/admin/growth` 面板与飞书自动诊断）；整合 PR #50 与转化增强升级定价体系（积分包升级 `375 / 800 / 2,600 / 9,000`，年付重算保底毛利 ≥25%，用户价与上游解耦 + `pnpm pricing:check` 守底线，修复纯积分包模式隐藏 Stripe/退款信任条的 bug，新增未登录点击购买后自动续接结账 `?buy=`，明确 20 免费积分可试 3–4 张高清图）。
- **2026-12-04（Antigravity / Gemini · 第一轮）**：核对 Claude r6–r8 线上与仓库进度；合并 PR #76（建立跨模型交接台 `HANDOFF.md` / `CLAUDE.md` / `AGENTS.md`）、合并 PR #74（修飞书重名建表报错）、关闭过期 PR #67；新增飞书多维表格与 SEO/GEO 日报的 Google Search Console 同步（`scripts/gsc.mjs`），并在 `robots.txt` 封堵 `/ai/video?*` 与 `/ai/image?*` 爬虫参数浪费；产出 SandBase 成本毛利测算、全站埋点审计与增长分析报告。
- **2026-12-04（Claude）**：上线正式站 r6/r7/r8（Cloudflare `19e328b2`），合并 PR #68–#73、#75（后台 Google 登录、GSC 接入增长看板、飞书多维表格新增用户增长/访客明细/渠道汇总/外链进度、首页与定价页边缘缓存提速）。
- **2026-12-03（Antigravity / Gemini）**：合并 PR #63 / #64 / #65（解锁 `/image` 索引、压缩 WebP 省 864 KiB、新增 7 个 BoFu 对比/替代页、公共 SEO 路由边缘缓存、连接 SEO/GEO 日报至生产 D1），完成首轮全站 SEO/GEO 审计与 70 URL IndexNow 推送。

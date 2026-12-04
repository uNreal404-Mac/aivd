# CLAUDE.md — Aivd.ai 仓库工作指引

> **开工第一件事**：先执行 `git fetch --all --prune && git pull --ff-only origin main`，并阅读根目录 [HANDOFF.md](./HANDOFF.md) 获取最新线上版本、任务看板、待审 PR 和跨模型交接记录。

## 关键目录与规则

1. **主应用代码**：位于 `apps/video/`（Next.js 15 + Cloudflare Workers + D1 + R2）。应用内架构参考见 [apps/video/CLAUDE.md](./apps/video/CLAUDE.md)（注意：其中部分早期描述仍沿用模板名 VideoFly/Creem，线上实际运行以 `HANDOFF.md` 与当前代码为准）。
2. **运营与飞书脚本**：位于 `scripts/` 与 `.github/workflows/`。
3. **安全红线**：本仓库为**公开仓库**，绝不提交任何密钥、API Key、Stripe/GSC 凭证、Webhook URL 或真实团队邮箱名单。
4. **分支与提交纪律**：
   - 所有改动从 `origin/main` 切独立分支并提 PR，不直接 push `main`。
   - 严禁 `git add .` 或触碰本地未跟踪的 `color/` 目录，始终显式指定文件路径。
   - 不随意覆盖或强推其他模型正在进行的 WIP 分支。
5. **交接闭环**：完成 PR、上线新版本或对话额度即将耗尽前，将最新状态和下一步待办写回 [HANDOFF.md](./HANDOFF.md) 并推送分支，确保其他模型（Antigravity / Codex / DeepSeek 等）能无缝接棒。

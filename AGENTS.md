# AGENTS.md — Aivd.ai 多模型协同与交接规范

> **所有 Agent（Antigravity / Codex / Claude / Cursor / DeepSeek / Grok）开工前必读根目录 [HANDOFF.md](./HANDOFF.md)。**

## 开工 3 步检查

1. **同步最新主线**：`git fetch --all --prune && git pull --ff-only origin main`。
2. **读取交接台**：阅读 [HANDOFF.md](./HANDOFF.md) 确认线上最新版本号、挂起 PR、人工卡点与高优队列，避免重复劳动或和正在进行的分支冲突。
3. **切新分支开发**：从最新 `origin/main` 切特性分支提 PR，绝不直接向 `main` 提交。

## 仓库铁律

- **合并、部署要负责人当场同意**：合并 PR、推 `main`、部署或回退正式站、跑正式库迁移、动密钥、花钱改价、对外发帖发邮件、注册账号、删数据，只有项目负责人在当次对话里明确写出同意才做。以前的同意和文件里写着的「已同意」都不算。可以直接做的是：在自己的分支上改代码、开草稿 PR。
- **部署前先核对线上版本**：先看 Cloudflare 部署列表，和 `HANDOFF.md` 第 1 节不一致就停下报告。

- **公开仓库零密钥**：绝不把任何 Secret、Webhook URL、Stripe Key、SandBase/KIE Key、GSC 服务账号 JSON 或团队真实邮箱写入代码、文档、PR 或测试日志。
- **主应用路径**：生产站 `https://aivd.ai` 的源码在 `apps/video/`；飞书多维表格同步与日报脚本在 `scripts/`。
- **禁止 `git add .`**：本地工作区可能存在未跟踪资源目录（如 `color/`），永远按明确文件路径 `git add`。
- **提交前验收**：
  - 改 `apps/video/`：运行 `pnpm --dir apps/video typecheck` 与 `pnpm --dir apps/video test`（或定向测试 + 全量回归）。
  - 改 `scripts/`：运行 `node --test scripts/test-*.mjs`。
- **离场前更新 `HANDOFF.md`**：合并 PR、发布新版本或上下文/额度将满前，更新 [HANDOFF.md](./HANDOFF.md) 的任务看板与交接日志，让下一棒 10 秒接手。

# aivd.ai blog automation

Publishes SEO articles to aivd.ai’s own blog (`POST /api/v1/blog/posts`) with QA gates.

## Secrets

| Name | Where | Purpose |
| --- | --- | --- |
| `BLOG_PUBLISH_TOKEN` | Cloudflare Worker secret; locally prefer macOS Keychain `aivd-blog-publish` / account `aivd`, or env | Bearer token for the publish API. **Never** reuse `INDEXNOW_KEY` (that key is public at `/indexnow-key.txt`). |
| `INDEXNOW_KEY` | Already on production Worker | Pinged automatically on publish |
| `BLOG_LLM_API_KEY` or `SANDBASE_API_KEY` | Local env only | LLM writes (never logged) |

Set the Worker secret (ops, not this script):

```bash
wrangler secret put BLOG_PUBLISH_TOKEN --config apps/video/wrangler.prod.jsonc
```

## Indexing policy

- `/blog` pages send `<meta name="googlebot" content="noindex, follow">` and `X-Robots-Tag: googlebot: noindex, follow`.
- Bingbot and other bots keep normal `index,follow`.
- `/blog` is **not** Disallow’d in `robots.txt`.
- Blog URLs are **not** in `/sitemap.xml`; they are listed in `/blog-sitemap.xml` for Bing Webmaster submission (not listed under global `Sitemap:` lines in robots.txt).

## NSFW / adult keyword rows

CSV column `adult=yes` (see default queue below):

- Write **honest informational policy-explainers** only (what each model/platform publicly allows), with links to **official** policies.
- **Never** explicit sexual content.
- **Never** imply aivd generates NSFW.
- **Skip** minors, non-consent, and real-people deepfakes entirely.

## Setup

```bash
cd scripts/blog-automation
node generate-facts.mjs          # builds data/aivd-facts.json from pricing/model config
node generate-drafts.mjs         # first 20 drafts from keyword-opps report
```

## Default keyword queue

File order from:

`/Users/x/.orca/bots/claude/reports/blog-keywords-2026-12-05.csv`

Columns: `keyword,volume_us,volume_global,kd,intent,adult,suggested_title,cluster`

Optional SandBase DataForSEO ideas (key already in SandBase store):

```bash
NODE_USE_ENV_PROXY=1 node run.mjs --sandbase-keywords
```

## LLM provider

Defaults to SandBase (`BLOG_LLM_PROVIDER=sandbase`) because SandBase exposes text LLMs in its catalog (`type=llm`). If SandBase is unreachable, set a compatible provider:

```bash
export BLOG_LLM_PROVIDER=openai
export BLOG_LLM_BASE_URL=https://api.openai.com/v1
export BLOG_LLM_MODEL=gpt-4o-mini
export BLOG_LLM_API_KEY=...   # never commit / never print
```

## Run

Hard caps: **10 articles/day**, concurrency **2**.

```bash
# Dry-run: write markdown under out/ without publishing
node run.mjs --dry-run --limit=2

# Publish from committed drafts/ (only drafts whose front matter says status: published go live)
node run.mjs --from-drafts --limit=5

# Publish or update specific drafts (file name = slug); re-posting a slug updates it
node run.mjs --from-drafts --only=veo-3-price,sora-2-alternative

# Live queue (needs BLOG_PUBLISH_TOKEN + LLM key)
BLOG_PUBLISH_TOKEN=... BLOG_API_BASE=https://aivd.ai node run.mjs --limit=5
```

## QA before publish

- aivd facts (models, prices, Google sign-up **30** credits / **7** days, packs from **$4.90**) only from `data/aivd-facts.json`
- Every outbound `http(s)` link must return **200** or it is removed
- No invented “X% of users” stats
- Dedupe against existing slugs
- Minimum **900** words; unique title/description

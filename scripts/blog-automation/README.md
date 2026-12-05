# aivd.ai blog automation

Publishes to aivd.ai's own blog (`POST /api/v1/blog/posts`). Two kinds of post:

- **Data pages**: model x use case x intent (price, prompts, how-to, vs). The tables, limits and example prompts come from `data/registry.json`; the LLM writes only the text around them.
- **Articles**: one per keyword in the research CSVs.

## Run

```bash
export NODE_USE_ENV_PROXY=1
node run.mjs --dry-run --count=5 --out=/tmp/drafts   # write files, publish nothing
node run.mjs --count=100                             # publish, within today's ramp allowance
node indexnow.mjs --all                              # resend every blog URL to IndexNow
node run.mjs --from-drafts --only=veo-3-price        # publish a hand-edited drafts/ file
```

Options: `--type=mix|article|data`, `--max-usd=3`, `--concurrency=4`, `--csv=`, `--scale-csv=`, `--retry-rejected`.

Needs: the `sandbase` CLI signed in, and `BLOG_PUBLISH_TOKEN` (env, or macOS Keychain service `aivd-blog-publish`, account `aivd`). Never put either in a file here.

After a model or price change, refresh the facts and commit them (a test fails while they are stale):

```bash
cd ../../apps/video && pnpm blog:registry
```

## LLM and spend

SandBase `sandbase_google_gemini_2_5_flash_lite`: US$0.10 input / US$0.40 output per 1M tokens (2026-12-04). Override with `BLOG_LLM_MODEL` (its price must be in `lib/llm.mjs`). Caps: US$3 per run (`--max-usd`, never above 10) and US$10 per day. Each call is reserved against `~/.aivd-blog/spend.jsonl` before it is made.

## Ramp

`ramp.json`: 100 a day for 3 publishing days, 300 for 4, then 1000. Moving up needs a healthy Bing report. Add one entry after each check of Bing Webmaster Tools to `~/.aivd-blog/bing-health.json`:

```json
[{ "date": "2026-12-05", "indexedBlogPages": 40, "manualAction": false, "spamWarnings": false }]
```

Healthy means: two or more reports, the latest at most 3 days old, indexed blog pages higher than the one before, no flags. Otherwise the stage holds. A manual action or spam warning in the latest report stops publishing.

## Quality gate (a failed draft is rejected, never trimmed into shape)

- Credit figures, prices, resolutions, lengths, image limits, sound and start-image claims must match the registry. This is pattern matching: it does not prove every sentence true, so spot-check output.
- Less than 0.3 of a draft's 5-word shingles shared with any one existing post, and no repeated paragraph. Tables and quoted prompts are data and are not counted.
- Articles: at least 700 words of written text. Data pages: a data table.
- Every outbound link answers 200.
- Title, slug and description unused.
- No figure (credits, price, resolution, length, image count) or sentence more than twice on a page, and no near-identical paragraphs. Tables and quoted prompts are data and are not counted. The LLM is given no figures, and its repeats are cut before the draft is checked.
- Skipped outright: minors, non-consent, real-person likeness, moderation bypass.
- Adult-intent keywords become content-policy explainers, one per product or tool type.

A rejected draft gets one rewrite; its slug is then listed in `~/.aivd-blog/rejected.txt`.

## Indexing

`/blog` is `noindex` for Googlebot only. `/blog-sitemap.xml` is an index of `/blog-sitemaps/<n>.xml` (5,000 URLs each); submit the index in Bing Webmaster Tools. The runner sends new URLs to IndexNow from this machine, up to 10,000 per request, and keeps them queued if refused.

## State

`~/.aivd-blog/` (override: `BLOG_STATE_DIR`): spend ledger, ramp counts, published fingerprints, rejected slugs, IndexNow queue. Deleting it resets the caps; the fingerprints are rebuilt from the live sitemap.

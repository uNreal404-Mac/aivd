# Pre-launch model pages

A model that has been announced but cannot generate on aivd.ai yet can have a
public page at `/models/<slug>` (and `/zh/models/<slug>`) before launch. The
page is indexable and in the sitemap, says plainly that it cannot generate,
lists what is publicly known with a source for each point, and collects
"notify me at launch" emails. At launch the **same URL** becomes the normal
model page. Nothing about the URL changes.

## States

`LandingModel.state` in `src/lib/model-landing.ts`:

| State | Meaning | Indexed / in sitemap |
| --- | --- | --- |
| `live` | Can generate today. Normal model page. | yes |
| `preindex` | Announced, not generating. Pre-launch page. | yes |
| `soon` | Older or hidden page kept for old links. | no (noindex) |

A model is `preindex` when it has an entry in `src/lib/upcoming-models.ts` and
is not live. Live always wins over the entry.

## Add a pre-launch page

1. Add an entry to `UPCOMING_MODELS` in `src/lib/upcoming-models.ts`:
   - `slug` must equal `landingSlug(name)` (for "Foo Video 2" that is
     `foo-video-2`). It is the slug the live page will use.
   - `known`: only facts the maker or a reputable outlet has published, each
     with a `source` (label and URL). No guesses, no leaked specs.
   - `summary` must not say or imply the model can generate here.
2. Run the checks below, open a PR, deploy as usual. The page is in
   `/sitemap.xml` and linked from `/models` (under related links).
3. Submit it to IndexNow once deployed:

   ```bash
   INDEXNOW_KEY=<key> pnpm --dir apps/video seo:indexnow https://aivd.ai \
     --only=/models/<slug>,/zh/models/<slug>,/models
   ```

   The key is the same `INDEXNOW_KEY` the production Worker serves at
   `/indexnow-key.txt` (never commit it). Use `--dry-run` first to see the URLs.

## Flip a model to live

1. Make the model generate: add it to the catalogue / studio lineup as for any
   new model (`ai/kie-market.ts` or `lib/ai-video-studio.ts`, and the nav
   lineup in `lib/nav-models.ts` with the **same name**, so the slug stays the
   same). `isLive()` in `model-landing.ts` then returns true and the page is
   rendered by the normal `ModelLanding` component. The `UPCOMING_MODELS`
   entry is skipped from that moment.
2. Delete the entry from `UPCOMING_MODELS` (optional but tidy; it is ignored
   while the model is live).
3. Update `CONTENT_UPDATED.models` in `src/config/content-dates.ts` so
   `dateModified` and the sitemap `lastModified` move forward.
4. Optionally add hand-written copy in `lib/model-editorial.ts`.
5. Merge, deploy, then ping IndexNow so the changed page is recrawled (same
   command as above, same two URLs plus `/models`):

   ```bash
   INDEXNOW_KEY=<key> pnpm --dir apps/video seo:indexnow https://aivd.ai \
     --only=/models/<slug>,/zh/models/<slug>,/models
   ```

6. Email the people on the list (see below), then set `notified_at`.

Do not delete the page or change its slug at launch: it has been indexed and
collected links.

## Launch sign-ups

- Form on the page posts to `POST /api/v1/model-notify`
  (`{ email, slug, locale?, anonymousId? }`). Only models in the `preindex`
  state accept sign-ups; other slugs get 404.
- Rows go to the D1 table `model_launch_signups` (migration
  `0011_model_launch_signups.sql`): one row per email and model, email stored
  lower-cased. Repeat sign-ups are ignored without telling the visitor.
- A `notify_signup` row is written to `analytics_events` for each **new**
  sign-up (properties: `model`, `source: model_preindex`, `lang`, `country`,
  `device`...). It never contains the email address.
- No email is sent by this feature. When Resend is configured, send the
  launch email from a script that reads
  `SELECT email, locale FROM model_launch_signups WHERE model_slug = ? AND notified_at IS NULL`
  and sets `notified_at = unixepoch()` after each send.
- Abuse guards: same-origin check, per-IP rate limit, hidden honeypot field,
  strict body schema.

Read the list (needs a logged-in wrangler):

```bash
npx --prefix apps/video wrangler d1 execute aivd-prod --remote --json \
  --command "SELECT model_slug, COUNT(*) AS signups FROM model_launch_signups GROUP BY model_slug"
```

## Production migration

Apply `0011_model_launch_signups.sql` to the production D1 before (or with)
the deploy that contains this feature, or the sign-up endpoint returns 500.
`main` also carries `0010_featured_creations.sql` (PR #120) and
`0012_referrals.sql` (referral program). The production deploy branches carry
their own `0009_credit_installments.sql`, which is not on `main`; that is why
`main` skips 0009. D1 tracks applied migrations by file name, so each applies
independently. When merging into a production branch, keep every
`_journal.json` entry (0009, 0010, 0011, 0012).

```bash
# from apps/video, on the production branch, with a logged-in wrangler
npx wrangler d1 migrations list aivd-prod --remote --config wrangler.prod.jsonc   # should list 0010–0012 as pending when not yet applied
npx wrangler d1 migrations apply aivd-prod --remote --config wrangler.prod.jsonc
```

Preview DB: `pnpm --dir apps/video db:migrate`.

// Models that have been announced but cannot generate on aivd.ai yet.
//
// An entry here gives the model a public, indexable page at /models/<slug>
// (the "preindex" state): it says plainly that generation is not open, lists
// what is publicly known with a source for each point, and collects
// "tell me at launch" emails. See docs/upcoming-models.md for the launch flow.
//
// When the model goes live, the page keeps the same URL: add it to the nav
// lineup / catalogue (so it can generate) and it becomes the normal model
// page. The entry here can then be deleted; while it stays, `live` wins.
//
// Rules for entries:
//   * Only write what the vendor or a reputable outlet has published, and
//     link that source on the same fact. No guesses, no leaked specs.
//   * `slug` must equal landingSlug(name), the same slug the live page will
//     use, or the URL changes at launch.
import type { Bi } from "@/lib/home-showcase";
import type { NavModelKind } from "@/lib/nav-models";

export type UpcomingSource = { label: string; url: string };

export type UpcomingFact = {
  /** One published fact, e.g. "Supports 10-second clips". */
  fact: Bi;
  source: UpcomingSource;
};

export type UpcomingModel = {
  /** Same slug the live page will use: landingSlug(name). */
  slug: string;
  name: string;
  kind: NavModelKind;
  /** Who makes it, when known. */
  vendor?: string;
  /** Date of the announcement, YYYY-MM-DD. Shown on the page. */
  announced: string;
  /** Release timing as the vendor stated it, e.g. "Later this month". Omit when unknown. */
  expected?: Bi;
  /** One or two sentences on what the model is. Must not claim it can generate here. */
  summary: Bi;
  /** What is publicly known, each with its source. */
  known: UpcomingFact[];
};

export const UPCOMING_MODELS: UpcomingModel[] = [];

const BY_SLUG = new Map(UPCOMING_MODELS.map((model) => [model.slug, model]));

export function getUpcomingModel(slug: string): UpcomingModel | undefined {
  return BY_SLUG.get(slug);
}

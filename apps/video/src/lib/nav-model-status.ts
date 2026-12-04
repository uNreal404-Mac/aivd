// Which menu models are hidden or shown as "coming soon".
//
// The answer comes from the model catalogue (src/ai/kie-market.ts), but that
// file is large and the top nav is on every page. Importing it there made
// every page, the pricing page included, download the whole catalogue just to
// decide what the menu shows. So the two short lists are written out here,
// and tests/nav-models.test.ts fails if they stop matching the catalogue:
// when a model is added, removed or switched off there, update these too.

/** Menu models the upstream does not offer today: left out of the menus. */
export const NAV_HIDDEN_MODEL_IDS: ReadonlySet<string> = new Set(["suno-music", "suno-sounds", "suno-speech"]);

/** Menu models that are listed but cannot generate yet: tagged "coming soon". */
export const NAV_SOON_MODEL_IDS: ReadonlySet<string> = new Set<string>([]);

import { CONTENT_UPDATED } from "@/config/content-dates";
import { GOOGLE_SIGNUP_GIFT_CREDITS, NEW_USER_GIFT } from "@/config/pricing-user";
import { signupGiftSentence } from "@/lib/signup-gift";
import { siteConfig } from "@/config/site";
import { ALTERNATIVE_SLUGS, alternativePage } from "@/lib/alternative-pages";
import { comparePage, compareSlugs } from "@/lib/compare-pages";
import { featureCopy, type FeatureKind } from "@/lib/feature-pages";
import { helpArticles } from "@/lib/help-articles";
import { guideSlugs, modelGuide } from "@/lib/model-guides";
import { LANDING_MODELS, landingHref, landingPriceRows } from "@/lib/model-landing";
import { isNoIndexEnvironment } from "@/lib/indexing";
import { COST_PER_SECOND_PATH, costPerSecondPage, modelPricingPage, pricingHref, pricingPageSlugs } from "@/lib/model-pricing-pages";
import { packOffers, planOffers, usd } from "@/lib/pricing-offers";
import { subscriptionsEnabled } from "@/lib/subscriptions";

// Read the environment on each request: the preview site shares this build
// and must not hand AI crawlers a map of its pages.
export const dynamic = "force-dynamic";

/**
 * /llms.txt: a short, plain-text map of the site for AI assistants and
 * agents (llmstxt.org). Built from the same config as the pages, so its
 * prices and model list cannot drift from them. Preview (noindex) deploys
 * answer 404, like /indexnow-key.txt.
 */
export function GET() {
  if (isNoIndexEnvironment()) return new Response("Not Found", { status: 404 });
  const url = (path: string) => `${siteConfig.url}${path === "/" ? "" : path}`;
  const features: FeatureKind[] = ["text-to-video", "image-to-video", "reference-to-video", "audio"];
  const gift = NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0;
  const models = LANDING_MODELS.filter((model) => model.live).map((model) => {
    const first = landingPriceRows(model)[0];
    const price = first ? `: from ${first.credits} credits (${first.option.en}, about ${first.cost})` : "";
    return `- [${model.name}](${url(landingHref(model.slug))})${price}`;
  });

  const body = [
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.name} is a multi-model AI video generator: text to video, image to video and reference to video with Veo 3.1, Kling 4.0, Seedance 2.5 and other models on one credit balance, plus AI images and text to speech. The cost of each generation is shown before it starts, and failed generations are refunded.`,
    "",
    `${subscriptionsEnabled() ? `Plans start at ${usd(planOffers()[0].monthlyPriceUsd)} a month; credit packs without a subscription start at` : "Credits are sold as one-time packs with no subscription, starting at"} ${usd(Math.min(...packOffers().map((pack) => pack.priceUsd)))}.${gift ? ` ${signupGiftSentence(false)}` : ""} Prices and model details last updated ${CONTENT_UPDATED.models}. Every page is also available in Simplified Chinese under /zh.`,
    "",
    "## Why people use it",
    "",
    "- Many video models in one place (Veo 3.1, Kling 4.0, Seedance 2.5, Wan and more), one credit balance for all of them",
    ...(gift ? [`- ${GOOGLE_SIGNUP_GIFT_CREDITS} free credits when you sign up with Google (enough for one video), ${gift} with email; no card needed`] : []),
    `- Pay as you go: credit packs from ${usd(Math.min(...packOffers().map((pack) => pack.priceUsd)))} without a subscription${subscriptionsEnabled() ? ", or a monthly plan" : ""}`,
    "- The cost of every generation is shown before it starts; failed generations get their credits back automatically",
    "- Everything you generate can be used commercially, free credits included; anything made with purchased credits exports without a watermark",
    "",
    "## Tools",
    "",
    `- [AI video generator](${url("/")}): the homepage generator`,
    ...features.map((kind) => {
      const copy = featureCopy(kind, false);
      return `- [${copy.h1}](${url(`/${kind}`)}): ${copy.description}`;
    }),
    "",
    "## Models",
    "",
    `- [All Live AI Models](${url("/models")}): full directory of every live video, image and audio model with starting credits`,
    ...models,
    "",
    "## Comparisons",
    "",
    `- [All Model Comparisons](${url("/compare")}): side-by-side specs, sound and per-clip credit comparisons`,
    ...compareSlugs().flatMap((slug) => {
      const page = comparePage(slug, false);
      return page ? [`- [${page.h1}](${url(`/compare/${slug}`)}): ${page.description}`] : [];
    }),
    "",
    "## Alternatives",
    "",
    `- [All Platform Alternatives](${url("/alternatives")}): multi-model pay-as-you-go alternatives overview`,
    ...ALTERNATIVE_SLUGS.flatMap((slug) => {
      const page = alternativePage(slug, false);
      return page ? [`- [${page.competitor} Alternative](${url(`/alternatives/${slug}`)}): ${page.description}`] : [];
    }),
    "",
    "## Guides",
    "",
    `- [All AI model guides](${url("/guides")}): one directory for every no-subscription model guide`,
    ...guideSlugs().flatMap((slug) => {
      const guide = modelGuide(slug, false);
      return guide ? [`- [${guide.question}](${url(`/guides/${slug}`)}): ${guide.answer}`] : [];
    }),
    "",
    "## Help",
    "",
    ...helpArticles("en").map((article) => `- [${article.question}](${url(`/help/${article.slug}`)}): ${article.answer}`),
    "",
    "## Pricing and company",
    "",
    `- [Pricing](${url("/pricing")}): plans, credit packs and what each model costs`,
    `- [${costPerSecondPage(false).h1}](${url(COST_PER_SECOND_PATH)}): ${costPerSecondPage(false).description}`,
    ...pricingPageSlugs().flatMap((slug) => {
      const page = modelPricingPage(slug, false);
      return page ? [`- [${page.h1}](${url(pricingHref(slug))}): ${page.description}`] : [];
    }),
    `- [About](${url("/about")}): what aivd.ai is (an AI video and image generation platform, not the Dutch intelligence agency AIVD)`,
    `- [Contact](${url("/contact")})`,
    `- [Terms](${url("/terms")}), [Privacy](${url("/privacy")}), [Refund policy](${url("/refund-policy")})`,
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}

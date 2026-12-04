import { CONTENT_UPDATED, formatUpdated } from "@/config/content-dates";
import { CREDIT_PACKAGES, NEW_USER_GIFT, SUBSCRIPTION_PRODUCTS } from "@/config/pricing-user";
import { comparePage, compareSlugs } from "@/lib/compare-pages";
import { LANDING_MODELS, landingHref, landingPriceRows, landingSpecs } from "@/lib/model-landing";
import { homeAppGraph, jsonLd } from "@/lib/structured-data";
import "./home-showcase.css";
import { subscriptionsEnabled } from "@/lib/subscriptions";

function localeHref(path: string, zh: boolean): string {
  if (!zh) return path;
  return path === "/" ? "/zh" : `/zh${path}`;
}

/**
 * Server-rendered comparison table of every live video model on the homepage,
 * paired with SoftwareApplication JSON-LD. Every figure is read from the same
 * model and pricing config as the generator so it can never drift.
 */
export function HomeModelsTable({ lang }: { lang: string }) {
  const zh = lang.toLowerCase().startsWith("zh");
  const liveVideoModels = LANDING_MODELS.filter((model) => model.live && model.kind === "video")
    .map((model) => {
      const cheapest = landingPriceRows(model)[0];
      if (!cheapest) return null;
      const specs = landingSpecs(model);
      const specValue = (enLabel: string) => {
        const found = specs.find((item) => item.label.en === enLabel);
        return found ? (zh ? found.value.zh : found.value.en) : "—";
      };
      return {
        model,
        length: specValue("Length"),
        resolution: specValue("Resolution"),
        sound: specValue("Sound"),
        credits: cheapest.credits,
        option: zh ? cheapest.option.zh : cheapest.option.en,
        cost: cheapest.cost,
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));

  const comparisons = compareSlugs()
    .map((slug) => comparePage(slug, zh))
    .filter((page): page is NonNullable<typeof page> => Boolean(page));

  // Plans are only quoted while subscriptions are on sale (packs-only launch).
  const plan = subscriptionsEnabled()
    ? SUBSCRIPTION_PRODUCTS.filter((item) => item.enabled !== false && item.period === "month").sort((a, b) => a.priceUsd - b.priceUsd)[0]
    : undefined;
  const pack = CREDIT_PACKAGES.filter((item) => item.enabled !== false).sort((a, b) => a.priceUsd - b.priceUsd)[0];
  const gift = NEW_USER_GIFT.enabled ? NEW_USER_GIFT.credits : 0;

  const summary = zh
    ? `aivd.ai 在同一个积分余额下聚合 ${liveVideoModels.length} 款在线 AI 视频模型。${gift ? `新账号送 ${gift} 积分；` : ""}${pack ? `无需订阅的积分包 US$${pack.priceUsd} 起，` : ""}${plan ? `按月付费的套餐 US$${plan.priceUsd}/月起，` : ""}每次生成前显示实际积分，失败自动退回。`
    : `aivd.ai puts ${liveVideoModels.length} live AI video models on one credit balance. ${gift ? `New accounts start with ${gift} free credits; ` : ""}${pack ? `one-time credit packs start at US$${pack.priceUsd} without a subscription, ` : ""}${plan ? `plans billed monthly start at US$${plan.priceUsd}/mo, ` : ""}exact credit cost shows before every run, and failed runs are refunded automatically.`;

  return (
    <div className="hs bg-[var(--du-bg)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(homeAppGraph(lang)) }} />
      <section className="hs-models" aria-labelledby="hs-models-title">
        <div className="hs-models-head">
          <div>
            <h2 id="hs-models-title" className="hs-title">
              {zh ? "在线 AI 视频模型参数与价格对比" : "Compare live AI video models & credit costs"}
            </h2>
            <p className="hs-models-summary">{summary}</p>
          </div>
          <p className="hs-models-updated">
            {zh ? `核对日期：${formatUpdated(CONTENT_UPDATED.models, true)}` : `Last checked ${formatUpdated(CONTENT_UPDATED.models, false)}`}
          </p>
        </div>

        <div className="hs-models-scroll">
          <table className="hs-models-table">
            <thead>
              <tr>
                <th scope="col">{zh ? "模型" : "Model"}</th>
                <th scope="col">{zh ? "声音" : "Sound"}</th>
                <th scope="col">{zh ? "时长" : "Length"}</th>
                <th scope="col">{zh ? "分辨率" : "Resolution"}</th>
                <th scope="col">{zh ? "每条最低积分" : "Starting credits"}</th>
                <th scope="col">{zh ? "约合美元" : "Est. cost in US$"}</th>
              </tr>
            </thead>
            <tbody>
              {liveVideoModels.map((row) => (
                <tr key={row.model.slug}>
                  <td>
                    <a className="hs-models-link" href={localeHref(landingHref(row.model.slug), zh)}>
                      {row.model.name}
                    </a>
                  </td>
                  <td>{row.sound}</td>
                  <td>{row.length}</td>
                  <td>{row.resolution}</td>
                  <td>{zh ? `${row.credits} 积分（${row.option}）` : `${row.credits} credits (${row.option})`}</td>
                  <td>{row.cost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="hs-models-links">
          {comparisons.map((page) => (
            <a key={page.slug} className="hs-cloud-pill" href={localeHref(`/compare/${page.slug}`, zh)}>
              {page.h1}
            </a>
          ))}
          <a className="hs-cloud-pill" href={localeHref("/pricing", zh)}>
            {zh ? "查看完整定价与积分包" : "Full pricing & credit packs"}
          </a>
        </div>
      </section>
    </div>
  );
}

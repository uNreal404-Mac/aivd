"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  ChevronLeft,
  ChevronRight,
  Film,
  Image as ImageIcon,
  Layers,
  Orbit,
  Play,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

import { InViewVideo } from "@/components/hf/in-view-video";
import { useCarousel } from "@/components/hf/use-carousel";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { localizedHref } from "@/lib/du-home";
import { NEW_USER_GIFT } from "@/config/pricing-user";
import { PRODUCT_TILES, VIRAL_TEMPLATES, withPrompt, type Bi } from "@/lib/home-showcase";
import {
  CANVAS_SPOT,
  CHARACTER_SPOT,
  ENGINE_PROMO_ART,
  SEEDANCE_WALL,
  FEATURED_CARDS,
  FILM_CARDS,
  LAUNCH_ENTRIES,
  LAUNCH_POSTER,
  POSTER_CARDS,
  POSTER_IMAGE,
  POSTER_MODEL_HREF,
  SPOTLIGHT,
  SPOTLIGHT_TILES,
  TEMPLATE_STAGE,
  TICKER_WORDS,
  type SpotlightTile,
  type StudioPanel,
} from "@/lib/home-stage";
import { HOME_TEMPLATES, type HomeTemplate } from "@/lib/home-templates";
import "./home-stage.css";

type Copy = { zh: boolean; t: (value: Bi) => string; href: (path: string) => string };

function useCopy(lang: string): Copy {
  const zh = lang.toLowerCase().startsWith("zh");
  return { zh, t: (value) => (zh ? value.zh : value.en), href: (path) => localizedHref(lang, path) };
}

function Tiles({ tiles, side }: { tiles: SpotlightTile[]; side: "left" | "right" }) {
  return (
    <div className={`st-tiles st-tiles-${side}`} aria-hidden="true">
      {tiles.map((tile, index) => (
        <span
          key={tile.src}
          className="st-tile"
          style={
            {
              "--st-x": `${tile.x}%`,
              "--st-y": `${tile.y}%`,
              "--st-size": tile.size,
              "--st-tilt": `${tile.tilt}deg`,
              "--st-delay": `${index * -1.3}s`,
            } as CSSProperties
          }
        >
          <img src={tile.src} alt="" loading="lazy" decoding="async" />
        </span>
      ))}
    </div>
  );
}

/** 1. Wide model spotlight: centred copy with tilted picture tiles on both sides. */
export function HomeSpotlight({ lang }: { lang: string }) {
  const { t, href } = useCopy(lang);
  return (
    <section className="st-spotlight" aria-labelledby="st-spotlight-title">
      <span className="st-spotlight-glow" aria-hidden="true" />
      <Tiles tiles={SPOTLIGHT_TILES.left} side="left" />
      <div className="st-spotlight-copy">
        <span className="st-kicker">{t(SPOTLIGHT.kicker)}</span>
        <h2 id="st-spotlight-title" className="st-spotlight-title">
          {SPOTLIGHT.title}
        </h2>
        <p className="st-spotlight-body">{t(SPOTLIGHT.body)}</p>
        <Link href={href(SPOTLIGHT.href)} className="st-pill-btn">
          {t(SPOTLIGHT.cta)}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <Tiles tiles={SPOTLIGHT_TILES.right} side="right" />
    </section>
  );
}

const SLIDE_MS = 6000;

/** The template clips in the reel open like any template: prompt and shape go into the generator. */
const REEL: HomeTemplate[] = VIRAL_TEMPLATES.map((item) => ({
  id: item.id,
  category: "motion",
  image: item.media.poster ?? item.media.src,
  title: item.title,
  prompt: item.prompt,
  aspect: item.aspect,
}));

/** 2. Launch row: model poster, an auto-advancing reel of template clips, and quick studio entries. */
export function HomeLaunchRow({ lang, onUseTemplate }: { lang: string; onUseTemplate: (template: HomeTemplate) => void }) {
  const { zh, t, href } = useCopy(lang);
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const running = !reduced && !paused;

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setActive((index) => (index + 1) % VIRAL_TEMPLATES.length), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [active, running]);

  return (
    <section className="st-launch" aria-label={zh ? "新模型上线" : "New on aivd"}>
      <Link href={href(LAUNCH_POSTER.href)} className="st-poster">
        <img className="st-poster-art" src={LAUNCH_POSTER.image} alt="" loading="lazy" decoding="async" />
        <span className="st-poster-shade" aria-hidden="true" />
        <span className="st-poster-copy">
          <span className="st-kicker">{t(LAUNCH_POSTER.kicker)}</span>
          <span className="st-poster-title">{LAUNCH_POSTER.title}</span>
          <span className="st-poster-version">{LAUNCH_POSTER.version}</span>
        </span>
        <span className="st-poster-btn">{t(LAUNCH_POSTER.cta)}</span>
      </Link>

      <div
        className="st-reel"
        data-video-scope
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <div className="st-reel-bars" role="tablist" aria-label={zh ? "切换模板短片" : "Choose a clip"}>
          {VIRAL_TEMPLATES.map((item, index) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-label={t(item.title)}
              className="st-reel-bar"
              data-state={index === active ? (running ? "run" : "hold") : index < active ? "done" : "idle"}
              style={{ "--st-slide-ms": `${SLIDE_MS}ms` } as CSSProperties}
              onClick={() => setActive(index)}
            >
              <span key={`${index}-${active}`} className="st-reel-bar-fill" />
            </button>
          ))}
        </div>
        {VIRAL_TEMPLATES.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className="st-reel-slide"
            data-active={index === active || undefined}
            aria-hidden={index !== active}
            tabIndex={index === active ? 0 : -1}
            onClick={() => onUseTemplate(REEL[index])}
          >
            {item.media.video && index === active ? (
              <InViewVideo className="st-reel-media" src={item.media.src} poster={item.media.poster} documentGallery />
            ) : (
              <img className="st-reel-media" src={item.media.poster ?? item.media.src} alt="" loading="lazy" decoding="async" />
            )}
            <span className="st-reel-shade" aria-hidden="true" />
            <span className="st-reel-caption">
              <span className="st-reel-tag">{t(item.tag)}</span>
              <span className="st-reel-title">{t(item.title)}</span>
              <span className="st-reel-body">{zh ? "点一下，做同款" : "Tap to make one like it"}</span>
            </span>
          </button>
        ))}
      </div>

      <ul className="st-entries">
        {LAUNCH_ENTRIES.map((entry) => (
          <li key={entry.href}>
            <Link href={href(entry.href)} className="st-entry">
              <span className="st-entry-thumb">
                <img src={entry.image} alt="" loading="lazy" decoding="async" />
              </span>
              <span className="st-entry-title">{t(entry.title)}</span>
              <ArrowUpRight className="st-entry-arrow" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 3. Comic template stage: headline left, splash art in the middle, a drifting wall of templates right. */
export function HomeTemplateStage({ lang, onUseTemplate }: { lang: string; onUseTemplate: (template: HomeTemplate) => void }) {
  const { t, href } = useCopy(lang);
  const columns = [0, 1, 2].map((column) => HOME_TEMPLATES.filter((_, i) => i % 3 === column));
  const ticker = [...TICKER_WORDS, ...TICKER_WORDS];

  return (
    <section className="st-stage" aria-labelledby="st-stage-title">
      <img className="st-stage-art" src={TEMPLATE_STAGE.art} alt="" loading="lazy" decoding="async" />
      <div className="st-stage-copy">
        <h2 id="st-stage-title" className="st-stage-title">
          {TEMPLATE_STAGE.title.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h2>
        <p className="st-stage-body">{t(TEMPLATE_STAGE.body)}</p>
        <Link href={href("/templates")} className="st-comic-btn">
          {t(TEMPLATE_STAGE.cta)}
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="st-wall">
        {columns.map((column, columnIndex) => (
          <div key={columnIndex} className="st-wall-column" data-dir={columnIndex === 1 ? "down" : "up"}>
            {[0, 1].map((copy) => (
              <div key={copy} className="st-wall-run" aria-hidden={copy === 1 || undefined}>
                {column.map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    className="st-wall-card"
                    tabIndex={copy === 1 ? -1 : 0}
                    onClick={() => onUseTemplate(template)}
                  >
                    <img src={template.image} alt="" loading="lazy" decoding="async" />
                    <span className="st-wall-label">{t(template.title)}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="st-ticker" aria-hidden="true">
        <div className="st-ticker-run">
          {ticker.map((word, index) => (
            <span key={index} className="st-ticker-word">
              {t(word)}
              <span className="st-ticker-star">✦</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/** 4. Studio panel: campaign artwork and a button on the left, six picture cards on the right. */
export function HomeStudioPanel({ lang, panel }: { lang: string; panel: StudioPanel }) {
  const { t, href } = useCopy(lang);
  const titleId = `st-panel-${panel.id}`;
  return (
    <section className="st-panel" data-tone={panel.tone} aria-labelledby={titleId}>
      <div className="st-panel-lead">
        <h2 id={titleId} className="sr-only">
          {t(panel.title)}
        </h2>
        <img className="st-panel-art" src={panel.art} alt="" loading="lazy" decoding="async" />
        <Link href={href(panel.cta.href)} className="st-pill-btn st-panel-btn">
          {t(panel.cta.label)}
        </Link>
      </div>
      <div className="st-panel-grid">
        {panel.cards.map((card) => (
          <Link key={card.href + card.image} href={href(card.href)} className="st-card">
            <span className="st-card-media">
              <img src={card.image} alt="" loading="lazy" decoding="async" />
            </span>
            <span className="st-card-copy">
              <span className="st-card-title">
                {t(card.title)}
                <ArrowUpRight className="st-card-arrow" aria-hidden="true" />
              </span>
              <span className="st-card-body">{t(card.body)}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** 5. "精选推荐": three wide campaign cards with edge arrows. */
export function HomeFeatured({ lang }: { lang: string }) {
  const { zh, t, href } = useCopy(lang);
  const trackRef = useRef<HTMLDivElement>(null);
  const { canPrev, canNext, step } = useCarousel(trackRef);
  return (
    <section className="st-featured" aria-labelledby="st-featured-title">
      <h2 id="st-featured-title" className="st-row-title">
        {zh ? "精选推荐" : "Featured"}
      </h2>
      <div className="st-featured-rail">
        <div className="st-featured-track" ref={trackRef}>
          {FEATURED_CARDS.map((card) => (
            <Link key={card.href} href={href(card.href)} className="st-featured-card">
              <img src={card.image} alt="" loading="lazy" decoding="async" />
              <span className="st-featured-copy">
                <span className="st-featured-name">{t(card.title)}</span>
                <span className="st-featured-body">{t(card.body)}</span>
              </span>
            </Link>
          ))}
        </div>
        <button type="button" className="st-edge-arrow" data-side="prev" aria-label={zh ? "上一张" : "Previous"} data-hidden={!canPrev || undefined} tabIndex={canPrev ? 0 : -1} onClick={() => step(-1)}>
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" className="st-edge-arrow" data-side="next" aria-label={zh ? "下一张" : "Next"} data-hidden={!canNext || undefined} tabIndex={canNext ? 0 : -1} onClick={() => step(1)}>
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

/** 6. Short-film row: key art in a 4-column grid; the second row fades under a community link. */
export function HomeFilmRow({ lang, onUseTemplate }: { lang: string; onUseTemplate: (template: HomeTemplate) => void }) {
  const { zh, t, href } = useCopy(lang);
  return (
    <section className="st-films" aria-labelledby="st-films-title">
      <div className="st-row-head">
        <h2 id="st-films-title" className="st-row-title">
          {zh ? "aivd 放映厅" : "aivd Screening Room"}
        </h2>
        <Link href={href("/gallery")} className="st-row-link">
          {zh ? "查看全部" : "View all"}
        </Link>
      </div>
      <div className="st-films-grid">
        {FILM_CARDS.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className="st-film"
            tabIndex={index < 4 ? 0 : -1}
            aria-hidden={index >= 4 || undefined}
            onClick={() =>
              onUseTemplate({ id: `film-${item.id}`, category: "story", image: item.image, title: item.title, prompt: item.prompt, aspect: "16:9" })
            }
          >
            <span className="st-film-media">
              <img src={item.image} alt="" loading="lazy" decoding="async" />
              <span className="st-film-play" aria-hidden="true">
                <Play className="h-4 w-4" />
              </span>
            </span>
            <span className="st-film-meta">
              <span className="st-film-title">{t(item.title)}</span>
              <span className="st-film-genre">{t(item.genre)}</span>
            </span>
          </button>
        ))}
        <div className="st-fade-cta">
          <Link href={href("/gallery")} className="st-glow-pill">
            {zh ? "探索社区作品" : "Explore the community"}
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/** 7. Poster wall: what the image model designs, in a masonry grid with a floating call to action. */
export function HomePosterWall({ lang }: { lang: string }) {
  const { zh, t, href } = useCopy(lang);
  return (
    <section className="st-posters" aria-labelledby="st-posters-title">
      <div className="st-row-head">
        <div>
          <h2 id="st-posters-title" className="st-row-title st-row-title-loud">
            GPT IMAGE 2.6
          </h2>
          <p className="st-row-sub">{zh ? "一句话出一张能直接用的海报。点任意一张，带着提示词去做同款。" : "One line, a poster you can use. Tap any one to start from its prompt."}</p>
        </div>
      </div>
      <div className="st-posters-wall">
        {POSTER_CARDS.map((item) => (
          <Link
            key={item.id}
            href={href(withPrompt(POSTER_MODEL_HREF, t(item.prompt)))}
            className="st-poster-card"
            style={{ aspectRatio: item.ratio }}
          >
            <img src={POSTER_IMAGE(item.id)} alt="" loading="lazy" decoding="async" />
          </Link>
        ))}
        <div className="st-fade-cta">
          <Link href={href(POSTER_MODEL_HREF)} className="st-glow-pill">
            {zh ? "用 GPT Image 2.6 做一张" : "Make one with GPT Image 2.6"}
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

const TILE_ICONS: Record<(typeof PRODUCT_TILES)[number]["icon"], LucideIcon> = {
  film: Film,
  spark: Sparkles,
  image: ImageIcon,
  wave: AudioLines,
  layers: Layers,
  orbit: Orbit,
};

/** "核心创作引擎": a poster-style credits banner beside six icon tiles. */
export function HomeEngines({ lang }: { lang: string }) {
  const { zh, t, href } = useCopy(lang);
  const credits = NEW_USER_GIFT.credits;
  return (
    <section className="st-engines" aria-labelledby="st-engines-title">
      <div className="st-row-head">
        <div>
          <h2 id="st-engines-title" className="st-row-title">
            {zh ? "核心创作引擎" : "Core creative engines"}
          </h2>
          <p className="st-engines-sub">
            {zh ? "聚合全球一线视频、图像、音频模型，按次透明计费，失败自动退积分。" : "Frontier video, image, and audio models in one workspace with transparent per-run credits."}
          </p>
        </div>
        <Link href={href("/pricing")} className="st-engines-link">
          {zh ? "查看积分定价" : "View pricing"}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <div className="st-engines-grid">
        <Link href={href("/pricing")} className="st-promo">
          <img className="st-promo-art" src={ENGINE_PROMO_ART} alt="" loading="lazy" decoding="async" />
          <span className="st-promo-copy">
            <span className="st-promo-kicker">{zh ? "新用户礼遇" : "Welcome gift"}</span>
            <span className="st-promo-num">+{credits}</span>
            <span className="st-promo-title">{zh ? `注册即送 ${credits} 积分` : `${credits} free credits`}</span>
            <span className="st-promo-body">{zh ? "可免费体验第一条 1080P 有声视频" : "Generate your first 1080p audio clip free"}</span>
            <span className="st-promo-btn">
              {zh ? "免费开始" : "Start free"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </span>
        </Link>
        <div className="st-engine-tiles">
          {PRODUCT_TILES.map((tile) => {
            const Icon = TILE_ICONS[tile.icon];
            return (
              <Link key={tile.href} href={href(tile.href)} className="st-engine">
                <span className="st-engine-top">
                  <span className="st-engine-icon" aria-hidden="true">
                    <Icon className="h-4 w-4" />
                  </span>
                  {tile.badge ? <span className="st-engine-badge">{t(tile.badge)}</span> : tile.tag ? <span className="st-engine-badge">{tile.tag}</span> : null}
                </span>
                <span className="st-engine-copy">
                  <span className="st-engine-title">
                    {typeof tile.title === "string" ? tile.title : t(tile.title)}
                    <ArrowUpRight className="st-engine-arrow" aria-hidden="true" />
                  </span>
                  <span className="st-engine-body">{t(tile.body)}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** Model wall: a loud model name, one line, then a wall of its sample clips. */
export function HomeModelWall({ lang }: { lang: string }) {
  const { zh, href } = useCopy(lang);
  const [tallLeft, wide, tallRight] = SEEDANCE_WALL.media;
  return (
    <section className="st-mwall" aria-labelledby="st-mwall-title">
      <div className="st-row-head">
        <div>
          <h2 id="st-mwall-title" className="st-row-title st-row-title-loud">
            SEEDANCE 2.5
          </h2>
          <p className="st-engines-sub">{zh ? "新一代 AI 视频模型：画面、声音、运镜一次生成。" : "The new AI video model: picture, sound and camera in one pass."}</p>
        </div>
      </div>
      <div className="st-mwall-grid">
        <div className="st-mwall-tile st-mwall-tall" data-video-scope>
          <InViewVideo className="st-mwall-media" src={tallLeft.src} poster={tallLeft.poster} documentGallery />
        </div>
        <div className="st-mwall-mid">
          <div className="st-mwall-tile st-mwall-wide" data-video-scope>
            <InViewVideo className="st-mwall-media" src={wide.src} poster={wide.poster} documentGallery />
          </div>
          <Link href={href(SEEDANCE_WALL.href)} className="st-mwall-cta">
            <span className="st-mwall-cta-kicker">{zh ? "1080P · 有声 · 最长 15 秒" : "1080p · with sound · up to 15s"}</span>
            <span className="st-mwall-cta-title">{zh ? "用一句话，拍一段有声大片" : "One line, a film with sound"}</span>
            <span className="st-pill-btn st-mwall-cta-btn">
              {zh ? "用 Seedance 2.5 生成" : "Create with Seedance 2.5"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </div>
        <div className="st-mwall-tile st-mwall-tall" data-video-scope>
          <InViewVideo className="st-mwall-media" src={tallRight.src} poster={tallRight.poster} documentGallery />
        </div>
      </div>
    </section>
  );
}

/** "无限画布": a gradient banner whose right side looks like a live canvas. */
export function HomeCanvasSpot({ lang }: { lang: string }) {
  const { zh, href } = useCopy(lang);
  const [portrait, product] = CANVAS_SPOT.frames;
  return (
    <section className="st-canvas" aria-labelledby="st-canvas-title">
      <div className="st-canvas-copy">
        <span className="st-canvas-kicker">{zh ? "无限画布" : "Infinite canvas"}</span>
        <h2 id="st-canvas-title" className="st-canvas-title">
          {zh ? "一块画布，" : "One canvas,"}
          <br />
          {zh ? "串联所有工作流" : "every workflow"}
        </h2>
        <p className="st-canvas-body">
          {zh
            ? "在同一块无界画布上整理参考图、拼接视频与 4K 修图节点，用 @ 随时召唤 Agent 协同创作。"
            : "Organize references, connect video and 4K image nodes, and @mention the Agent in one continuous space."}
        </p>
        <Link href={href(CANVAS_SPOT.href)} className="st-pill-btn st-canvas-btn">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {zh ? "打开无限画布" : "Open Canvas"}
        </Link>
      </div>
      <div className="st-canvas-board" aria-hidden="true">
        <span className="st-canvas-note">
          {zh ? "帮我给新款球鞋做一组上新海报，配一条 8 秒短片" : "Make a launch poster set for the new sneaker, plus an 8s clip"}
        </span>
        <figure className="st-canvas-card st-canvas-card-a">
          <img src={portrait} alt="" loading="lazy" decoding="async" />
          <span className="st-canvas-chip">{zh ? "角色参考" : "Character ref"}</span>
        </figure>
        <figure className="st-canvas-card st-canvas-card-b">
          <img src={product} alt="" loading="lazy" decoding="async" />
          <span className="st-canvas-chip">{zh ? "产品图 · 4K" : "Product · 4K"}</span>
        </figure>
        <span className="st-canvas-bubble st-canvas-bubble-a">{zh ? "不错，再亮一点" : "Nice, a bit brighter"}</span>
        <span className="st-canvas-bubble st-canvas-bubble-b">
          <span className="st-canvas-at">@Agent</span> {zh ? "把这两张合成 8 秒运镜视频" : "turn these two into an 8s camera move"}
        </span>
        <svg className="st-canvas-wire" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M38 34 C 52 34, 50 62, 64 62" />
        </svg>
      </div>
    </section>
  );
}

/** "不同场景，同一主角": one character across three scenes, for reference-driven video. */
export function HomeCharacter({ lang }: { lang: string }) {
  const { zh, href } = useCopy(lang);
  return (
    <section className="st-cast" aria-labelledby="st-cast-title">
      <div className="st-cast-copy">
        <h2 id="st-cast-title" className="st-cast-title">
          {zh ? "不同场景，" : "New scene,"}
          <br />
          {zh ? "同一主角" : "same lead"}
        </h2>
        <p className="st-cast-body">{zh ? "上传一张角色图，Kling 4.0 让 TA 在每个镜头里都长一个样。" : "Upload one character; Kling 4.0 keeps them the same in every shot."}</p>
        <Link href={href(CHARACTER_SPOT.href)} className="st-pill-btn">
          {zh ? "试试参考图生成" : "Try reference video"}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <div className="st-cast-fan" aria-hidden="true">
        {CHARACTER_SPOT.frames.map((src) => (
          <figure key={src} className="st-cast-card">
            <img src={src} alt="" loading="lazy" decoding="async" />
          </figure>
        ))}
      </div>
    </section>
  );
}

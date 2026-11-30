"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import { InViewVideo } from "@/components/hf/in-view-video";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { localizedHref } from "@/lib/du-home";
import { VIRAL_TEMPLATES, type Bi } from "@/lib/home-showcase";
import {
  LAUNCH_ENTRIES,
  LAUNCH_POSTER,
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
  const columns = [HOME_TEMPLATES.filter((_, i) => i % 2 === 0), HOME_TEMPLATES.filter((_, i) => i % 2 === 1)];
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
          <div key={columnIndex} className="st-wall-column" data-dir={columnIndex === 0 ? "up" : "down"}>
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

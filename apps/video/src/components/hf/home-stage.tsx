"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import { InViewVideo } from "@/components/hf/in-view-video";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { localizedHref } from "@/lib/du-home";
import { FEATURE_SLIDES, PRODUCT_TILES, type Bi } from "@/lib/home-showcase";
import {
  ENGINE_IMAGES,
  ENGINE_PANEL,
  LAUNCH_ENTRIES,
  LAUNCH_POSTER,
  SPOTLIGHT,
  SPOTLIGHT_TILES,
  TICKER_WORDS,
  type SpotlightTile,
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

/** 2. Launch row: model poster, an auto-advancing release reel, and quick studio entries. */
export function HomeLaunchRow({ lang }: { lang: string }) {
  const { zh, t, href } = useCopy(lang);
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const running = !reduced && !paused;

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setActive((index) => (index + 1) % FEATURE_SLIDES.length), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [active, running]);

  return (
    <section className="st-launch" aria-label={zh ? "新功能上线" : "New releases"}>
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
        <div className="st-reel-bars" role="tablist" aria-label={zh ? "切换上新内容" : "Choose a release"}>
          {FEATURE_SLIDES.map((slide, index) => (
            <button
              key={slide.href}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-label={t(slide.title)}
              className="st-reel-bar"
              data-state={index === active ? (running ? "run" : "hold") : index < active ? "done" : "idle"}
              style={{ "--st-slide-ms": `${SLIDE_MS}ms` } as CSSProperties}
              onClick={() => setActive(index)}
            >
              <span key={`${index}-${active}`} className="st-reel-bar-fill" />
            </button>
          ))}
        </div>
        {FEATURE_SLIDES.map((slide, index) => (
          <Link
            key={slide.href}
            href={href(slide.href)}
            className="st-reel-slide"
            data-active={index === active || undefined}
            aria-hidden={index !== active}
            tabIndex={index === active ? 0 : -1}
          >
            {slide.media.video ? (
              index === active ? (
                <InViewVideo className="st-reel-media" src={slide.media.src} poster={slide.media.poster} documentGallery />
              ) : (
                <img className="st-reel-media" src={slide.media.poster} alt="" loading="lazy" decoding="async" />
              )
            ) : (
              <img className="st-reel-media" src={slide.media.src} alt="" loading="lazy" decoding="async" />
            )}
            <span className="st-reel-shade" aria-hidden="true" />
            <span className="st-reel-caption">
              <span className="st-reel-title">{t(slide.title)}</span>
              <span className="st-reel-body">{t(slide.body)}</span>
            </span>
          </Link>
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

/** 3. Template stage: big headline on the left, a drifting wall of one-tap templates on the right. */
export function HomeTemplateStage({ lang, onUseTemplate }: { lang: string; onUseTemplate: (template: HomeTemplate) => void }) {
  const { zh, t, href } = useCopy(lang);
  const columns = [HOME_TEMPLATES.filter((_, i) => i % 2 === 0), HOME_TEMPLATES.filter((_, i) => i % 2 === 1)];
  const ticker = [...TICKER_WORDS, ...TICKER_WORDS];

  return (
    <section className="st-stage" aria-labelledby="st-stage-title">
      <div className="st-stage-copy">
        <span className="st-kicker">{zh ? "一键做同款" : "One-tap remakes"}</span>
        <h2 id="st-stage-title" className="st-stage-title">
          {zh ? (
            <>
              爆款模板
              <br />
              点一下就开拍
            </>
          ) : (
            <>
              Viral templates,
              <br />
              one tap to shoot
            </>
          )}
        </h2>
        <p className="st-stage-body">
          {zh ? "挑一个画面，提示词和画幅自动填进生成器。" : "Pick a frame; its prompt and shape drop into the generator."}
        </p>
        <Link href={href("/templates")} className="st-pill-btn st-pill-btn-accent">
          {zh ? "浏览全部模板" : "Explore all templates"}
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

/** 4. Engines panel: brand copy on the left, the six product tiles as picture cards on the right. */
export function HomeEnginePanel({ lang }: { lang: string }) {
  const { t, href } = useCopy(lang);
  return (
    <section className="st-panel" aria-labelledby="st-engine-title">
      <div className="st-panel-lead">
        <span className="st-kicker">{t(ENGINE_PANEL.kicker)}</span>
        <h2 id="st-engine-title" className="st-panel-title">
          {t(ENGINE_PANEL.title)}
        </h2>
        <p className="st-panel-body">{t(ENGINE_PANEL.gift)}</p>
        <Link href={href(ENGINE_PANEL.href)} className="st-pill-btn">
          {t(ENGINE_PANEL.cta)}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <div className="st-panel-grid">
        {PRODUCT_TILES.map((tile, index) => (
          <Link key={tile.href} href={href(tile.href)} className="st-card">
            <span className="st-card-media">
              <img src={ENGINE_IMAGES[index]} alt="" loading="lazy" decoding="async" />
            </span>
            <span className="st-card-copy">
              <span className="st-card-title">
                {typeof tile.title === "string" ? tile.title : t(tile.title)}
                <ArrowUpRight className="st-card-arrow" aria-hidden="true" />
              </span>
              <span className="st-card-body">{t(tile.body)}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

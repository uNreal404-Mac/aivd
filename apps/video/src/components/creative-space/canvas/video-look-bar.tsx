"use client";

import { Check, ImagePlus, Loader2, Plus, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { EffectCoverflow, Keyboard, Mousewheel, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/effect-coverflow";
import "swiper/css/pagination";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  CAMERA_MOVES,
  findCamera,
  findStyle,
  PALETTE_PRESETS,
  rgbToHex,
  STYLE_PRESETS,
  type VideoLook,
  type VideoLookPalette,
} from "@/lib/creative-space/video-look";
import "./video-look.css";

const SAVED_KEY = "aivd.canvas.palettes";

function readSaved(): VideoLookPalette[] {
  try {
    const rows = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "[]");
    return Array.isArray(rows) ? rows.filter((row) => row && Array.isArray(row.colors)).slice(0, 12) : [];
  } catch {
    return [];
  }
}

function writeSaved(rows: VideoLookPalette[]) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(rows.slice(0, 12)));
  } catch {
    /* storage unavailable: the palette still applies to this node */
  }
}

/** Five dominant colors of an image file, via Color Thief. */
async function paletteFromFile(file: File): Promise<string[]> {
  const { default: ColorThief } = (await import("colorthief/dist/color-thief.mjs")) as {
    default: new () => { getPalette(img: HTMLImageElement, count?: number, quality?: number): [number, number, number][] | null };
  };
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const colors = new ColorThief().getPalette(img, 5, 5) ?? [];
    return colors.map(rgbToHex);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Swatches({ colors, className = "" }: { colors: string[]; className?: string }) {
  return (
    <span className={`vlk-swatches ${className}`} aria-hidden="true">
      {colors.map((color, index) => <i key={`${color}-${index}`} style={{ background: color }} />)}
    </span>
  );
}

function LookMenu({ label, trigger, children, wide, filled, onClear, zh }: {
  label: string;
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  wide?: boolean;
  filled: boolean;
  onClear: () => void;
  zh: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className="vlk-slot" data-filled={filled || undefined}>
        <PopoverTrigger asChild>
          <button type="button" className="vlk-card" aria-label={label} title={label}>{trigger}</button>
        </PopoverTrigger>
        {filled && (
          <button type="button" className="vlk-clear" aria-label={zh ? `清除${label}` : `Clear ${label}`} onClick={onClear}><X size={12} /></button>
        )}
      </div>
      <PopoverContent side="top" align="start" sideOffset={8} collisionPadding={12}
        className={`vlk-pop nodrag nopan nowheel${wide ? " vlk-pop-wide" : ""}`} aria-label={label}
        onKeyDown={(event) => { if (event.key !== "Escape" && event.key !== "Tab") event.stopPropagation(); }}>
        <header className="vlk-head"><strong>{label}</strong>
          <button type="button" className="vlk-x" aria-label={zh ? "关闭" : "Close"} onClick={() => setOpen(false)}><X size={16} /></button></header>
        {children(() => setOpen(false))}
      </PopoverContent>
    </Popover>
  );
}

function PalettePanel({ value, zh, set }: { value?: VideoLookPalette; zh: boolean; set: (palette: VideoLookPalette) => void }) {
  const [saved, setSaved] = useState<VideoLookPalette[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => setSaved(readSaved()), []);
  const create = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const colors = await paletteFromFile(file);
      if (!colors.length) throw new Error("empty");
      const palette = { id: `custom-${Date.now()}`, name: zh ? `我的配色 ${saved.length + 1}` : `My palette ${saved.length + 1}`, colors };
      const next = [palette, ...saved];
      setSaved(next);
      writeSaved(next);
      set(palette);
    } catch {
      setError(zh ? "没能从这张图里取出颜色，换一张试试" : "Couldn't read colors from that image; try another");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  const remove = (id: string) => {
    const next = saved.filter((row) => row.id !== id);
    setSaved(next);
    writeSaved(next);
  };
  const presets: VideoLookPalette[] = PALETTE_PRESETS.map((row) => ({ id: row.id, name: zh ? row.zh : row.en, colors: row.colors }));
  return (
    <>
      <div className="vlk-grid vlk-palettes">
        <button type="button" className="vlk-tile vlk-create" disabled={busy} onClick={() => input.current?.click()}>
          <span className="vlk-create-box">{busy ? <Loader2 className="nc-spin" /> : <ImagePlus />}</span>
          <span className="vlk-name">{zh ? "创建配色" : "Create palette"}</span>
          <small>{zh ? "上传图片，自动提取色卡" : "Extract colors from an image"}</small>
        </button>
        {[...saved, ...presets].map((palette) => (
          <div className="vlk-tile-wrap" key={palette.id}>
            <button type="button" className="vlk-tile" aria-pressed={value?.id === palette.id} onClick={() => set(palette)}>
              <Swatches colors={palette.colors} className="vlk-swatches-lg" />
              <span className="vlk-name">{palette.name}{value?.id === palette.id && <Check size={13} />}</span>
            </button>
            {palette.id.startsWith("custom-") && (
              <button type="button" className="vlk-remove" aria-label={zh ? `删除 ${palette.name}` : `Delete ${palette.name}`} onClick={() => remove(palette.id)}><X size={11} /></button>
            )}
          </div>
        ))}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(event) => create(event.target.files?.[0])} />
      {error && <p className="vlk-error" role="alert">{error}</p>}
    </>
  );
}

function StylePanel({ value, zh, set }: { value?: string; zh: boolean; set: (id: string) => void }) {
  const chosen = STYLE_PRESETS.findIndex((row) => row.id === value);
  // Open in the middle of the stack so cards show on both sides.
  const start = chosen >= 0 ? chosen : 2;
  const [active, setActive] = useState(start);
  const current = STYLE_PRESETS[active];
  return (
    <div className="vlk-styles">
      <Swiper
        modules={[EffectCoverflow, Pagination, Keyboard, Mousewheel]}
        effect="coverflow"
        centeredSlides
        slidesPerView="auto"
        initialSlide={start}
        grabCursor
        keyboard={{ enabled: true }}
        mousewheel={{ forceToAxis: true }}
        pagination={{ clickable: true }}
        coverflowEffect={{ rotate: 0, stretch: 40, depth: 160, modifier: 1, scale: 0.86, slideShadows: false }}
        onSlideChange={(swiper) => setActive(swiper.activeIndex)}
        className="vlk-swiper"
      >
        {STYLE_PRESETS.map((style, index) => (
          <SwiperSlide key={style.id} className="vlk-slide">
            {({ isActive }) => (
              <button type="button" className="vlk-style-card" aria-pressed={value === style.id}
                aria-label={zh ? style.zh : style.en} tabIndex={isActive ? 0 : -1}
                onClick={(event) => {
                  const swiper = (event.currentTarget.closest(".swiper") as HTMLElement & { swiper?: { slideTo(i: number): void } } | null)?.swiper;
                  if (isActive) set(style.id);
                  else swiper?.slideTo(index);
                }}>
                <img src={style.image} alt="" style={style.filter ? { filter: style.filter } : undefined} draggable={false} />
                <span className="vlk-style-name">{zh ? style.zh : style.en}{value === style.id && <Check size={14} />}</span>
              </button>
            )}
          </SwiperSlide>
        ))}
      </Swiper>
      <div className="vlk-style-foot">
        <span>{zh ? "左右滑动浏览，点击中间卡片使用" : "Swipe to browse; click the center card to use it"}</span>
        <button type="button" className="vlk-apply" onClick={() => set(current.id)}>
          {value === current.id ? (zh ? "已使用" : "In use") : zh ? `使用「${current.zh}」` : `Use ${current.en}`}
        </button>
      </div>
    </div>
  );
}

function CameraPanel({ value, zh, set }: { value?: string; zh: boolean; set: (id: string) => void }) {
  return (
    <div className="vlk-grid vlk-cameras">
      {CAMERA_MOVES.map((move) => (
        <button type="button" key={move.id} className="vlk-tile vlk-camera" aria-pressed={value === move.id} onClick={() => set(move.id)}>
          <span className="vlk-camera-thumb"><img src={move.image} alt="" data-motion={move.motion} draggable={false} /></span>
          <span className="vlk-name">{zh ? move.zh : move.en}{value === move.id && <Check size={13} />}</span>
        </button>
      ))}
    </div>
  );
}

/** The 配色 / 风格 / 运镜 row above a video node's prompt. */
export function VideoLookBar({ look, zh, onChange }: { look?: VideoLook; zh: boolean; onChange: (look: VideoLook | undefined) => void }) {
  const update = (changes: Partial<VideoLook>) => {
    const next: VideoLook = { ...look, ...changes };
    for (const key of Object.keys(next) as (keyof VideoLook)[]) if (next[key] === undefined) delete next[key];
    onChange(Object.keys(next).length ? next : undefined);
  };
  const style = findStyle(look?.style);
  const camera = findCamera(look?.camera);
  const paletteLabel = zh ? "配色" : "Palette";
  const styleLabel = zh ? "风格" : "Style";
  const cameraLabel = zh ? "运镜" : "Camera";
  const add = <span className="vlk-add">{zh ? "添加" : "Add"}<Plus size={12} /></span>;
  return (
    <fieldset className="vlk-bar" aria-label={zh ? "配色、风格与运镜" : "Palette, style and camera"}>
      <LookMenu zh={zh} label={paletteLabel} wide filled={Boolean(look?.palette)} onClear={() => update({ palette: undefined })}
        trigger={<>
          <span className="vlk-icon vlk-icon-palette">{look?.palette ? <Swatches colors={look.palette.colors} /> : <Swatches colors={["#2b3a4a", "#5d7488", "#9fb3c4", "#d9e2ea"]} />}</span>
          <span className="vlk-text"><small>{paletteLabel}</small>{look?.palette ? <b>{look.palette.name}</b> : add}</span>
        </>}>
        {(close) => <PalettePanel zh={zh} value={look?.palette} set={(palette) => { update({ palette }); close(); }} />}
      </LookMenu>
      <LookMenu zh={zh} label={styleLabel} wide filled={Boolean(style)} onClear={() => update({ style: undefined })}
        trigger={<>
          <span className="vlk-icon">{<img src={(style ?? STYLE_PRESETS[0]).image} alt="" style={style?.filter ? { filter: style.filter } : undefined} />}</span>
          <span className="vlk-text"><small>{styleLabel}</small>{style ? <b>{zh ? style.zh : style.en}</b> : add}</span>
        </>}>
        {(close) => <StylePanel zh={zh} value={look?.style} set={(id) => { update({ style: id }); close(); }} />}
      </LookMenu>
      <LookMenu zh={zh} label={cameraLabel} wide filled={Boolean(camera)} onClear={() => update({ camera: undefined })}
        trigger={<>
          <span className="vlk-icon">{<img src={(camera ?? CAMERA_MOVES[0]).image} alt="" />}</span>
          <span className="vlk-text"><small>{cameraLabel}</small>{camera ? <b>{zh ? camera.zh : camera.en}</b> : add}</span>
        </>}>
        {(close) => <CameraPanel zh={zh} value={look?.camera} set={(id) => { update({ camera: id }); close(); }} />}
      </LookMenu>
    </fieldset>
  );
}

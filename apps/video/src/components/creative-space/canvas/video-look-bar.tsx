"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Loader2, Plus, SwatchBook, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Swiper as SwiperInstance } from "swiper";
import { EffectCoverflow, Keyboard, Mousewheel } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/effect-coverflow";
import {
  CAMERA_MOVES,
  CAMERA_SCENE,
  cameraDirection,
  findCamera,
  findStyle,
  lookDirections,
  paletteDirection,
  styleDirection,
  PALETTE_PRESETS,
  rgbToHex,
  STYLE_PRESETS,
  type VideoLook,
  type VideoLookPalette,
} from "@/lib/creative-space/video-look";
import "./video-look.css";

const SAVED_KEY = "aivd.canvas.palettes";

/** A palette the user made, with a small preview of its source image (kept in this browser only). */
type SavedPalette = VideoLookPalette & { thumb?: string };

function readSaved(): SavedPalette[] {
  try {
    const rows = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "[]");
    return Array.isArray(rows) ? rows.filter((row) => row && Array.isArray(row.colors)).slice(0, 12) : [];
  } catch {
    return [];
  }
}

function writeSaved(rows: SavedPalette[]) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(rows.slice(0, 12)));
  } catch {
    /* storage full or blocked: the palette still applies to this node */
  }
}

/** Eight dominant colors of an image file (Color Thief) and a small preview of it. */
async function paletteFromFile(file: File): Promise<{ colors: string[]; thumb: string }> {
  const { default: ColorThief } = await import("colorthief/dist/color-thief.mjs");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const colors = (new ColorThief().getPalette(img, 8, 5) ?? []).map(rgbToHex);
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 360 / img.naturalWidth);
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { colors, thumb: canvas.toDataURL("image/jpeg", 0.72) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A pill for the first color, then a dot for each of the rest. */
function ColorDots({ colors }: { colors: string[] }) {
  return (
    <span className="vlk-dots" aria-hidden="true">
      {colors.slice(0, 6).map((color, index) => <i key={`${color}-${index}`} style={{ background: color }} />)}
    </span>
  );
}

/** The large centred window each picker opens in, with a confirm button. */
function LookDialog({ open, onOpenChange, title, zh, canConfirm, onConfirm, children, wide, preview }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  zh: boolean;
  canConfirm: boolean;
  onConfirm: () => void;
  children: ReactNode;
  wide?: boolean;
  /** The prompt pack the current choice adds, shown above the confirm button. */
  preview?: string;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="vlk-overlay" />
        <DialogPrimitive.Content className={`vlk-modal nodrag nopan nowheel${wide ? " vlk-modal-wide" : ""}`} aria-describedby={undefined}
          onKeyDown={(event) => { if (event.key !== "Escape" && event.key !== "Tab") event.stopPropagation(); }}>
          <header className="vlk-head">
            <DialogPrimitive.Title className="vlk-title">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close className="vlk-x" aria-label={zh ? "关闭" : "Close"}><X /></DialogPrimitive.Close>
          </header>
          <div className="vlk-body">{children}</div>
          <footer className="vlk-foot">
            <p className="vlk-preview" aria-live="polite" key={preview || "none"}>
              {preview ? <><b>{zh ? "提示词" : "Prompt"}</b>{preview}</> : <span>{zh ? "选中后，这里会显示生成时追加的提示词" : "Pick one to see the prompt it adds"}</span>}
            </p>
            <button type="button" className="vlk-confirm" disabled={!canConfirm} onClick={onConfirm}>{zh ? "确认" : "Confirm"}</button>
          </footer>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function PalettePanel({ value, zh, pick }: { value?: VideoLookPalette; zh: boolean; pick: (palette: VideoLookPalette) => void }) {
  const [saved, setSaved] = useState<SavedPalette[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => setSaved(readSaved()), []);
  const create = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const { colors, thumb } = await paletteFromFile(file);
      if (!colors.length) throw new Error("empty");
      const palette: SavedPalette = { id: `custom-${Date.now()}`, name: zh ? `我的配色 ${saved.length + 1}` : `My palette ${saved.length + 1}`, colors, thumb };
      const next = [palette, ...saved];
      setSaved(next);
      writeSaved(next);
      pick({ id: palette.id, name: palette.name, colors });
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
  const rows: (SavedPalette & { image?: string })[] = [
    ...saved.map((row) => ({ ...row, image: row.thumb })),
    ...PALETTE_PRESETS.map((row) => ({ id: row.id, name: zh ? row.zh : row.en, colors: row.colors, image: row.image })),
  ];
  return (
    <>
      <div className="vlk-grid vlk-palettes">
        <div className="vlk-cell" style={{ "--i": 0 } as CSSProperties}>
          <button type="button" className="vlk-tile vlk-create" disabled={busy} onClick={() => input.current?.click()} aria-label={zh ? "创建配色：上传图片提取色卡" : "Create palette from an image"}>
            <span className="vlk-create-icon">{busy ? <Loader2 className="nc-spin" /> : <SwatchBook />}</span>
            <small>{zh ? "上传图片，自动提取色卡" : "Upload an image to extract colors"}</small>
          </button>
          <span className="vlk-label">{zh ? "创建配色" : "Create palette"}</span>
        </div>
        {rows.map((palette, index) => (
          <div className="vlk-cell" key={palette.id} style={{ "--i": index + 1 } as CSSProperties}>
            <button type="button" className="vlk-tile vlk-palette" aria-pressed={value?.id === palette.id} aria-label={palette.name}
              onClick={() => pick({ id: palette.id, name: palette.name, colors: palette.colors })}>
              <span className="vlk-still">{palette.image ? <img src={palette.image} alt="" draggable={false} loading="lazy" /> : null}</span>
              <ColorDots colors={palette.colors} />
            </button>
            <span className="vlk-label">{palette.name}</span>
            {palette.id.startsWith("custom-") && (
              <button type="button" className="vlk-remove" aria-label={zh ? `删除 ${palette.name}` : `Delete ${palette.name}`} onClick={() => remove(palette.id)}><X size={12} /></button>
            )}
          </div>
        ))}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(event) => create(event.target.files?.[0])} />
      {error && <p className="vlk-error" role="alert">{error}</p>}
    </>
  );
}

function StylePanel({ value, zh, pick }: { value?: string; zh: boolean; pick: (id: string) => void }) {
  const chosen = STYLE_PRESETS.findIndex((row) => row.id === value);
  const [active, setActive] = useState(chosen >= 0 ? chosen : 0);
  const swiper = useRef<SwiperInstance | null>(null);
  // Browsing selects: the centred card is the one Confirm applies.
  useEffect(() => pick(STYLE_PRESETS[active].id), [active, pick]);
  return (
    <div className="vlk-styles">
      <Swiper
        modules={[EffectCoverflow, Keyboard, Mousewheel]}
        effect="coverflow"
        centeredSlides
        slidesPerView="auto"
        initialSlide={active}
        speed={520}
        grabCursor
        keyboard={{ enabled: true }}
        mousewheel={{ forceToAxis: true }}
        coverflowEffect={{ rotate: 38, stretch: 0, depth: 220, modifier: 1, scale: 0.9, slideShadows: false }}
        onSwiper={(instance) => { swiper.current = instance; }}
        onSlideChange={(instance) => setActive(instance.activeIndex)}
        className="vlk-swiper"
      >
        {STYLE_PRESETS.map((style, index) => (
          <SwiperSlide key={style.id} className="vlk-slide">
            <button type="button" className="vlk-style-card" aria-label={zh ? style.zh : style.en} aria-current={index === active}
              tabIndex={index === active ? 0 : -1} onClick={() => swiper.current?.slideTo(index)}>
              <img src={style.image} alt="" draggable={false} />
            </button>
          </SwiperSlide>
        ))}
      </Swiper>
      <p className="vlk-style-name" aria-live="polite" key={STYLE_PRESETS[active].id}>{zh ? STYLE_PRESETS[active].zh : STYLE_PRESETS[active].en}</p>
      <nav className="vlk-pager" aria-label={zh ? "切换风格" : "Browse styles"}>
        <button type="button" className="vlk-arrow" aria-label={zh ? "上一个" : "Previous"} disabled={active === 0} onClick={() => swiper.current?.slidePrev()}><ChevronLeft /></button>
        <span className="vlk-bullets">
          {STYLE_PRESETS.map((style, index) => (
            <button type="button" key={style.id} aria-label={zh ? style.zh : style.en} aria-current={index === active} onClick={() => swiper.current?.slideTo(index)} />
          ))}
        </span>
        <button type="button" className="vlk-arrow" aria-label={zh ? "下一个" : "Next"} disabled={active === STYLE_PRESETS.length - 1} onClick={() => swiper.current?.slideNext()}><ChevronRight /></button>
      </nav>
    </div>
  );
}

function CameraPanel({ value, zh, pick }: { value?: string; zh: boolean; pick: (id: string) => void }) {
  return (
    <div className="vlk-grid vlk-cameras">
      {CAMERA_MOVES.map((move, index) => (
        <div className="vlk-cell" key={move.id} style={{ "--i": index } as CSSProperties}>
          <button type="button" className="vlk-tile vlk-camera" aria-pressed={value === move.id} aria-label={zh ? move.zh : move.en} onClick={() => pick(move.id)}>
            <span className="vlk-camera-view"><img src={CAMERA_SCENE} alt="" data-move={move.id} draggable={false} /></span>
          </button>
          <span className="vlk-label">{zh ? move.zh : move.en}</span>
        </div>
      ))}
    </div>
  );
}

type Panel = "palette" | "style" | "camera";

/** The 配色 / 风格 / 运镜 row above a video node's prompt. */
export function VideoLookBar({ look, zh, onChange }: { look?: VideoLook; zh: boolean; onChange: (look: VideoLook | undefined) => void }) {
  const [open, setOpen] = useState<Panel | null>(null);
  const [draft, setDraft] = useState<VideoLook>({});
  const stylePick = useStablePick(setDraft);
  const update = (changes: Partial<VideoLook>) => {
    const next: VideoLook = { ...look, ...changes };
    for (const key of Object.keys(next) as (keyof VideoLook)[]) if (next[key] === undefined) delete next[key];
    onChange(Object.keys(next).length ? next : undefined);
  };
  const show = (panel: Panel) => { setDraft(look ?? {}); setOpen(panel); };
  const confirm = () => {
    if (open === "palette") update({ palette: draft.palette });
    if (open === "style") update({ style: draft.style });
    if (open === "camera") update({ camera: draft.camera });
    setOpen(null);
  };
  const changed = open === "palette" ? draft.palette?.id !== look?.palette?.id
    : open === "style" ? draft.style !== look?.style
    : open === "camera" ? draft.camera !== look?.camera : false;
  const style = findStyle(look?.style);
  const camera = findCamera(look?.camera);
  const labels = { palette: zh ? "配色" : "Palette", style: zh ? "风格" : "Style", camera: zh ? "运镜" : "Camera" };
  const lang = zh ? "zh" : "en";
  const pack = lookDirections(look, lang);
  const add = <span className="vlk-add">{zh ? "添加" : "Add"}<Plus size={12} /></span>;
  const slot = (panel: Panel, icon: ReactNode, value: string | undefined, clear: () => void) => (
    <div className="vlk-slot" data-filled={value ? "" : undefined}>
      <button type="button" className="vlk-card" aria-label={labels[panel]} aria-haspopup="dialog" onClick={() => show(panel)}>
        <span className="vlk-icon">{icon}</span>
        <span className="vlk-text"><small>{labels[panel]}</small>{value ? <b>{value}</b> : add}</span>
      </button>
      {value && <button type="button" className="vlk-clear" aria-label={zh ? `清除${labels[panel]}` : `Clear ${labels[panel]}`} onClick={clear}><X size={12} /></button>}
    </div>
  );
  return (
    <fieldset className="vlk-bar" aria-label={zh ? "配色、风格与运镜" : "Palette, style and camera"}>
      {slot("palette", look?.palette
        ? <span className="vlk-mini-dots">{look.palette.colors.slice(0, 4).map((color, index) => <i key={`${color}-${index}`} style={{ background: color }} />)}</span>
        : <img src={PALETTE_PRESETS[0].image} alt="" />, look?.palette?.name, () => update({ palette: undefined }))}
      {slot("style", <img src={(style ?? STYLE_PRESETS[0]).image} alt="" />, style ? (zh ? style.zh : style.en) : undefined, () => update({ style: undefined }))}
      {slot("camera", <img src={CAMERA_SCENE} alt="" data-move={camera?.id} />, camera ? (zh ? camera.zh : camera.en) : undefined, () => update({ camera: undefined }))}
      {pack && (
        <details className="vlk-pack">
          <summary>{zh ? "查看生成时追加的提示词" : "See the prompt added at generation"}</summary>
          <p>{pack}</p>
          <small>{zh ? "按你写的提示词语言自动用中文或英文" : "Added in Chinese or English to match your prompt"}</small>
        </details>
      )}
      <LookDialog open={open === "palette"} onOpenChange={(value) => !value && setOpen(null)} title={labels.palette} zh={zh} canConfirm={changed} onConfirm={confirm}
        preview={paletteDirection(draft.palette, lang)}>
        <PalettePanel zh={zh} value={draft.palette} pick={(palette) => setDraft((prev) => ({ ...prev, palette }))} />
      </LookDialog>
      <LookDialog open={open === "style"} onOpenChange={(value) => !value && setOpen(null)} title={labels.style} zh={zh} canConfirm={changed} onConfirm={confirm} wide
        preview={styleDirection(draft.style, lang)}>
        <StylePanel zh={zh} value={draft.style} pick={stylePick} />
      </LookDialog>
      <LookDialog open={open === "camera"} onOpenChange={(value) => !value && setOpen(null)} title={labels.camera} zh={zh} canConfirm={changed} onConfirm={confirm}
        preview={cameraDirection(draft.camera, lang)}>
        <CameraPanel zh={zh} value={draft.camera} pick={(camera) => setDraft((prev) => ({ ...prev, camera }))} />
      </LookDialog>
    </fieldset>
  );
}

/** A stable setter for the style carousel, which reports the centred card on every change. */
function useStablePick(setDraft: (update: (prev: VideoLook) => VideoLook) => void) {
  const ref = useRef<(id: string) => void>(() => {});
  ref.current = (id: string) => setDraft((prev) => (prev.style === id ? prev : { ...prev, style: id }));
  const [pick] = useState(() => (id: string) => ref.current(id));
  return pick;
}

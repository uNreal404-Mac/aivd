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
  findLens,
  findStyle,
  LENS_PRESETS,
  lensDirection,
  lookDirections,
  MAX_CAMERA_MOVES,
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

/** Camera moves are picked in order (up to MAX_CAMERA_MOVES); each tile shows its place in the sequence. */
function CameraPanel({ value, zh, pick }: { value?: string[]; zh: boolean; pick: (ids: string[]) => void }) {
  const chosen = value ?? [];
  const full = chosen.length >= MAX_CAMERA_MOVES;
  const toggle = (id: string) => pick(chosen.includes(id) ? chosen.filter((row) => row !== id) : full ? chosen : [...chosen, id]);
  return (
    <>
      <p className="vlk-hint">{zh
        ? `可按顺序选择最多 ${MAX_CAMERA_MOVES} 个运镜，生成时依次衔接成一个连续镜头（已选 ${chosen.length}/${MAX_CAMERA_MOVES}）`
        : `Pick up to ${MAX_CAMERA_MOVES} moves in order; they play one after another in a single shot (${chosen.length}/${MAX_CAMERA_MOVES})`}</p>
      <div className="vlk-grid vlk-cameras">
        {CAMERA_MOVES.map((move, index) => {
          const order = chosen.indexOf(move.id);
          return (
            <div className="vlk-cell" key={move.id} style={{ "--i": index } as CSSProperties}>
              <button type="button" className="vlk-tile vlk-camera" aria-pressed={order >= 0} aria-label={zh ? move.zh : move.en}
                disabled={full && order < 0} onClick={() => toggle(move.id)}>
                <span className="vlk-camera-view"><img src={CAMERA_SCENE} alt="" data-move={move.id} draggable={false} /></span>
                {order >= 0 && <span className="vlk-order" aria-hidden="true">{order + 1}</span>}
              </button>
              <span className="vlk-label">{zh ? move.zh : move.en}</span>
            </div>
          );
        })}
      </div>
    </>
  );
}

function LensPanel({ value, zh, pick }: { value?: string; zh: boolean; pick: (id: string) => void }) {
  return (
    <div className="vlk-grid vlk-lenses">
      {LENS_PRESETS.map((lens, index) => (
        <div className="vlk-cell" key={lens.id} style={{ "--i": index } as CSSProperties}>
          <button type="button" className="vlk-tile vlk-lens" aria-pressed={value === lens.id} aria-label={zh ? lens.zh : lens.en} onClick={() => pick(lens.id)}>
            <span className="vlk-still"><img src={lens.image} alt="" draggable={false} loading="lazy" /></span>
          </button>
          <span className="vlk-label">{zh ? lens.zh : lens.en}</span>
        </div>
      ))}
    </div>
  );
}

type Panel = "palette" | "style" | "lens" | "camera";

const sameList = (a?: string[], b?: string[]) => (a ?? []).join("|") === (b ?? []).join("|");

/** The 配色 / 风格 / 镜头 / 运镜 row above a generation node's prompt. Image nodes have no camera moves. */
export function VideoLookBar({ look, zh, onChange, kind = "video" }: {
  look?: VideoLook;
  zh: boolean;
  onChange: (look: VideoLook | undefined) => void;
  kind?: "video" | "image";
}) {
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
    if (open === "lens") update({ lens: draft.lens });
    if (open === "camera") update({ cameras: draft.cameras?.length ? draft.cameras : undefined });
    setOpen(null);
  };
  const changed = open === "palette" ? draft.palette?.id !== look?.palette?.id
    : open === "style" ? draft.style !== look?.style
    : open === "lens" ? draft.lens !== look?.lens
    : open === "camera" ? !sameList(draft.cameras, look?.cameras) : false;
  const style = findStyle(look?.style);
  const lens = findLens(look?.lens);
  const moves = kind === "video" ? (look?.cameras ?? []).flatMap((id) => findCamera(id) ?? []) : [];
  const labels = { palette: zh ? "配色" : "Palette", style: zh ? "风格" : "Style", lens: zh ? "镜头" : "Lens", camera: zh ? "运镜" : "Camera" };
  const lang = zh ? "zh" : "en";
  const pack = lookDirections(look, lang, kind);
  const add = <span className="vlk-add">{zh ? "添加" : "Add"}<Plus size={12} /></span>;
  const slot = (panel: Panel, icon: ReactNode, value: string | undefined, clear: () => void, title?: string) => (
    <div className="vlk-slot" data-filled={value ? "" : undefined}>
      <button type="button" className="vlk-card" aria-label={labels[panel]} title={title} aria-haspopup="dialog" onClick={() => show(panel)}>
        <span className="vlk-icon">{icon}</span>
        <span className="vlk-text"><small>{labels[panel]}</small>{value ? <b>{value}</b> : add}</span>
      </button>
      {value && <button type="button" className="vlk-clear" aria-label={zh ? `清除${labels[panel]}` : `Clear ${labels[panel]}`} onClick={clear}><X size={12} /></button>}
    </div>
  );
  const moveNames = moves.map((move) => (zh ? move.zh : move.en));
  const moveLabel = moveNames.length > 1 ? `${moveNames[0]} +${moveNames.length - 1}` : moveNames[0];
  return (
    <fieldset className="vlk-bar" data-kind={kind} aria-label={kind === "video" ? (zh ? "配色、风格、镜头与运镜" : "Palette, style, lens and camera") : (zh ? "配色、风格与镜头" : "Palette, style and lens")}>
      {slot("palette", look?.palette
        ? <span className="vlk-mini-dots">{look.palette.colors.slice(0, 4).map((color, index) => <i key={`${color}-${index}`} style={{ background: color }} />)}</span>
        : <img src={PALETTE_PRESETS[0].image} alt="" />, look?.palette?.name, () => update({ palette: undefined }))}
      {slot("style", <img src={(style ?? STYLE_PRESETS[0]).image} alt="" />, style ? (zh ? style.zh : style.en) : undefined, () => update({ style: undefined }))}
      {slot("lens", <img src={(lens ?? LENS_PRESETS[0]).image} alt="" />, lens ? (zh ? lens.zh : lens.en) : undefined, () => update({ lens: undefined }))}
      {kind === "video" && slot("camera", <img src={CAMERA_SCENE} alt="" data-move={moves[0]?.id} />, moveLabel, () => update({ cameras: undefined }), moveNames.join(" → ") || undefined)}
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
      <LookDialog open={open === "lens"} onOpenChange={(value) => !value && setOpen(null)} title={labels.lens} zh={zh} canConfirm={changed} onConfirm={confirm}
        preview={lensDirection(draft.lens, lang)}>
        <LensPanel zh={zh} value={draft.lens} pick={(id) => setDraft((prev) => ({ ...prev, lens: id }))} />
      </LookDialog>
      {kind === "video" && (
        <LookDialog open={open === "camera"} onOpenChange={(value) => !value && setOpen(null)} title={labels.camera} zh={zh} canConfirm={changed} onConfirm={confirm}
          preview={cameraDirection(draft.cameras, lang)}>
          <CameraPanel zh={zh} value={draft.cameras} pick={(cameras) => setDraft((prev) => ({ ...prev, cameras }))} />
        </LookDialog>
      )}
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

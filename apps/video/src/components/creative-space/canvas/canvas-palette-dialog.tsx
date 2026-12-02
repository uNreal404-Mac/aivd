"use client";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { VIDEO_PALETTES } from "@/lib/creative-space/video-palettes";
import "./canvas-palette-dialog.css";

export function CanvasPaletteDialog({ open, onOpenChange, selected, onSelect, zh }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selected?: string;
  onSelect: (id?: string) => void;
  zh: boolean;
}) {
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="nci-palette-dialog nodrag nopan nowheel" aria-describedby={undefined}>
      <div className="nci-palette-header">
        <DialogTitle>{zh ? "配色" : "Color palettes"}</DialogTitle>
        {selected && <button type="button" className="nci-palette-clear" onClick={() => { onSelect(); onOpenChange(false); }}>
          {zh ? "清除配色" : "Clear palette"}
        </button>}
      </div>
      <div className="nci-palette-grid">
        {VIDEO_PALETTES.map(palette => <button type="button" key={palette.id} className="nci-palette-card"
          aria-pressed={selected === palette.id} aria-label={`${palette.id} ${zh ? palette.zh : palette.en}`}
          onClick={() => { onSelect(palette.id); onOpenChange(false); }}>
          <span className="nci-palette-image"><img src={palette.image} alt="" loading="lazy" /></span>
          <span className="nci-palette-swatches" aria-hidden="true">
            {palette.colors.map(color => <span key={color} style={{ backgroundColor: color }} />)}
          </span>
          <span className="nci-palette-name">{zh ? palette.zh : palette.en}</span>
        </button>)}
      </div>
    </DialogContent>
  </Dialog>;
}

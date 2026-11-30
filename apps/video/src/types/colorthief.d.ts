declare module "colorthief/dist/color-thief.mjs" {
  const ColorThief: new () => {
    getPalette(img: HTMLImageElement, count?: number, quality?: number): [number, number, number][] | null;
  };
  export default ColorThief;
}

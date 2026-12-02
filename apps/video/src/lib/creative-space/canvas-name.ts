/** Use the first free default name; manually renamed canvases release their number. */
export function nextCanvasName(names: readonly string[], zh: boolean): string {
  const used = new Set(names.map((name) => name.trim().toLowerCase()));
  let number = 1;
  while (used.has(zh ? `画布${number}` : `canvas ${number}`)) number += 1;
  return zh ? `画布${number}` : `Canvas ${number}`;
}

/** Authenticated same-origin download for a generated media file. */
export function generatedDownloadUrl(uuid: string, index = 0): string {
  return `/api/v1/creative-space/asset?uuid=${encodeURIComponent(uuid)}&index=${index}&download=1`;
}

type SaveHandle = { createWritable: () => Promise<WritableStream<Uint8Array>> };
const SAVE_DB = "aivd-canvas-download-location";
let lastSaveHandle: SaveHandle | undefined;
let saveLocationLoaded = false;

export function supportsCanvasSavePicker(): boolean {
  return typeof window !== "undefined" && typeof (window as Window & { showSaveFilePicker?: unknown }).showSaveFilePicker === "function";
}

function openSaveDb(onReady: (db: IDBDatabase) => void) {
  try {
    const request = indexedDB.open(SAVE_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("location");
    request.onsuccess = () => onReady(request.result);
  } catch { /* The picker still works without remembered locations. */ }
}

/** Load the last chosen folder before the user clicks a download button. */
export function loadSaveLocation() {
  if (saveLocationLoaded || typeof indexedDB === "undefined") return;
  saveLocationLoaded = true;
  openSaveDb((db) => {
    const request = db.transaction("location", "readonly").objectStore("location").get("last-file");
    request.onsuccess = () => { if (!lastSaveHandle) lastSaveHandle = request.result as SaveHandle | undefined; db.close(); };
    request.onerror = () => db.close();
  });
}

function rememberSaveLocation(handle: SaveHandle) {
  lastSaveHandle = handle;
  if (typeof indexedDB === "undefined") return;
  openSaveDb((db) => {
    const transaction = db.transaction("location", "readwrite");
    transaction.objectStore("location").put(handle, "last-file");
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => db.close();
  });
}

/** Open the native save dialog first, then stream the chosen media to disk. */
export async function downloadCanvasMedia(url: string, name: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  const picker = (window as Window & { showSaveFilePicker?: (options: { id: string; suggestedName: string; startIn?: SaveHandle }) => Promise<SaveHandle> }).showSaveFilePicker;
  if (!picker) {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    return;
  }
  const handle = await picker.call(window, { id: "aivd-canvas-media", suggestedName: name, ...(lastSaveHandle ? { startIn: lastSaveHandle } : {}) });
  rememberSaveLocation(handle);
  const response = await fetchImpl(url);
  if (!response.ok || !response.body) throw new Error("Download failed");
  await response.body.pipeTo(await handle.createWritable());
}

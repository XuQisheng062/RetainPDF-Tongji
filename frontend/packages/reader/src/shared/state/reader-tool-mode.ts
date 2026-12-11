// 画笔和文字高亮同一时间只开一个（2026-12-02）：进了高亮模式就退出画笔，反过来也一样。
// 两个扩展各自管自己的状态，用一个窗口事件互相通知；不放进阅读页的贡献表，免得为了一次切换重画整个阅读页。
export type ReaderToolMode = "ink" | "highlight";

const READER_TOOL_MODE_EVENT = "retainpdf:reader-tool-mode";

export function announceReaderToolMode(mode: ReaderToolMode): void {
  try {
    if (typeof CustomEvent === "undefined" || typeof globalThis.dispatchEvent !== "function") return;
    globalThis.dispatchEvent(new CustomEvent<ReaderToolMode>(READER_TOOL_MODE_EVENT, { detail: mode }));
  } catch {
    // 没有 window（测试、SSR）就算了；两个工具的切换只在浏览器里有意义。
  }
}

export function subscribeReaderToolMode(listener: (mode: ReaderToolMode) => void): () => void {
  if (typeof globalThis.addEventListener !== "function") return () => {};
  const onEvent = (event: Event) => listener((event as CustomEvent<ReaderToolMode>).detail);
  globalThis.addEventListener(READER_TOOL_MODE_EVENT, onEvent);
  return () => globalThis.removeEventListener?.(READER_TOOL_MODE_EVENT, onEvent);
}

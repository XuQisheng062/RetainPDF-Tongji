// 选字高亮的位置（2026-12-02）：选区在屏幕上的色带 → 这一页宽高的比例（0–1）。
// 和画笔一样按页、按栏存比例，缩放、切模式、换皮肤都不错位。高亮只画不接鼠标，选字照常。
export type HighlightRect = [number, number, number, number];

export type HighlightScreenRect = { left: number; top: number; right: number; bottom: number };

export type HighlightPageBounds = { left: number; top: number; width: number; height: number };

const ROUND = 100000;
const MIN_SIDE = 0.001;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function round(value: number): number {
  return Math.round(value * ROUND) / ROUND;
}

/** 一串屏幕色带 → [x0, y0, x1, y1]（相对书页左上角、按页宽高归一）。空框、和书页不相交的丢掉。 */
export function normalizeHighlightRects(
  rects: readonly HighlightScreenRect[],
  page: HighlightPageBounds,
): HighlightRect[] {
  if (!Number.isFinite(page.width) || !Number.isFinite(page.height) || page.width <= 0 || page.height <= 0) return [];
  const out: HighlightRect[] = [];
  for (const rect of rects) {
    if (![rect.left, rect.top, rect.right, rect.bottom].every(Number.isFinite)) continue;
    const x0 = clamp01((rect.left - page.left) / page.width);
    const y0 = clamp01((rect.top - page.top) / page.height);
    const x1 = clamp01((rect.right - page.left) / page.width);
    const y1 = clamp01((rect.bottom - page.top) / page.height);
    if (x1 - x0 < MIN_SIDE || y1 - y0 < MIN_SIDE) continue;
    out.push([round(x0), round(y0), round(x1), round(y1)]);
  }
  return out;
}

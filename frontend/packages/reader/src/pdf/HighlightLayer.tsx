// 一页书上的文字高亮（2026-12-02）：盖在文字层上面的一张 SVG，只画、不接鼠标（选字照常）。
// 每条色带是选区的行框，坐标按这一页宽高的比例存（hooks/use-reader-highlights.ts）。
import type { ReactElement } from "react";

import { ANNOTATION_COLOR, type ReaderHighlight } from "../hooks/use-reader-highlights.js";

export const READER_HIGHLIGHT_LAYER_CLASS = "reader-highlight-layer";

export function HighlightLayer({ page, pane, width, height, highlights }: {
  page: number;
  pane: "source" | "translated" | "compare";
  width: number;
  height: number;
  highlights: readonly ReaderHighlight[];
}): ReactElement | null {
  const items = highlights.filter((highlight) => highlight.page === page && highlight.pane === pane);
  if (!items.length) return null;
  return (
    <svg
      className={READER_HIGHLIGHT_LAYER_CLASS}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
    >
      {items.flatMap((highlight) => highlight.rects.map(([x0, y0, x1, y1], index) => (
        <rect
          key={`${highlight.id}:${index}`}
          className="reader-highlight-rect"
          data-highlight-id={highlight.id}
          data-highlight-color={highlight.color}
          data-highlight-note={highlight.note ? "true" : undefined}
          x={x0 * width}
          y={y0 * height}
          width={Math.max(0, (x1 - x0) * width)}
          height={Math.max(0, (y1 - y0) * height)}
          rx={Math.min(3, Math.max(0.5, width * 0.0015))}
          style={{ fill: highlight.color === ANNOTATION_COLOR ? "var(--reader-annotation-highlight, #f1e3bb)" : `var(--${highlight.color})` }}
        />
      )))}
    </svg>
  );
}

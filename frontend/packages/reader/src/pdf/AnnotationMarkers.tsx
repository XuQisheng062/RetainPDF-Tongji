// 页边的评注标记（2026-12-02，用户：旁边写自己的小感悟，类似小说阅读器写评论）。
// 每条有 note 的高亮在它第一行右侧放一个米黄色小圆标；点了打开评注输入框（HighlightExtension 画）。
import type { ReactElement } from "react";
import { MessageSquare } from "lucide-react";

import type { ReaderHighlight } from "../hooks/use-reader-highlights.js";

export const READER_ANNOTATION_MARKERS_CLASS = "reader-annotation-markers";

export function AnnotationMarkers({ page, pane, width, height, highlights, onOpen }: {
  page: number;
  pane: "source" | "translated" | "compare";
  width: number;
  height: number;
  highlights: readonly ReaderHighlight[];
  onOpen: (highlight: ReaderHighlight, anchor: { left: number; top: number; right: number; bottom: number }) => void;
}): ReactElement | null {
  const items = highlights.filter((highlight) => highlight.page === page
    && highlight.pane === pane
    && Boolean(highlight.note?.trim())
    && Boolean(highlight.rects.length));
  if (!items.length) return null;
  return (
    <div className={READER_ANNOTATION_MARKERS_CLASS} style={{ width, height }}>
      {items.map((highlight) => {
        const first = highlight.rects[0];
        const top = first ? first[1] * height : 0;
        return (
          <button
            key={highlight.id}
            type="button"
            className="reader-annotation-marker"
            title="查看/编辑评注"
            aria-label="查看/编辑评注"
            data-annotation-id={highlight.id}
            style={{ top }}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onOpen(highlight, event.currentTarget.getBoundingClientRect());
            }}
          >
            <MessageSquare size={12} strokeWidth={2} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

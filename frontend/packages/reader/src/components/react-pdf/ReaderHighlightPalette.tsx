// 文字高亮的颜色和清理（2026-12-02）：底栏「高亮 ▾」弹出的那一排。选字后浮条上的「高亮」用这里的颜色；
// 右键菜单不另放一排，选字后在浮条上点就够了。样式和画笔那一排共用（ink.css 的 reader-ink-bar / reader-ink-color）。
import type { ReactElement } from "react";
import { Redo2, Trash2, Undo2 } from "lucide-react";
import { Button } from "@retainpdf/ui";

import { HIGHLIGHT_COLORS, type ReaderHighlights } from "../../hooks/use-reader-highlights.js";

export function ReaderHighlightMenuSection({ highlights, page = 0, onPick }: {
  highlights: ReaderHighlights;
  page?: number;
  onPick: () => void;
}): ReactElement {
  return (
    <div className="reader-ink-bar is-menu" role="menu" aria-label="高亮">
      {HIGHLIGHT_COLORS.map((color) => (
        <Button
          key={color.key}
          className="reader-ink-color"
          aria-label={`${color.label}色高亮`}
          title={`${color.label}色高亮`}
          aria-pressed={highlights.color === color.key}
          data-highlight-color={color.key}
          style={{ color: `var(--${color.key})` }}
          onClick={() => {
            highlights.setColor(color.key);
            onPick();
          }}
        >
          <span aria-hidden />
        </Button>
      ))}
      <span className="reader-ink-sep" aria-hidden />
      <Button className="reader-ink-tool" aria-label="撤销高亮" title="撤销（⌘Z / Ctrl+Z）" onClick={() => { highlights.undo(); onPick(); }}>
        <Undo2 size={17} strokeWidth={2} aria-hidden />
      </Button>
      <Button className="reader-ink-tool" aria-label="重做高亮" title="重做（⌘Y / Ctrl+Y）" onClick={() => { highlights.redo(); onPick(); }}>
        <Redo2 size={17} strokeWidth={2} aria-hidden />
      </Button>
      {page > 0 ? (
        <Button
          className="reader-ink-tool"
          aria-label={`清掉第 ${page} 页的高亮`}
          title={`清掉第 ${page} 页的高亮`}
          onClick={() => { highlights.clearPage(page); onPick(); }}
        >
          <Trash2 size={17} strokeWidth={2} aria-hidden />
        </Button>
      ) : null}
    </div>
  );
}

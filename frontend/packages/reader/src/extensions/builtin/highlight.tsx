// 文字高亮作为内置扩展（2026-12-02，用户：标注只能用鼠标画，基于文本的高亮更符合习惯，原文、译文、图注、引用都要能高亮）。
// 登记：选字浮条和右键菜单里的「高亮 / 取消高亮」、底栏「高亮」按钮（颜色、撤销、清本页）、每页的高亮层。
// 高亮只画不接鼠标，选字、复制、提问照常；位置按页宽高的比例存（hooks/use-reader-highlights.ts）。
import { useMemo, useRef, type ReactElement } from "react";
import { Highlighter } from "lucide-react";

import { BAR_ICON } from "../../components/react-pdf/bar-icon.js";
import { ReaderHighlightMenuSection } from "../../components/react-pdf/ReaderHighlightPalette.js";
import { readPageSelectionSnapshot, type ReaderPageSelectionSnapshot } from "../../components/react-pdf/ReaderSelectionLayer.js";
import { useReaderHighlights, type ReaderHighlight, type ReaderHighlights } from "../../hooks/use-reader-highlights.js";
import { HighlightLayer } from "../../pdf/HighlightLayer.js";
import { useReaderApi, useReaderContribution } from "../registry.js";
import type { ReaderContribution, ReaderExtension, ReaderMenuItem } from "../types.js";

/** 选着同一段字时浮条上写「取消高亮」，否则「高亮」；没有选字就不出这一项。 */
export function highlightMenuItem(
  highlights: readonly ReaderHighlight[],
  selection: ReaderPageSelectionSnapshot | null,
  toggle: ReaderHighlights["toggle"],
): ReaderMenuItem | null {
  if (!selection || !selection.rects.length || !selection.text.trim()) return null;
  const existing = highlights.some((highlight) => highlight.page === selection.page
    && highlight.pane === selection.pane
    && highlight.text.trim() === selection.text.trim());
  return {
    key: "highlight",
    label: existing ? "取消高亮" : "高亮",
    hint: existing ? "去掉这段字的高亮" : "给选中的字加高亮",
    Icon: Highlighter,
    inSelectionBar: existing ? "取消高亮" : "高亮",
    onSelect: () => toggle({
      text: selection.text,
      page: selection.page,
      pane: selection.pane,
      rects: selection.rects,
    }),
  };
}

/** 高亮往贡献表里放的东西（单独拿出来，测试不用起整个扩展）。 */
export function highlightContribution(highlights: ReaderHighlights, currentPage: () => number): ReaderContribution {
  return {
    toolbarItems: [{
      key: "highlight",
      label: "高亮",
      title: "高亮：先选字，再点浮条上的「高亮」；这里换颜色、撤销、清本页",
      Icon: Highlighter,
      mark: (
        <span className="reader-ink-mark" aria-hidden>
          <Highlighter {...BAR_ICON} />
          <span className="reader-ink-dot" style={{ background: `var(--${highlights.color})` }} />
        </span>
      ),
      place: "bottom",
      popup: (done) => <ReaderHighlightMenuSection highlights={highlights} page={currentPage()} onPick={done} />,
    }],
    menuItems: () => {
      const item = highlightMenuItem(highlights.highlights, readPageSelectionSnapshot(), highlights.toggle);
      return item ? [item] : [];
    },
    pageLayer: ({ page, pane, width, height, active }) => (active
      ? <HighlightLayer page={page} pane={pane} width={width} height={height} highlights={highlights.highlights} />
      : null),
  };
}

function HighlightExtension(): ReactElement | null {
  const api = useReaderApi();
  const highlights = useReaderHighlights(api.resetKey);
  const page = useRef(api.currentPage);
  page.current = api.currentPage;
  const contribution = useMemo(() => highlightContribution(highlights, () => page.current()), [highlights]);
  useReaderContribution(contribution);
  return null;
}

export const readerHighlightExtension: ReaderExtension = { id: "highlight", title: "高亮", Component: HighlightExtension };

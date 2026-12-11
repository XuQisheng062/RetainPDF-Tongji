// 文字高亮作为内置扩展（2026-12-02，用户：标注只能用鼠标画，基于文本的高亮更符合习惯，原文、译文、图注、引用都要能高亮）。
// 登记：选字浮条和右键菜单里的「高亮 / 取消高亮」、底栏「高亮」按钮（主按钮进出高亮模式，▾ 换颜色、撤销、清本页）、每页的高亮层。
// 高亮模式（2026-12-02 用户要的，和画笔一样）：开着时在书页上选字，松手就自动高亮；Esc 退出。
// 高亮只画不接鼠标，选字、复制、提问照常；位置按页宽高的比例存（hooks/use-reader-highlights.ts）。
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { Highlighter, MessageSquareText } from "lucide-react";

import { BAR_ICON } from "../../components/react-pdf/bar-icon.js";
import { ReaderAnnotationComposer, type AnnotationAnchor } from "../../components/react-pdf/ReaderAnnotationComposer.js";
import { ReaderHighlightMenuSection } from "../../components/react-pdf/ReaderHighlightPalette.js";
import { readPageSelectionSnapshot, type ReaderPageSelectionSnapshot } from "../../components/react-pdf/ReaderSelectionLayer.js";
import { HIGHLIGHT_COLORS, useReaderHighlights, type ReaderHighlight, type ReaderHighlights } from "../../hooks/use-reader-highlights.js";
import { AnnotationMarkers } from "../../pdf/AnnotationMarkers.js";
import { HighlightLayer } from "../../pdf/HighlightLayer.js";
import { registerReaderColorCycle } from "../../shared/state/reader-color-cycle.js";
import { announceReaderToolMode, subscribeReaderToolMode } from "../../shared/state/reader-tool-mode.js";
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

/** 选着字时浮条/右键里的「评注」；同一段已经有评注就写「编辑评注」。 */
export function annotationMenuItem(
  highlights: readonly ReaderHighlight[],
  selection: ReaderPageSelectionSnapshot | null,
  annotate: (selection: ReaderPageSelectionSnapshot) => void,
): ReaderMenuItem | null {
  if (!selection || !selection.rects.length || !selection.text.trim()) return null;
  const existing = highlights.find((highlight) => highlight.page === selection.page
    && highlight.pane === selection.pane
    && highlight.text.trim() === selection.text.trim()
    && Boolean(highlight.note?.trim()));
  return {
    key: "annotation",
    label: existing ? "编辑评注" : "评注",
    hint: existing ? "改这段字的评注" : "在页边写一段自己的感悟",
    Icon: MessageSquareText,
    inSelectionBar: existing ? "编辑评注" : "评注",
    onSelect: () => annotate(selection),
  };
}

/** 高亮往贡献表里放的东西（单独拿出来，测试不用起整个扩展）。 */
export function highlightContribution(
  highlights: ReaderHighlights,
  currentPage: () => number,
  onAnnotate: (selection: ReaderPageSelectionSnapshot) => void,
  onOpenNote: (highlight: ReaderHighlight, anchor: AnnotationAnchor) => void,
): ReaderContribution {
  return {
    toolbarItems: [{
      key: "highlight",
      label: "高亮",
      title: "高亮模式：进入后在书页上选字就自动高亮（Esc 退出）；旁边的 ▾ 换颜色、撤销、清本页",
      Icon: Highlighter,
      mark: (
        <span className="reader-ink-mark" aria-hidden>
          <Highlighter {...BAR_ICON} />
          <span className="reader-ink-dot" style={{ background: `var(--${highlights.color})` }} />
        </span>
      ),
      place: "bottom",
      pressed: highlights.mode,
      onClick: () => highlights.setMode(!highlights.mode),
      dropdown: (done) => <ReaderHighlightMenuSection highlights={highlights} page={currentPage()} onPick={done} />,
    }],
    shortcuts: [{ keys: "Esc", desc: "退出高亮模式" }],
    menuItems: () => {
      const selection = readPageSelectionSnapshot();
      const items: ReaderMenuItem[] = [];
      const item = highlightMenuItem(highlights.highlights, selection, highlights.toggle);
      if (item) items.push(item);
      const annotation = annotationMenuItem(highlights.highlights, selection, onAnnotate);
      if (annotation) items.push(annotation);
      return items;
    },
    pageLayer: ({ page, pane, width, height, active }) => (active
      ? (
          <>
            <HighlightLayer page={page} pane={pane} width={width} height={height} highlights={highlights.highlights} />
            <AnnotationMarkers page={page} pane={pane} width={width} height={height} highlights={highlights.highlights} onOpen={onOpenNote} />
          </>
        )
      : null),
  };
}

type ComposerState =
  | { kind: "new"; selection: ReaderPageSelectionSnapshot }
  | { kind: "edit"; highlight: ReaderHighlight; anchor: AnnotationAnchor };

function HighlightExtension(): ReactElement | null {
  const api = useReaderApi();
  const highlights = useReaderHighlights(api.resetKey);
  const [composer, setComposer] = useState<ComposerState | null>(null);
  const current = useRef(highlights);
  current.current = highlights;
  const page = useRef(api.currentPage);
  page.current = api.currentPage;
  const beginAnnotation = useCallback((selection: ReaderPageSelectionSnapshot) => {
    setComposer({ kind: "new", selection });
  }, []);
  const openNote = useCallback((highlight: ReaderHighlight, anchor: AnnotationAnchor) => {
    setComposer({ kind: "edit", highlight, anchor });
  }, []);
  const contribution = useMemo(
    () => highlightContribution(highlights, () => page.current(), beginAnnotation, openNote),
    [highlights, beginAnnotation, openNote],
  );
  useReaderContribution(contribution);

  // 画笔和高亮同一时间只开一个：进高亮告诉画笔退出，画笔开了这边也退出。
  useEffect(() => {
    if (highlights.mode) announceReaderToolMode("highlight");
  }, [highlights.mode]);
  useEffect(() => subscribeReaderToolMode((mode) => {
    if (mode !== "highlight" && current.current.mode) current.current.setMode(false);
  }), []);
  // Ctrl+Shift+C：轮换高亮的四个颜色（画笔扩展也登记了自己的）。
  useEffect(() => registerReaderColorCycle("highlight", () => {
    const index = HIGHLIGHT_COLORS.findIndex((entry) => entry.key === highlights.color);
    highlights.setColor(HIGHLIGHT_COLORS[(index + 1) % HIGHLIGHT_COLORS.length].key);
  }), [highlights.color, highlights.setColor]);
  // 高亮模式：松手后把这次选中的字加进高亮（没有才加，已有不动）。等选字层把公式撑完再取。
  useEffect(() => {
    if (!highlights.mode) return undefined;
    const onPointerUp = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const target = event.target as Element | null;
      if (target?.closest?.(".reader-selection-bar, .reader-bar-tools, .reader-ink-bar, input, textarea, select, [contenteditable='true']")) return;
      setTimeout(() => {
        const picked = readPageSelectionSnapshot();
        if (picked) current.current.highlight(picked);
      }, 0);
    };
    window.addEventListener("pointerup", onPointerUp);
    return () => window.removeEventListener("pointerup", onPointerUp);
  }, [highlights.mode]);
  // Esc 退出高亮模式（快捷键说明里也写着）。
  useEffect(() => {
    if (!highlights.mode) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") current.current.setMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [highlights.mode]);
  if (!composer) return null;
  if (composer.kind === "new") {
    return (
      <ReaderAnnotationComposer
        quote={composer.selection.text}
        note=""
        anchor={composer.selection.anchor}
        onSave={(note) => {
          highlights.annotate(composer.selection, note);
          setComposer(null);
        }}
        onCancel={() => setComposer(null)}
      />
    );
  }
  return (
    <ReaderAnnotationComposer
      quote={composer.highlight.text}
      note={composer.highlight.note || ""}
      anchor={composer.anchor}
      onSave={(note) => {
        highlights.updateNote(composer.highlight.id, note);
        setComposer(null);
      }}
      onDelete={() => {
        highlights.remove(composer.highlight.id);
        setComposer(null);
      }}
      onCancel={() => setComposer(null)}
    />
  );
}

export const readerHighlightExtension: ReaderExtension = { id: "highlight", title: "高亮", Component: HighlightExtension };

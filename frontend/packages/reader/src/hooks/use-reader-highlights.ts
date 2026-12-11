// 阅读页文字高亮（2026-12-02，用户：标注只能用鼠标画，基于文本的高亮更符合习惯，原文、译文、图注、引用都要能高亮）。
//
// - 选字后点浮条上的「高亮」：把选区按行拆成色带，按这一页宽高的比例存下来（和画笔一样按页、按栏）。
// - 再选同一段（同页、同栏、同一段字）时浮条上写「取消高亮」，点一下删掉。
// - 存在 localStorage（retainpdf.reader.highlights.v1:<书>）；读写失败（无痕、清过站点数据）只在这次打开里有效。
//   以后接后端，换掉 load / save 两处就行。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { HighlightRect } from "../shared/content/highlight-geometry.js";
import { rememberReaderColorTool } from "../shared/state/reader-color-cycle.js";
import { clearReaderUndo, pushReaderUndo, redoLastReaderAction, undoLastReaderAction } from "../shared/state/reader-undo.js";

export type HighlightPane = "source" | "translated" | "compare";

export type ReaderHighlight = {
  id: string;
  page: number;
  pane: HighlightPane;
  /** 皮肤里的语义色名（CSS 变量），换皮肤跟着变；评注固定用 ANNOTATION_COLOR。 */
  color: string;
  /** 选区每行的色带，[x0, y0, x1, y1]，相对这一页宽高的比例。 */
  rects: HighlightRect[];
  /** 选中的字（再选同一段时认出来、取消高亮）。 */
  text: string;
  /** 评注：用户写的小感悟；有这一项的会在页边出现一个评注标记。 */
  note?: string;
};

export type ReaderHighlightInput = {
  page: number;
  pane: HighlightPane;
  rects: HighlightRect[];
  text: string;
  note?: string;
};

/** 评注默认的米黄色（不是普通高亮可选的颜色）。 */
export const ANNOTATION_COLOR = "beige";

export type HighlightColor = { key: string; label: string };

export const HIGHLIGHT_COLORS: readonly HighlightColor[] = [
  { key: "gold", label: "黄" },
  { key: "ok", label: "绿" },
  { key: "accent", label: "蓝" },
  { key: "danger", label: "红" },
];

export const HIGHLIGHT_STORE_PREFIX = "retainpdf.reader.highlights.v1:";
const HIGHLIGHT_COLOR_KEY = "retainpdf.reader.highlights.color";

function readColor(storage: StorageLike | null = defaultStorage()): string {
  try {
    const value = storage?.getItem(HIGHLIGHT_COLOR_KEY);
    return HIGHLIGHT_COLORS.some((color) => color.key === value) ? value! : HIGHLIGHT_COLORS[0].key;
  } catch {
    return HIGHLIGHT_COLORS[0].key;
  }
}

function writeColor(color: string, storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.setItem(HIGHLIGHT_COLOR_KEY, color);
  } catch {
    // 存不下就只在这次打开里用这个颜色。
  }
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): StorageLike | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function isPane(value: unknown): value is HighlightPane {
  return value === "source" || value === "translated" || value === "compare";
}

function isRect(value: unknown): value is HighlightRect {
  return Array.isArray(value) && value.length === 4 && value.every((part) => typeof part === "number" && Number.isFinite(part));
}

function normalizeHighlight(value: unknown): ReaderHighlight | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<ReaderHighlight>;
  if (typeof raw.id !== "string" || !raw.id) return null;
  if (typeof raw.page !== "number" || !Number.isInteger(raw.page) || raw.page < 1) return null;
  if (!isPane(raw.pane)) return null;
  if (typeof raw.color !== "string" || !raw.color) return null;
  if (typeof raw.text !== "string" || !raw.text.trim()) return null;
  if (!Array.isArray(raw.rects)) return null;
  const rects = raw.rects.filter(isRect);
  if (!rects.length) return null;
  const note = typeof raw.note === "string" && raw.note.trim() ? raw.note.trim() : undefined;
  return { id: raw.id, page: raw.page, pane: raw.pane, color: raw.color, rects, text: raw.text, ...(note ? { note } : {}) };
}

export function readHighlights(scope: string, storage: StorageLike | null = defaultStorage()): ReaderHighlight[] {
  if (!scope || !storage) return [];
  try {
    const raw = storage.getItem(HIGHLIGHT_STORE_PREFIX + scope);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(normalizeHighlight).filter((item): item is ReaderHighlight => item !== null) : [];
  } catch {
    return [];
  }
}

export function writeHighlights(scope: string, highlights: readonly ReaderHighlight[], storage: StorageLike | null = defaultStorage()): void {
  if (!scope || !storage) return;
  try {
    if (highlights.length) storage.setItem(HIGHLIGHT_STORE_PREFIX + scope, JSON.stringify(highlights));
    else storage.removeItem(HIGHLIGHT_STORE_PREFIX + scope);
  } catch {
    // 存不下就只在这次打开里有效。
  }
}

function sameText(left: string, right: string): boolean {
  return left.trim() === right.trim();
}

/** 这一页这一栏里选的是不是同一段字。 */
export function findHighlightForSelection(
  highlights: readonly ReaderHighlight[],
  selection: Pick<ReaderHighlightInput, "page" | "pane" | "text">,
): ReaderHighlight | undefined {
  return highlights.find((highlight) => highlight.page === selection.page
    && highlight.pane === selection.pane
    && sameText(highlight.text, selection.text));
}

export function removeHighlightFromList(highlights: readonly ReaderHighlight[], id: string): ReaderHighlight[] {
  return highlights.filter((highlight) => highlight.id !== id);
}

export function clearPageHighlights(highlights: readonly ReaderHighlight[], page: number): ReaderHighlight[] {
  return highlights.filter((highlight) => highlight.page !== page);
}

function makeHighlight(selection: ReaderHighlightInput, color: string, makeId: () => string): ReaderHighlight {
  const note = selection.note?.trim();
  return {
    id: makeId(),
    page: selection.page,
    pane: selection.pane,
    color,
    rects: selection.rects,
    text: selection.text,
    ...(note ? { note } : {}),
  };
}

/** 高亮模式：选中的字还没有高亮就加一条，已有就不动（不再点一次取消）。 */
export function ensureHighlightInList(
  highlights: readonly ReaderHighlight[],
  selection: ReaderHighlightInput,
  options: { color: string; makeId?: () => string },
): ReaderHighlight[] {
  if (!selection.rects.length || !selection.text.trim()) return highlights as ReaderHighlight[];
  if (findHighlightForSelection(highlights, selection)) return highlights as ReaderHighlight[];
  const makeId = options.makeId ?? (() => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`);
  return [...highlights, makeHighlight(selection, options.color, makeId)];
}

export function toggleHighlightInList(
  highlights: readonly ReaderHighlight[],
  selection: ReaderHighlightInput,
  options: { color: string; makeId?: () => string },
): ReaderHighlight[] {
  const existing = findHighlightForSelection(highlights, selection);
  if (existing) return removeHighlightFromList(highlights, existing.id);
  if (!selection.rects.length || !selection.text.trim()) return highlights as ReaderHighlight[];
  const makeId = options.makeId ?? (() => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`);
  return [...highlights, makeHighlight(selection, options.color, makeId)];
}

/** 评注：同一段已有高亮就补上/改写评注，没有就加一条米黄色评注高亮。空评注不改。 */
export function annotateHighlightInList(
  highlights: readonly ReaderHighlight[],
  selection: ReaderHighlightInput,
  note: string,
  options: { makeId?: () => string } = {},
): ReaderHighlight[] {
  const text = note.trim();
  if (!text) return highlights as ReaderHighlight[];
  const existing = findHighlightForSelection(highlights, selection);
  if (existing) {
    return highlights.map((highlight) => (highlight.id === existing.id
      ? { ...highlight, color: ANNOTATION_COLOR, note: text }
      : highlight));
  }
  if (!selection.rects.length || !selection.text.trim()) return highlights as ReaderHighlight[];
  const makeId = options.makeId ?? (() => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`);
  return [...highlights, makeHighlight({ ...selection, note: text }, ANNOTATION_COLOR, makeId)];
}

export function updateHighlightNoteInList(
  highlights: readonly ReaderHighlight[],
  id: string,
  note: string,
): ReaderHighlight[] {
  const text = note.trim();
  if (!text) return highlights as ReaderHighlight[];
  return highlights.map((highlight) => (highlight.id === id
    ? { ...highlight, color: ANNOTATION_COLOR, note: text }
    : highlight));
}

export type ReaderHighlights = {
  color: string;
  highlights: ReaderHighlight[];
  /** 高亮模式：开着时选中的字自动高亮（再选同一段不会取消）。 */
  mode: boolean;
  setMode: (mode: boolean) => void;
  setColor: (color: string) => void;
  /** 选着同一段再点一次就取消；否则按当前颜色加一条。 */
  toggle: (selection: ReaderHighlightInput) => void;
  /** 高亮模式用：没有就加，已有不动。 */
  highlight: (selection: ReaderHighlightInput) => void;
  /** 评注：给选中的字写一段感悟（米黄色；已有高亮就补评注）。 */
  annotate: (selection: ReaderHighlightInput, note: string) => void;
  /** 改已有评注的文字。 */
  updateNote: (id: string, note: string) => void;
  remove: (id: string) => void;
  clearPage: (page: number) => void;
  undo: () => void;
  redo: () => void;
};

export function useReaderHighlights(scope: string): ReaderHighlights {
  const [color, setColorState] = useState(readColor);
  const [mode, setModeState] = useState(false);
  const [highlights, setHighlights] = useState<ReaderHighlight[]>(() => readHighlights(scope));
  const current = useRef(highlights);
  const setMode = useCallback((next: boolean) => {
    if (next) rememberReaderColorTool("highlight");
    setModeState(next);
  }, []);

  useEffect(() => {
    const loaded = readHighlights(scope);
    current.current = loaded;
    setHighlights(loaded);
    setModeState(false);
    // 换书：上一本的撤销步不能再把状态写回来。
    clearReaderUndo();
  }, [scope]);

  // 状态更新函数里不放副作用（StrictMode 会调两次）：按 ref 里的当前值算好再一次写进去。
  const commit = useCallback((updated: ReaderHighlight[]) => {
    current.current = updated;
    setHighlights(updated);
    writeHighlights(scope, updated);
  }, [scope]);
  const change = useCallback((next: (list: ReaderHighlight[]) => ReaderHighlight[]) => {
    const before = current.current;
    const updated = next(before);
    if (updated === before) return;
    // 全局撤销/重做的栈：恢复成这一步之前/之后的整份高亮。
    pushReaderUndo("highlight", () => commit(before), () => commit(updated));
    commit(updated);
  }, [commit]);

  const toggle = useCallback((selection: ReaderHighlightInput) => {
    rememberReaderColorTool("highlight");
    change((list) => toggleHighlightInList(list, selection, { color }));
  }, [change, color]);
  const highlight = useCallback((selection: ReaderHighlightInput) => {
    rememberReaderColorTool("highlight");
    change((list) => ensureHighlightInList(list, selection, { color }));
  }, [change, color]);
  const annotate = useCallback((selection: ReaderHighlightInput, note: string) => {
    rememberReaderColorTool("highlight");
    change((list) => annotateHighlightInList(list, selection, note));
  }, [change]);
  const updateNote = useCallback((id: string, note: string) => {
    rememberReaderColorTool("highlight");
    change((list) => updateHighlightNoteInList(list, id, note));
  }, [change]);
  const remove = useCallback((id: string) => {
    change((list) => removeHighlightFromList(list, id));
  }, [change]);
  const clearPage = useCallback((page: number) => {
    change((list) => (list.some((highlight) => highlight.page === page) ? clearPageHighlights(list, page) : list));
  }, [change]);
  const undo = useCallback(() => {
    // 底栏高亮的撤销只撤高亮；全局 Ctrl+Z 才按时间顺序跨笔画和高亮。
    undoLastReaderAction("highlight");
  }, []);
  const redo = useCallback(() => {
    redoLastReaderAction("highlight");
  }, []);
  const setColor = useCallback((next: string) => {
    if (!HIGHLIGHT_COLORS.some((color) => color.key === next)) return;
    rememberReaderColorTool("highlight");
    setColorState(next);
    writeColor(next);
  }, []);

  return useMemo(
    () => ({ color, highlights, mode, setMode, setColor, toggle, highlight, annotate, updateNote, remove, clearPage, undo, redo }),
    [color, highlights, mode, setMode, setColor, toggle, highlight, annotate, updateNote, remove, clearPage, undo, redo],
  );
}

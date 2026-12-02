// 阅读页文字高亮（2026-12-02，用户：标注只能用鼠标画，基于文本的高亮更符合习惯，原文、译文、图注、引用都要能高亮）。
//
// - 选字后点浮条上的「高亮」：把选区按行拆成色带，按这一页宽高的比例存下来（和画笔一样按页、按栏）。
// - 再选同一段（同页、同栏、同一段字）时浮条上写「取消高亮」，点一下删掉。
// - 存在 localStorage（retainpdf.reader.highlights.v1:<书>）；读写失败（无痕、清过站点数据）只在这次打开里有效。
//   以后接后端，换掉 load / save 两处就行。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { HighlightRect } from "../shared/content/highlight-geometry.js";

export type HighlightPane = "source" | "translated" | "compare";

export type ReaderHighlight = {
  id: string;
  page: number;
  pane: HighlightPane;
  /** 皮肤里的语义色名（CSS 变量），换皮肤跟着变。 */
  color: string;
  /** 选区每行的色带，[x0, y0, x1, y1]，相对这一页宽高的比例。 */
  rects: HighlightRect[];
  /** 选中的字（再选同一段时认出来、取消高亮）。 */
  text: string;
};

export type ReaderHighlightInput = {
  page: number;
  pane: HighlightPane;
  rects: HighlightRect[];
  text: string;
};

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
  return { id: raw.id, page: raw.page, pane: raw.pane, color: raw.color, rects, text: raw.text };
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

export function toggleHighlightInList(
  highlights: readonly ReaderHighlight[],
  selection: ReaderHighlightInput,
  options: { color: string; makeId?: () => string },
): ReaderHighlight[] {
  const existing = findHighlightForSelection(highlights, selection);
  if (existing) return removeHighlightFromList(highlights, existing.id);
  if (!selection.rects.length || !selection.text.trim()) return highlights as ReaderHighlight[];
  const makeId = options.makeId ?? (() => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`);
  return [...highlights, {
    id: makeId(),
    page: selection.page,
    pane: selection.pane,
    color: options.color,
    rects: selection.rects,
    text: selection.text,
  }];
}

export type ReaderHighlights = {
  color: string;
  highlights: ReaderHighlight[];
  setColor: (color: string) => void;
  /** 选着同一段再点一次就取消；否则按当前颜色加一条。 */
  toggle: (selection: ReaderHighlightInput) => void;
  remove: (id: string) => void;
  clearPage: (page: number) => void;
  undo: () => void;
};

export function useReaderHighlights(scope: string): ReaderHighlights {
  const [color, setColorState] = useState(readColor);
  const [highlights, setHighlights] = useState<ReaderHighlight[]>(() => readHighlights(scope));
  const current = useRef(highlights);
  const history = useRef<ReaderHighlight[][]>([]);

  useEffect(() => {
    const loaded = readHighlights(scope);
    current.current = loaded;
    setHighlights(loaded);
    history.current = [];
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
    history.current = [...history.current.slice(-49), before];
    commit(updated);
  }, [commit]);

  const toggle = useCallback((selection: ReaderHighlightInput) => {
    change((list) => toggleHighlightInList(list, selection, { color }));
  }, [change, color]);
  const remove = useCallback((id: string) => {
    change((list) => removeHighlightFromList(list, id));
  }, [change]);
  const clearPage = useCallback((page: number) => {
    change((list) => (list.some((highlight) => highlight.page === page) ? clearPageHighlights(list, page) : list));
  }, [change]);
  const undo = useCallback(() => {
    const previous = history.current.pop();
    if (previous) commit(previous);
  }, [commit]);
  const setColor = useCallback((next: string) => {
    if (!HIGHLIGHT_COLORS.some((color) => color.key === next)) return;
    setColorState(next);
    writeColor(next);
  }, []);

  return useMemo(
    () => ({ color, highlights, setColor, toggle, remove, clearPage, undo }),
    [color, highlights, setColor, toggle, remove, clearPage, undo],
  );
}

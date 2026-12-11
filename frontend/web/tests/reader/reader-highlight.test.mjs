/** 阅读页文字高亮（2026-12-02）：选区的屏幕色带换成页内比例、按书存取、选同一段取消、浮条/右键的文案和颜色。 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { normalizeHighlightRects } from "../../../packages/reader/src/shared/content/highlight-geometry.ts";
import {
  annotateHighlightInList,
  clearPageHighlights,
  findHighlightForSelection,
  readHighlights,
  toggleHighlightInList,
  updateHighlightNoteInList,
  writeHighlights,
} from "../../../packages/reader/src/hooks/use-reader-highlights.ts";
import {
  annotationMenuItem,
  highlightContribution,
  highlightMenuItem,
} from "../../../packages/reader/src/extensions/builtin/highlight.tsx";
import {
  clearReaderUndo,
  pushReaderUndo,
  redoLastReaderAction,
  undoLastReaderAction,
} from "../../../packages/reader/src/shared/state/reader-undo.ts";
import {
  cycleReaderColor,
  registerReaderColorCycle,
  rememberReaderColorTool,
} from "../../../packages/reader/src/shared/state/reader-color-cycle.ts";

const READER = new URL("../../../packages/reader/", import.meta.url);
const read = (relative) => readFileSync(fileURLToPath(new URL(relative, READER)), "utf8");

const selection = (text = "VNP ⊈ VP", page = 2, pane = "source") => ({
  text,
  page,
  pane,
  layer: {},
  rects: [[0.1, 0.2, 0.4, 0.24]],
  anchor: { left: 100, top: 200, right: 300, bottom: 220 },
});

test("选区的屏幕色带换成这一页的比例：书页外的裁掉，空框丢掉", () => {
  const page = { left: 100, top: 50, width: 200, height: 100 };
  assert.deepEqual(
    normalizeHighlightRects([{ left: 110, top: 60, right: 150, bottom: 80 }], page),
    [[0.05, 0.1, 0.25, 0.3]],
  );
  assert.deepEqual(
    normalizeHighlightRects([{ left: 0, top: 0, right: 400, bottom: 400 }], page),
    [[0, 0, 1, 1]],
    "页外的部分夹到 0–1",
  );
  assert.deepEqual(normalizeHighlightRects([{ left: 0, top: 0, right: 0.0001, bottom: 0.0001 }], page), []);
  assert.deepEqual(normalizeHighlightRects([], page), []);
  assert.deepEqual(normalizeHighlightRects([{ left: 1, top: 1, right: 2, bottom: 2 }], { ...page, width: 0 }), []);
});

test("高亮按书存在本机：同一段再点一次取消，不同栏各算一条，清一页只清那一页", () => {
  const store = new Map();
  const storage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
  let n = 0;
  const makeId = () => `id${++n}`;
  const first = toggleHighlightInList([], selection(), { color: "gold", makeId });
  assert.equal(first.length, 1);
  assert.equal(first[0].color, "gold");
  assert.equal(first[0].id, "id1");
  writeHighlights("book", first, storage);
  assert.deepEqual(readHighlights("book", storage), first);
  assert.equal(findHighlightForSelection(readHighlights("book", storage), selection())?.id, "id1");
  const off = toggleHighlightInList(first, selection(), { color: "ok", makeId });
  assert.deepEqual(off, [], "同一页、同一栏、同一段字再点一次是取消");
  const otherPane = toggleHighlightInList(first, selection("VNP ⊈ VP", 2, "translated"), { color: "ok", makeId });
  assert.equal(otherPane.length, 2, "译文栏另算一条");
  assert.equal(otherPane[1].pane, "translated");
  assert.equal(clearPageHighlights(otherPane, 2).length, 0);
  assert.deepEqual(clearPageHighlights(otherPane, 3), otherPane, "别的页不动");
  assert.deepEqual(readHighlights("other", storage), [], "按书分开");
});

test("评注：默认米黄色、同一段补写不重复；改文字保留评注色；浮条文案有「评注 / 编辑评注」", () => {
  const annotated = annotateHighlightInList([], selection(), "这里作者的假设值得注意", { makeId: () => "note1" });
  assert.equal(annotated.length, 1);
  assert.equal(annotated[0].color, "beige");
  assert.equal(annotated[0].note, "这里作者的假设值得注意");
  const twice = annotateHighlightInList(annotated, selection(), "改写后的感悟", { makeId: () => "note2" });
  assert.equal(twice.length, 1, "同一段不重复加");
  assert.equal(twice[0].id, "note1");
  assert.equal(twice[0].note, "改写后的感悟");
  const edited = updateHighlightNoteInList(twice, "note1", "再改一次");
  assert.equal(edited[0].note, "再改一次");
  assert.equal(edited[0].color, "beige");
  const open = annotationMenuItem([], selection(), () => {});
  assert.equal(open.label, "评注");
  assert.equal(open.inSelectionBar, "评注");
  const edit = annotationMenuItem(annotated, selection(), () => {});
  assert.equal(edit.label, "编辑评注");
});

test("换颜色：Ctrl+Shift+C 只换上一次使用的工具（画笔或高亮）", () => {
  const calls = [];
  const offInk = registerReaderColorCycle("ink", () => calls.push("ink"));
  const offHighlight = registerReaderColorCycle("highlight", () => calls.push("highlight"));
  rememberReaderColorTool("ink");
  assert.equal(cycleReaderColor(), true);
  rememberReaderColorTool("highlight");
  assert.equal(cycleReaderColor(), true);
  assert.deepEqual(calls, ["ink", "highlight"]);
  offInk();
  offHighlight();
});

test("全局撤销/重做栈：按时间跨画笔和高亮，新动作清掉重做", () => {
  clearReaderUndo();
  const calls = [];
  pushReaderUndo("ink", () => calls.push("undo-ink"), () => calls.push("redo-ink"));
  pushReaderUndo("highlight", () => calls.push("undo-hl"), () => calls.push("redo-hl"));
  assert.equal(undoLastReaderAction(), true);
  assert.deepEqual(calls, ["undo-hl"]);
  assert.equal(redoLastReaderAction(), true);
  assert.deepEqual(calls, ["undo-hl", "redo-hl"]);
  assert.equal(undoLastReaderAction("ink"), true);
  assert.deepEqual(calls, ["undo-hl", "redo-hl", "undo-ink"]);
  // 新动作会清掉重做栈
  pushReaderUndo("highlight", () => calls.push("undo-new"), () => calls.push("redo-new"));
  assert.equal(redoLastReaderAction(), false);
  assert.equal(undoLastReaderAction("highlight"), true);
  assert.deepEqual(calls.at(-1), "undo-new");
  clearReaderUndo();
});

test("本地存的高亮形状不对就丢掉；没有书不读也不写", () => {
  const store = new Map();
  const storage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
  store.set("retainpdf.reader.highlights.v1:book", JSON.stringify([
    { id: "ok", page: 1, pane: "source", color: "gold", text: "字", rects: [[0, 0, 0.1, 0.1]] },
    { id: "bad-page", page: 0, pane: "source", color: "gold", text: "字", rects: [[0, 0, 0.1, 0.1]] },
    { id: "bad-pane", page: 1, pane: "nope", color: "gold", text: "字", rects: [[0, 0, 0.1, 0.1]] },
    { id: "bad-rect", page: 1, pane: "source", color: "gold", text: "字", rects: [[0, 0, 0.1]] },
    { id: "empty-text", page: 1, pane: "source", color: "gold", text: "  ", rects: [[0, 0, 0.1, 0.1]] },
  ]));
  assert.deepEqual(readHighlights("book", storage).map((item) => item.id), ["ok"]);
  assert.deepEqual(readHighlights("", storage), []);
  writeHighlights("", [selection()], storage);
  assert.equal(store.has("retainpdf.reader.highlights.v1:"), false);
});

test("浮条/右键：没选字不出；选着同一段写「取消高亮」，点一下把这段交给 toggle", () => {
  const calls = [];
  const toggle = (input) => calls.push(input);
  assert.equal(highlightMenuItem([], null, toggle), null);
  assert.equal(highlightMenuItem([], { ...selection(), rects: [] }, toggle), null);
  const add = highlightMenuItem([], selection(), toggle);
  assert.equal(add.label, "高亮");
  assert.equal(add.inSelectionBar, "高亮");
  add.onSelect();
  assert.deepEqual(calls[0], { text: "VNP ⊈ VP", page: 2, pane: "source", rects: [[0.1, 0.2, 0.4, 0.24]] });
  const remove = highlightMenuItem([{ id: "x", ...selection(), color: "gold" }], selection(), toggle);
  assert.equal(remove.label, "取消高亮");
  assert.equal(remove.inSelectionBar, "取消高亮");
});

test("高亮扩展：底栏按钮、每页一层、颜色跟着当前色；选字浮条用同一套图标", async () => {
  let mode = false;
  const highlights = {
    color: "ok",
    mode,
    highlights: [{ id: "x", page: 1, pane: "source", color: "gold", text: "字", rects: [[0.1, 0.1, 0.2, 0.2]] }],
    setMode(next) { mode = next; },
    setColor() {},
    toggle() {},
    highlight() {},
    annotate() {},
    updateNote() {},
    remove() {},
    clearPage() {},
    undo() {},
    redo() {},
  };
  const contribution = highlightContribution(highlights, () => 3, () => {}, () => {});
  assert.equal(contribution.toolbarItems[0].key, "highlight");
  assert.equal(contribution.toolbarItems[0].place, "bottom");
  assert.ok(contribution.toolbarItems[0].dropdown, "旁边的 ▾ 弹出颜色和清理");
  contribution.toolbarItems[0].onClick();
  assert.equal(mode, true, "主按钮进出高亮模式");
  const layerEl = contribution.pageLayer({ page: 1, width: 100, height: 140, pane: "source", active: true });
  assert.equal(layerEl.props.children[0].props.highlights.length, 1);
  assert.equal(contribution.pageLayer({ page: 2, width: 100, height: 140, pane: "source", active: false }), null, "离视口远的页不画");
  assert.ok(contribution.pageLayer({ page: 2, width: 100, height: 140, pane: "source", active: true }), "高亮层按页自己筛");
  const layer = read("src/components/react-pdf/ReaderSelectionLayer.tsx");
  assert.match(layer, /const Icon = action\.Icon \?\? MessageCircle;/);
  assert.match(layer, /readPageSelectionSnapshot/);
  assert.match(layer, /normalizeHighlightRects/);
  assert.match(read("src/extensions/builtin.ts"), /readerHighlightExtension/);
  assert.match(read("styles/entry.css"), /@import "\.\/highlight\.css" layer\(pages\);/);
  const css = read("styles/highlight.css");
  assert.match(css, /\.reader-highlight-layer \{[^}]*z-index: 3;[^}]*pointer-events: none;/);
  assert.match(read("src/components/react-pdf/ReaderCompareGrid.tsx"), /data-reader-compare-version=\{compareVersion \? "true" : undefined\}/);
  assert.match(read("src/ReaderAppReactPdf.tsx"), /useReaderUndoShortcut\(\)/);
  assert.match(read("src/ReaderAppReactPdf.tsx"), /useReaderColorCycleShortcut\(\)/);
  assert.doesNotMatch(read("src/extensions/builtin.ts"), /readerAskExtension/, "提问功能已取消");
  assert.match(read("src/pdf/AnnotationMarkers.tsx"), /reader-annotation-marker/);
  assert.match(read("src/extensions/builtin/highlight.tsx"), /annotationMenuItem/);
});

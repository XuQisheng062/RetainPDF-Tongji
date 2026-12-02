/** 阅读页文字高亮（2026-12-02）：选区的屏幕色带换成页内比例、按书存取、选同一段取消、浮条/右键的文案和颜色。 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { normalizeHighlightRects } from "../../../packages/reader/src/shared/content/highlight-geometry.ts";
import {
  clearPageHighlights,
  findHighlightForSelection,
  readHighlights,
  toggleHighlightInList,
  writeHighlights,
} from "../../../packages/reader/src/hooks/use-reader-highlights.ts";
import {
  highlightContribution,
  highlightMenuItem,
} from "../../../packages/reader/src/extensions/builtin/highlight.tsx";

const READER = new URL("../../../packages/reader/", import.meta.url);
const read = (relative) => readFileSync(fileURLToPath(new URL(relative, READER)), "utf8");

const selection = (text = "VNP ⊈ VP", page = 2, pane = "source") => ({
  text,
  page,
  pane,
  layer: {},
  rects: [[0.1, 0.2, 0.4, 0.24]],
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

test("本地存的高亮形状不对就丢掉；没有书名不读也不写", () => {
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
  const highlights = {
    color: "ok",
    highlights: [{ id: "x", page: 1, pane: "source", color: "gold", text: "字", rects: [[0.1, 0.1, 0.2, 0.2]] }],
    setColor() {},
    toggle() {},
    remove() {},
    clearPage() {},
    undo() {},
  };
  const contribution = highlightContribution(highlights, () => 3);
  assert.equal(contribution.toolbarItems[0].key, "highlight");
  assert.equal(contribution.toolbarItems[0].place, "bottom");
  assert.ok(contribution.toolbarItems[0].popup, "点按钮弹出颜色和清理");
  assert.equal(contribution.pageLayer({ page: 1, width: 100, height: 140, pane: "source", active: true }).props.highlights.length, 1);
  assert.equal(contribution.pageLayer({ page: 2, width: 100, height: 140, pane: "source", active: false }), null, "离视口远的页不画");
  assert.equal(contribution.pageLayer({ page: 2, width: 100, height: 140, pane: "source", active: true }).props.highlights.length, 1, "高亮层按页自己筛");
  const layer = read("src/components/react-pdf/ReaderSelectionLayer.tsx");
  assert.match(layer, /const Icon = action\.Icon \?\? MessageCircle;/);
  assert.match(layer, /readPageSelectionSnapshot/);
  assert.match(layer, /normalizeHighlightRects/);
  assert.match(read("src/extensions/builtin.ts"), /readerHighlightExtension/);
  assert.match(read("styles/entry.css"), /@import "\.\/highlight\.css" layer\(pages\);/);
  const css = read("styles/highlight.css");
  assert.match(css, /\.reader-highlight-layer \{[^}]*z-index: 3;[^}]*pointer-events: none;/);
  assert.match(read("src/components/react-pdf/ReaderCompareGrid.tsx"), /data-reader-compare-version=\{compareVersion \? "true" : undefined\}/);
});

/** 图书馆「隐藏合集」和两种新排序（2026-12-11）：本机记住隐藏了哪些合集、按合集成员过滤书目、按翻译完成时间/文章首字母排。 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  collectHiddenDocumentIds,
  isDocumentIdHidden,
  readHiddenCollectionIds,
  toggleHiddenCollectionId,
  writeHiddenCollectionIds,
} from "../../src/features/library/domain/hidden-collections.ts";
import {
  libraryTitleInitial,
  sortItems,
} from "../../src/features/library/ui/page/recent-jobs-library-helpers.ts";
import { waitFor } from "../helpers/async.mjs";
import { byId, click, makeDom } from "../helpers/dom.mjs";
import { bootHomeApp } from "../helpers/home-app.mjs";

function memoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
}

test("隐藏合集存在本机：去重、排序、读坏了就当没隐藏；切换开关只动这一个", () => {
  const storage = memoryStorage();
  assert.deepEqual(readHiddenCollectionIds(storage), []);
  writeHiddenCollectionIds(["col-2", " col-1 ", "col-2", ""], storage);
  assert.deepEqual(readHiddenCollectionIds(storage), ["col-1", "col-2"]);
  assert.deepEqual(toggleHiddenCollectionId(["col-1", "col-2"], "col-1"), ["col-2"]);
  assert.deepEqual(toggleHiddenCollectionId(["col-1"], "col-3"), ["col-1", "col-3"]);
  storage.setItem("retainpdf.library.hidden-collections.v1", "{不是 JSON");
  assert.deepEqual(readHiddenCollectionIds(storage), []);
  storage.setItem("retainpdf.library.hidden-collections.v1", JSON.stringify({ id: "col-1" }));
  assert.deepEqual(readHiddenCollectionIds(storage), [], "不是数组就当没隐藏");
});

test("隐藏的合集成员摊平成 document_id；没有 document_id 的卡片不误伤", () => {
  const hidden = collectHiddenDocumentIds(["col-1"], {
    "col-1": ["doc-1", " doc-2 ", ""],
    "col-2": ["doc-3"],
  });
  assert.deepEqual([...hidden].sort(), ["doc-1", "doc-2"]);
  assert.equal(isDocumentIdHidden("doc-1", hidden), true);
  assert.equal(isDocumentIdHidden("doc-3", hidden), false);
  assert.equal(isDocumentIdHidden("", hidden), false);
  assert.equal(isDocumentIdHidden(undefined, hidden), false);
});

test("排序：翻译完成时间（翻好的在前，最近的在前）和文章首字母", () => {
  const translated = [
    { job_id: "a", title: "Zeta", has_translation: true, updated_at: "2026-01-01T00:00:00Z" },
    { job_id: "b", title: "Alpha", has_translation: false, updated_at: "2026-03-01T00:00:00Z" },
    { job_id: "c", title: "Beta", has_translation: true, updated_at: "2026-02-01T00:00:00Z" },
  ];
  assert.deepEqual(sortItems(translated, "translated").map((item) => item.job_id), ["c", "a", "b"]);
  assert.deepEqual(
    sortItems(translated, "letter").map((item) => item.job_id),
    ["b", "c", "a"],
    "A < B < Z",
  );
  assert.equal(libraryTitleInitial({ title: "“Attention Is All You Need”" }), "A", "跳过开头的引号");
  assert.equal(libraryTitleInitial({ title: "2026 年综述" }), "0");
  assert.equal(libraryTitleInitial({ title: "共轭效应" }), "★", "中文排在字母后面，内部按拼音");
});

test("图书馆筛选面板：勾选合集后，这个合集里的书从「全部书库」消失，其他书还在", async () => {
  const dom = makeDom("?mock=parallel");
  const { services, root, host } = await bootHomeApp(dom, { readyId: "library-view" });
  const { MOCK_DOCUMENT_ID } = await import("../../src/platform/mock/document-seed.js");

  const makeItem = (jobId, documentId, title) => ({
    job_id: jobId,
    document_id: documentId,
    title,
    display_name: title,
    status: "succeeded",
    updated_at: "2026-07-01T00:00:00Z",
  });
  services.library.recentJobsStore.actions.setItems([
    makeItem("job-in-collection", MOCK_DOCUMENT_ID, "合集里的书"),
    makeItem("job-free", "doc-not-in-collection", "合集外的书"),
  ]);
  const cards = () => byId(dom, "recent-jobs-list").querySelectorAll(".recent-job-item");
  await waitFor(() => cards().length === 2, "两张卡片就位");

  click(dom, byId(dom, "library-filter-trigger"));
  await waitFor(() => byId(dom, "library-hidden-collections"), "筛选面板里有隐藏合集");
  const checkbox = () => byId(dom, "library-hidden-collections")
    .querySelector('input[data-collection-id="col-001"]');
  await waitFor(checkbox, "合集列表读进来了（mock 的「化学」里有这本书）");

  click(dom, checkbox());
  await waitFor(() => cards().length === 1, "隐藏合集里的书从图书馆消失");
  assert.equal(cards()[0].dataset.jobId, "job-free", "剩下的是合集外的书");
  assert.equal(checkbox().checked, true, "勾选态保留在面板里");

  click(dom, checkbox());
  await waitFor(() => cards().length === 2, "取消隐藏后书回来");

  root.unmount();
  services.dispose();
  host.remove();
});

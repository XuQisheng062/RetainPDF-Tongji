// 图书馆「隐藏合集」的本机偏好（2026-12-11，用户：可以选一部分合集在图书馆里不显示，只在图书馆页面）。
// 只存合集 id，不存书目：合集里加了新书，下次按合集现查成员，隐藏照样生效。
// 读写 localStorage 失败（隐私模式、禁用站点数据）就按没隐藏算，不影响其他功能。

import { LIBRARY_HIDDEN_COLLECTIONS_STORAGE_KEY } from "@/platform/config/storage-keys.js";

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "setItem">;

/** 读出来是去重、去空、按 id 排好序的合集 id。 */
export function readHiddenCollectionIds(storage?: ReadableStorage): string[] {
  try {
    const raw = (storage ?? globalThis.localStorage)?.getItem(LIBRARY_HIDDEN_COLLECTIONS_STORAGE_KEY) || "";
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(
      parsed
        .map((value) => `${value || ""}`.trim())
        .filter(Boolean),
    )).sort();
  } catch {
    return [];
  }
}

export function writeHiddenCollectionIds(ids: Iterable<string>, storage?: WritableStorage): void {
  const normalized = Array.from(new Set(
    Array.from(ids || [])
      .map((value) => `${value || ""}`.trim())
      .filter(Boolean),
  )).sort();
  try {
    (storage ?? globalThis.localStorage)?.setItem(
      LIBRARY_HIDDEN_COLLECTIONS_STORAGE_KEY,
      JSON.stringify(normalized),
    );
  } catch {
    // 存不下就算了，这次打开期间照样按用户刚选的来。
  }
}

/** 切换一个合集；只认传进来的 id，不认识的合集由调用方按合集列表再清。 */
export function toggleHiddenCollectionId(ids: Iterable<string>, collectionId: string): string[] {
  const normalized = `${collectionId || ""}`.trim();
  const current = new Set(Array.from(ids || []).map((value) => `${value || ""}`.trim()).filter(Boolean));
  if (!normalized) return Array.from(current).sort();
  if (current.has(normalized)) current.delete(normalized);
  else current.add(normalized);
  return Array.from(current).sort();
}

/**
 * 把「合集 id → 成员 document_id」摊平成要隐藏的 document_id 集合。
 * 只在两边都还认识（隐藏列表里有、成员表里有）时收进去。
 */
export function collectHiddenDocumentIds(
  hiddenCollectionIds: Iterable<string>,
  documentIdsByCollection: Readonly<Record<string, readonly string[]>>,
): Set<string> {
  const hidden = new Set<string>();
  for (const collectionId of hiddenCollectionIds) {
    for (const documentId of documentIdsByCollection[collectionId] || []) {
      const normalized = `${documentId || ""}`.trim();
      if (normalized) hidden.add(normalized);
    }
  }
  return hidden;
}

/** 图书馆卡片是否属于被隐藏的合集（没有 document_id 的卡片（纯任务）无从判断，保留）。 */
export function isDocumentIdHidden(documentId: unknown, hiddenDocumentIds: ReadonlySet<string> | null | undefined): boolean {
  const normalized = `${documentId || ""}`.trim();
  return Boolean(normalized && hiddenDocumentIds?.has(normalized));
}

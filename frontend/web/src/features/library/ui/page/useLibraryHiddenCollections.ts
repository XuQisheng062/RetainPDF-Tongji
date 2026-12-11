// 图书馆「隐藏合集」的 React 外壳（2026-12-11）：读合集列表、记住隐藏了哪些合集、
// 按合集现查成员 document_id，给图书馆列表过滤用。
// 只在图书馆页生效；合集页照常显示所有合集。

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CollectionListView, CollectionRecord } from "@retainpdf/contracts/library-documents";

import {
  collectHiddenDocumentIds,
  readHiddenCollectionIds,
  toggleHiddenCollectionId,
  writeHiddenCollectionIds,
} from "../../domain/hidden-collections.js";

/** 按形状接合集控制器，不反向依赖合集功能（合集要摆书卡，已经引用了书架）。 */
export type HiddenCollectionsPort = {
  listCollections: () => Promise<CollectionListView>;
  listCollectionDocumentIds: (collectionId: string) => Promise<string[]>;
};

function collectionRows(list: CollectionListView | CollectionRecord[] | null | undefined): CollectionRecord[] {
  if (Array.isArray(list)) return list;
  return Array.isArray(list?.collections) ? list.collections : [];
}

export function useLibraryHiddenCollections(controller: HiddenCollectionsPort | null | undefined) {
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [collectionsLoaded, setCollectionsLoaded] = useState(false);
  const [hiddenIds, setHiddenIds] = useState<string[]>(() => readHiddenCollectionIds());
  const memberCache = useRef<Record<string, readonly string[]>>({});
  const [membersByCollection, setMembersByCollection] = useState<Record<string, readonly string[]>>({});
  const [refreshToken, setRefreshToken] = useState(0);

  // 合集列表：启动时读一次；打开筛选面板时再读一次（新建/改名/删掉的合集跟着更新）。
  useEffect(() => {
    if (!controller) return undefined;
    let cancelled = false;
    controller.listCollections().then((list) => {
      if (cancelled) return;
      const rows = collectionRows(list);
      setCollections(rows);
      setCollectionsLoaded(true);
      // 删掉的合集不再算隐藏；顺手把 localStorage 里的旧 id 清掉。
      const known = new Set(rows.map((row) => `${row.collection_id || ""}`.trim()).filter(Boolean));
      setHiddenIds((previous) => {
        const next = previous.filter((id) => known.has(id));
        if (next.length === previous.length) return previous;
        writeHiddenCollectionIds(next);
        return next;
      });
    }).catch(() => {
      if (!cancelled) setCollectionsLoaded(true);
    });
    return () => { cancelled = true; };
  }, [controller, refreshToken]);

  // 隐藏的合集 → 成员 document_id。第一次隐藏某个合集才去查，之后缓存在内存里；
  // 打开筛选面板时整批重查，收藏到合集里/移出合集后过滤跟着更新。
  useEffect(() => {
    if (!controller || !hiddenIds.length) return undefined;
    const missing = refreshToken
      ? hiddenIds
      : hiddenIds.filter((id) => !(id in memberCache.current));
    if (!missing.length) return undefined;
    let cancelled = false;
    Promise.all(missing.map(async (collectionId) => (
      [collectionId, await controller.listCollectionDocumentIds(collectionId)] as const
    ))).then((pairs) => {
      if (cancelled) return;
      for (const [collectionId, documentIds] of pairs) {
        memberCache.current[collectionId] = documentIds;
      }
      setMembersByCollection({ ...memberCache.current });
    }).catch(() => {
      // 查不到成员就这一次不隐藏；下次打开筛选/切换合集再试。
    });
    return () => { cancelled = true; };
  }, [controller, hiddenIds, refreshToken]);

  const hiddenCollectionIds = useMemo(() => new Set(hiddenIds), [hiddenIds]);
  const hiddenDocumentIds = useMemo(
    () => collectHiddenDocumentIds(hiddenIds, membersByCollection),
    [hiddenIds, membersByCollection],
  );

  const toggleHiddenCollection = useCallback((collectionId: string) => {
    setHiddenIds((previous) => {
      const next = toggleHiddenCollectionId(previous, collectionId);
      writeHiddenCollectionIds(next);
      return next;
    });
  }, []);

  const showAllHiddenCollections = useCallback(() => {
    setHiddenIds([]);
    writeHiddenCollectionIds([]);
  }, []);

  // 打开筛选面板时叫一下：重读合集列表和隐藏合集的成员（不挡当前列表）。
  const refreshCollections = useCallback(() => {
    setRefreshToken((value) => value + 1);
  }, []);

  return {
    collections,
    collectionsLoaded,
    hiddenCollectionIds,
    hiddenDocumentIds,
    toggleHiddenCollection,
    showAllHiddenCollections,
    refreshCollections,
  };
}

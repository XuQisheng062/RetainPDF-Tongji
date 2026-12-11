import { useMemo } from "react";
import {
  countLibraryStatusFilters,
  matchesLibraryFilter,
} from "./LibraryFilterMenu.jsx";
import {
  isRecentJobActive,
} from "../../domain/card/recent-job-card-presenter.js";
import {
  isLibraryOnlyItem,
} from "../../domain/documents/document-card-item.js";
import { isDocumentIdHidden } from "../../domain/hidden-collections.js";
import { sortItems } from "./recent-jobs-library-helpers.js";
import type { LibraryCardItem } from "../../domain/types.js";

type RecentJobsListDerivationOptions = {
  items: LibraryCardItem[];
  statusFilter: string;
  sortMode: string;
  /** 被隐藏合集里的 document_id：这些书不在图书馆里显示。 */
  hiddenDocumentIds?: ReadonlySet<string> | null;
};

// 图书馆列表派生:状态计数 + 过滤/排序后的可见项。
// 从 RecentJobsLibrary 抽出,逻辑与 memo 依赖保持不变。
export function useRecentJobsListDerivation({
  items, statusFilter, sortMode, hiddenDocumentIds = null,
}: RecentJobsListDerivationOptions) {
  // 隐藏合集里的书先剔掉：状态计数和列表都只看剩下的，筛选按钮上的数字才和列表对得上。
  const visibleUniverse = useMemo(
    () => items.filter((item) => !isDocumentIdHidden(item?.document_id, hiddenDocumentIds)),
    [items, hiddenDocumentIds],
  );

  // 各状态计数(供筛选面板显示,基于已加载项)。
  const statusCounts = useMemo(() => countLibraryStatusFilters(visibleUniverse, {
    isLibraryOnly: isLibraryOnlyItem,
    isActive: isRecentJobActive,
  }), [visibleUniverse]);

  const visibleItems = useMemo(() => {
    const filtered = statusFilter === "all"
      ? visibleUniverse
      : visibleUniverse.filter((item) => matchesLibraryFilter(item, statusFilter, { isLibraryOnly: isLibraryOnlyItem, isActive: isRecentJobActive }));
    return sortItems(filtered, sortMode);
  }, [visibleUniverse, statusFilter, sortMode]);

  return { statusCounts, visibleItems };
}

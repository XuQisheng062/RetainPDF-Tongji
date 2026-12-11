// RecentJobsLibrary 的纯派生 helper(从组件抽出,行为不变)。

import type { LibraryCardItem } from "../../domain/types.js";

export const VIEW_TEXT = Object.freeze({
  loadMore: "更多",
  loadMoreLoading: "加载中…",
});

const TITLE_COLLATOR = new Intl.Collator("zh-CN", { sensitivity: "base", numeric: true });

function titleOf(item: LibraryCardItem): string {
  return `${item?.title || item?.display_name || ""}`.trim();
}

/** 文章首字母：跳过开头的引号/括号等符号，取第一个字；拉丁字母归 A–Z，数字单独一档，中文等放最后按拼音排。 */
export function libraryTitleInitial(item: LibraryCardItem): string {
  const title = titleOf(item).replace(/^[^\p{L}\p{N}]+/u, "");
  const first = title.charAt(0);
  if (/[A-Za-z]/.test(first)) return first.toUpperCase();
  if (/[0-9]/.test(first)) return "0";
  return "★";
}

function titleInitialRank(initial: string): number {
  if (initial >= "A" && initial <= "Z") return initial.charCodeAt(0);
  if (initial === "0") return 1000;
  return 2000;
}

/** 「翻译完成」排序：翻好的书在前（最近完成的在前），没翻译的在后；同一档里按更新时间。 */
function compareTranslated(a: LibraryCardItem, b: LibraryCardItem): number {
  const rank = (item: LibraryCardItem) => (item?.has_translation === true ? 0 : 1);
  const byTranslated = rank(a) - rank(b);
  if (byTranslated !== 0) return byTranslated;
  return `${b?.updated_at || ""}`.localeCompare(`${a?.updated_at || ""}`);
}

// 客户端排序(只排已加载的这几页;/documents 无 sort 参数,和参考项目一样在前端排)。
export function sortItems(items: LibraryCardItem[], sortMode: string): LibraryCardItem[] {
  const arr = [...items];
  const desc = (key: string) => (a: LibraryCardItem, b: LibraryCardItem) => `${b?.[key] || ""}`.localeCompare(`${a?.[key] || ""}`);
  switch (sortMode) {
    case "created": return arr.sort(desc("added_at"));
    case "opened": return arr.sort(desc("last_opened_at"));
    case "translated": return arr.sort(compareTranslated);
    case "letter":
      return arr.sort((a, b) => {
        const aInitial = libraryTitleInitial(a);
        const bInitial = libraryTitleInitial(b);
        return titleInitialRank(aInitial) - titleInitialRank(bInitial)
          || TITLE_COLLATOR.compare(titleOf(a), titleOf(b));
      });
    case "title":
      return arr.sort((a, b) => `${a?.title || a?.display_name || ""}`.localeCompare(`${b?.title || b?.display_name || ""}`, "zh-CN"));
    case "updated":
    default:
      return arr.sort(desc("updated_at"));
  }
}

// 批量选择/选中态统一用的 document_id key(和网格主键一致)。
export function libraryItemDocumentId(item: LibraryCardItem) {
  return `${item.document_id || ""}`.trim();
}

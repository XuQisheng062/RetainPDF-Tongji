// 阅读页里「画/擦/清」和「加/删高亮/评注」共用的撤销/重做栈（2026-12-02，用户：全局 Ctrl+Z 撤销上一次绘制，Ctrl+Y 复原）。
// 两个工具各按自己的类型登记一步；底栏的撤销按钮只撤自己那一种，全局快捷键按时间顺序跨笔画和高亮。
import { useEffect } from "react";

export type ReaderUndoKind = "ink" | "highlight";

type ReaderUndoEntry = { kind: ReaderUndoKind; undo: () => void; redo: () => void };

const MAX_ENTRIES = 100;
let undoEntries: ReaderUndoEntry[] = [];
let redoEntries: ReaderUndoEntry[] = [];

/** 记一步可以撤销/重做的动作；undo 恢复动作之前，redo 再回到动作之后。新动作会清掉重做栈。 */
export function pushReaderUndo(kind: ReaderUndoKind, undo: () => void, redo: () => void): void {
  undoEntries = [...undoEntries.slice(-(MAX_ENTRIES - 1)), { kind, undo, redo }];
  redoEntries = [];
}

function takeLast(entries: ReaderUndoEntry[], kind?: ReaderUndoKind): { entry: ReaderUndoEntry; index: number } | null {
  let index = entries.length - 1;
  if (kind) {
    while (index >= 0 && entries[index].kind !== kind) index -= 1;
  }
  if (index < 0) return null;
  const [entry] = entries.splice(index, 1);
  return { entry, index };
}

/** 撤最后一步；给 kind 时只撤这一种（工具条自己的撤销按钮）。撤到了返回 true。 */
export function undoLastReaderAction(kind?: ReaderUndoKind): boolean {
  const taken = takeLast(undoEntries, kind);
  if (!taken) return false;
  taken.entry.undo();
  redoEntries = [...redoEntries.slice(-(MAX_ENTRIES - 1)), taken.entry];
  return true;
}

/** 重做最后一步；给 kind 时只重做这一种（工具条自己的重做按钮）。重做到了返回 true。 */
export function redoLastReaderAction(kind?: ReaderUndoKind): boolean {
  const taken = takeLast(redoEntries, kind);
  if (!taken) return false;
  taken.entry.redo();
  undoEntries = [...undoEntries.slice(-(MAX_ENTRIES - 1)), taken.entry];
  return true;
}

/** 换书 / 换任务时清掉上一本的动作，免得 Ctrl+Z 把上一本书的状态写回来。 */
export function clearReaderUndo(): void {
  undoEntries = [];
  redoEntries = [];
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

/** 全局 Ctrl+Z / ⌘Z 撤销；Ctrl+Y / ⌘+Shift+Z 重做。在输入框里照旧是输入框自己的撤销。 */
export function useReaderUndoShortcut(): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      if (isTyping(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        if (undoLastReaderAction()) event.preventDefault();
      } else if ((key === "y" && !event.shiftKey) || (key === "z" && event.shiftKey)) {
        if (redoLastReaderAction()) event.preventDefault();
      }
    };
    globalThis.addEventListener?.("keydown", onKey);
    return () => globalThis.removeEventListener?.("keydown", onKey);
  }, []);
}

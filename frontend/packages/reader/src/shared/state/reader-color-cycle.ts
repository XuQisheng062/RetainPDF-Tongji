// 画笔和高亮共用的一枚「换颜色」快捷键（2026-12-02，用户：Ctrl+Shift 一键在四个颜色里切换上一次使用的工具的颜色）。
// 两个工具各自登记自己的换色动作；记住最后用的是哪一个（画一笔 / 高亮一段 / 进模式都算）。
import { useEffect } from "react";

export type ReaderColorTool = "ink" | "highlight";

const handlers = new Map<ReaderColorTool, () => void>();
let lastTool: ReaderColorTool = "ink";

export function rememberReaderColorTool(tool: ReaderColorTool): void {
  lastTool = tool;
}

export function lastReaderColorTool(): ReaderColorTool {
  return lastTool;
}

/** 工具登记换色动作；返回注销。 */
export function registerReaderColorCycle(tool: ReaderColorTool, cycle: () => void): () => void {
  handlers.set(tool, cycle);
  return () => {
    if (handlers.get(tool) === cycle) handlers.delete(tool);
  };
}

/** 切上一次使用的工具的颜色；没有登记的工具返回 false。 */
export function cycleReaderColor(): boolean {
  const handler = handlers.get(lastTool);
  if (!handler) return false;
  handler();
  return true;
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

/** Ctrl/⌘ + Shift + C：切上一次使用的画笔/高亮的颜色。 */
export function useReaderColorCycleShortcut(): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || !event.shiftKey || event.altKey) return;
      if (event.key.toLowerCase() !== "c") return;
      if (isTyping(event.target)) return;
      if (cycleReaderColor()) event.preventDefault();
    };
    globalThis.addEventListener?.("keydown", onKey);
    return () => globalThis.removeEventListener?.("keydown", onKey);
  }, []);
}

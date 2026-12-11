// 写/改评注的小卡片（2026-12-02）：选字后点浮条上的「评注」，或点页边的评注标记。
// 选中的字默认变成米黄色高亮，卡片里写自己的感悟；保存后页边留一个评注标记，点它回来改。
import { useEffect, useRef, useState, type ReactElement } from "react";
import { Button } from "@retainpdf/ui";

export type AnnotationAnchor = { left: number; top: number; right: number; bottom: number };

export function ReaderAnnotationComposer({ quote, note, anchor, onSave, onDelete, onCancel }: {
  quote: string;
  note: string;
  anchor: AnnotationAnchor;
  onSave: (note: string) => void;
  onDelete?: () => void;
  onCancel: () => void;
}): ReactElement {
  const [text, setText] = useState(note);
  const box = useRef<HTMLDivElement | null>(null);
  const width = 320;
  const height = 220;
  const viewportWidth = globalThis.innerWidth || 1200;
  const viewportHeight = globalThis.innerHeight || 800;
  const left = Math.max(12, Math.min(anchor.right + 12, viewportWidth - width - 12));
  const top = Math.max(12, Math.min(anchor.top, viewportHeight - height - 12));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      ref={box}
      className="reader-annotation-composer"
      style={{ left, top, width }}
      role="dialog"
      aria-label="评注"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="reader-annotation-quote" title={quote}>{quote}</div>
      <textarea
        className="reader-annotation-input"
        value={text}
        placeholder="写点自己的感悟…"
        autoFocus
        onChange={(event) => setText(event.target.value)}
      />
      <div className="reader-annotation-actions">
        {onDelete ? <Button className="reader-annotation-delete" onClick={onDelete}>删除</Button> : null}
        <span className="reader-annotation-spacer" />
        <Button className="reader-annotation-cancel" onClick={onCancel}>取消</Button>
        <Button className="reader-annotation-save" disabled={!text.trim()} onClick={() => onSave(text)}>保存</Button>
      </div>
    </div>
  );
}

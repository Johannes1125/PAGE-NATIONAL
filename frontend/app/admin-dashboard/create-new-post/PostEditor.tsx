import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import {
  Bold, Check, ChevronDown, Italic, Link2, List, ListOrdered, Quote,
  Redo2, Strikethrough, Underline, Undo2, Unlink, X,
} from "lucide-react";
import { externalUrl } from "../../lib/post-body";
import styles from "./post.module.css";

const marks = [
  ["bold", "Bold", Bold],
  ["italic", "Italic", Italic],
  ["underline", "Underline", Underline],
  ["strikeThrough", "Strikethrough", Strikethrough],
] as const;
const lists = [
  ["insertUnorderedList", "Bulleted list", List],
  ["insertOrderedList", "Numbered list", ListOrdered],
] as const;

type Props = {
  editor: RefObject<HTMLDivElement | null>;
  required: boolean;
  error?: string;
  onChange: (words: number) => void;
};

export default function PostEditor({ editor, required, error, onChange }: Props) {
  const range = useRef<Range | null>(null);
  const [active, setActive] = useState<string[]>([]);
  const [block, setBlock] = useState("p");
  const [link, setLink] = useState<string | null>(null);
  const [linkError, setLinkError] = useState(false);
  const [empty, setEmpty] = useState(true);

  const trackSelection = useCallback(() => {
    const selection = window.getSelection();
    if (!selection?.rangeCount || !editor.current?.contains(selection.getRangeAt(0).commonAncestorContainer)) return;
    range.current = selection.getRangeAt(0).cloneRange();
    const commands = [...marks, ...lists].map(([command]) => command).filter(command => document.queryCommandState(command));
    setActive(previous => previous.join() === commands.join() ? previous : commands);
    setBlock(document.queryCommandValue("formatBlock").toLowerCase() || "p");
  }, [editor]);

  useEffect(() => {
    document.addEventListener("selectionchange", trackSelection);
    return () => document.removeEventListener("selectionchange", trackSelection);
  }, [trackSelection]);

  function syncContent() {
    const text = editor.current?.innerText.trim() ?? "";
    setEmpty(!text);
    onChange(text ? text.split(/\s+/).length : 0);
  }

  function restoreSelection() {
    if (document.activeElement === editor.current) return;
    editor.current?.focus();
    const selection = window.getSelection();
    if (range.current && editor.current?.contains(range.current.commonAncestorContainer)) {
      selection?.removeAllRanges();
      selection?.addRange(range.current);
    }
  }

  function format(command: string, value?: string) {
    restoreSelection();
    document.execCommand(command, false, value);
    trackSelection();
    syncContent();
  }

  function applyLink() {
    const href = externalUrl(link?.trim() || null);
    if (!href) {
      setLinkError(true);
      return;
    }
    restoreSelection();
    if (window.getSelection()?.isCollapsed) {
      document.execCommand("insertText", false, href);
      const selection = window.getSelection();
      const node = selection?.anchorNode;
      if (selection && node?.nodeType === Node.TEXT_NODE && selection.anchorOffset >= href.length) {
        selection.setBaseAndExtent(node, selection.anchorOffset - href.length, node, selection.anchorOffset);
      }
    }
    document.execCommand("createLink", false, href);
    setLink(null);
    syncContent();
  }

  return (
    <div className={styles.field}>
      <span className={styles.label} id="body-label">Body <span aria-hidden="true">*</span></span>
      <div className={styles.editorBox} data-invalid={!!error}>
        <div className={styles.toolbar} role="group" aria-label="Text formatting"
          onMouseDown={(event) => {
            if ((event.target as Element).closest("button")) event.preventDefault();
          }}>
          <div className={styles.blockSelect}>
            <select aria-label="Paragraph style" value={["h2", "h3"].includes(block) ? block : "p"}
              onChange={(event) => format("formatBlock", event.target.value)}>
              <option value="p">Paragraph</option>
              <option value="h2">Heading 2</option>
              <option value="h3">Heading 3</option>
            </select>
            <ChevronDown size={15} />
          </div>
          <div className={styles.group}>
            {marks.map(([command, label, Icon]) => (
              <button type="button" key={command} aria-label={label} title={label}
                aria-pressed={active.includes(command)} onClick={() => format(command)}><Icon size={17} /></button>
            ))}
          </div>
          <div className={styles.group}>
            {lists.map(([command, label, Icon]) => (
              <button type="button" key={command} aria-label={label} title={label}
                aria-pressed={active.includes(command)} onClick={() => format(command)}><Icon size={18} /></button>
            ))}
            <button type="button" title="Block quote" aria-label="Block quote" aria-pressed={block === "blockquote"}
              onClick={() => format("formatBlock", block === "blockquote" ? "p" : "blockquote")}><Quote size={17} /></button>
            <button type="button" title="Insert link" aria-label="Insert link" aria-expanded={link !== null}
              onClick={() => { setLink(link === null ? "" : null); setLinkError(false); }}><Link2 size={18} /></button>
          </div>
          <div className={styles.group}>
            <button type="button" title="Undo" aria-label="Undo" onClick={() => format("undo")}><Undo2 size={17} /></button>
            <button type="button" title="Redo" aria-label="Redo" onClick={() => format("redo")}><Redo2 size={17} /></button>
          </div>
        </div>
        {link !== null && (
          <div className={styles.linkBox} onKeyDown={(event) => {
            if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
              event.preventDefault();
              applyLink();
            } else if (event.key === "Escape") {
              setLink(null);
              restoreSelection();
            }
          }}>
            <input autoFocus type="url" aria-label="Link address" placeholder="https://example.org"
              aria-invalid={linkError} aria-describedby={linkError ? "post-link-error" : undefined}
              value={link} onChange={(event) => { setLink(event.target.value); setLinkError(false); }} />
            <button type="button" aria-label="Apply link" title="Apply link" onClick={applyLink}><Check size={18} /></button>
            <button type="button" aria-label="Remove link" title="Remove link" onClick={() => { format("unlink"); setLink(null); }}><Unlink size={17} /></button>
            <button type="button" aria-label="Cancel link" title="Cancel" onClick={() => { setLink(null); restoreSelection(); }}><X size={18} /></button>
            {linkError && <p id="post-link-error" role="alert" className={styles.error}>Enter an address starting with https:// or http://.</p>}
          </div>
        )}
        <div ref={editor} id="body" role="textbox" aria-multiline="true" aria-labelledby="body-label"
          aria-required={required} aria-invalid={!!error} aria-describedby={error ? "body-error" : undefined}
          className={styles.prose} contentEditable suppressContentEditableWarning
          data-empty={empty} data-placeholder="Start writing your post…"
          onInput={syncContent}
          onDrop={(event) => event.preventDefault()}
          onPaste={(event) => {
            event.preventDefault();
            document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
          }} />
      </div>
      {error && <p id="body-error" className={styles.error}>{error}</p>}
    </div>
  );
}

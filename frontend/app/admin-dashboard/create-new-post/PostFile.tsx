import { useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { Eye, FileText, Paperclip, RefreshCw, X } from "lucide-react";
import { featuredFormats, fileProblem } from "./file-rules";
import styles from "./post.module.css";

function PhotoIllustration() {
  return (
    <svg aria-hidden="true" width="94" height="68" viewBox="0 0 94 68" fill="none">
      <path d="M12 19h7m-3.5-3.5v7M77 46h8m-4-4v8" stroke="#91B5E0" strokeWidth="2" strokeLinecap="round"/>
      <circle cx="8" cy="42" r="2.5" fill="#BDD6F3"/>
      <g transform="rotate(10 51 31)">
        <rect x="28" y="9" width="48" height="44" rx="6" fill="#D9E9FC" stroke="#91B5E0" strokeWidth="1.5"/>
        <path d="M35 16h34v29H35z" fill="#B6D5F6"/>
      </g>
      <g transform="rotate(-9 42 36)">
        <rect x="17" y="15" width="51" height="44" rx="6" fill="#fff" stroke="#729CCC" strokeWidth="1.5"/>
        <rect x="22" y="20" width="41" height="31" rx="3" fill="#E4F1FF"/>
        <circle cx="33" cy="29" r="4.5" fill="#F4B648"/>
        <path d="m22 43 10-7 12 9 10-8 9 8v3a3 3 0 0 1-3 3H25a3 3 0 0 1-3-3Z" fill="#81B2EC"/>
        <path d="m34 51 16-19a3 3 0 0 1 4.5 0l8.5 10v6a3 3 0 0 1-3 3Z" fill="#3876BE"/>
      </g>
    </svg>
  );
}

type Props = {
  featured?: boolean;
  alt?: string;
  onChecking?: (checking: boolean) => void;
  file: File | null;
  imageUrl?: string;
  onChange: (file: File | null) => void;
  onPreview: () => void;
  error?: string;
};

export default function PostFile({ featured, alt, onChecking, file, imageUrl, onChange, onPreview, error }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const fileAction = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [warning, setWarning] = useState("");
  const id = featured ? "featured" : "supporting";
  const description = id + "-help" + (warning || error ? " " + id + "-error" : "");

  const [dimensions, setDimensions] = useState("");
  const [checking, setChecking] = useState(false);

  useLayoutEffect(() => {
    if (!restoreFocus.current) return;
    restoreFocus.current = false;
    fileAction.current?.focus();
  }, [file]);

  async function select(files: FileList) {
    if (!files.length || checking) return;
    if (files.length > 1) return setWarning("Choose one file at a time.");
    const focusWasOnFileAction = document.activeElement === fileAction.current;
    const candidate = files[0];
    const issue = fileProblem(candidate, !!featured);
    if (issue) return setWarning(issue);
    if (featured) {
      setChecking(true);
      onChecking?.(true);
      const url = URL.createObjectURL(candidate);
      try {
        const image = new window.Image();
        image.src = url;
        await image.decode();
        setDimensions(image.naturalWidth + " × " + image.naturalHeight + " px");
      } catch {
        return setWarning("This image cannot be opened. Export it again as JPG, PNG or WebP.");
      } finally {
        URL.revokeObjectURL(url);
        setChecking(false);
        onChecking?.(false);
      }
    }
    setWarning("");
    restoreFocus.current = focusWasOnFileAction &&
      (document.activeElement === fileAction.current || document.activeElement === document.body);
    onChange(candidate);
  }

  return (
    <div className={styles.upload} aria-busy={checking} data-dragging={dragging}
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        select(event.dataTransfer.files);
      }}>
      <input ref={input} hidden type="file" accept={featured ? featuredFormats.join(",") : undefined}
        id={id + "-input"} onChange={(event) => {
          if (event.target.files) select(event.target.files);
          event.target.value = "";
        }} />
      <p id={id + "-help"} className={styles.fileHelp}>
        {featured ? "Required to publish or submit. JPG, PNG or WebP up to 10 MB. Recommended size 1200 × 675 px (16∶9)."
          : "Optional · One supporting file up to 50 MB, including PDFs."}
      </p>
      {checking && <p role="status">Checking image…</p>}
      {!file ? (
        <button type="button" id={id} ref={fileAction} disabled={checking} className={featured ? styles.drop : styles.attach}
          data-invalid={!!(warning || error)} aria-describedby={description}
          onClick={() => input.current?.click()}>
          {featured ? (
            <>
              <PhotoIllustration />
              <span><strong>Choose an image</strong> or drag it here</span>
            </>
          ) : (
            <><Paperclip size={17} /> Attach a supporting file</>
          )}
        </button>
      ) : (
        <>
          {featured && imageUrl && (
            <button type="button" className={styles.thumbnail} aria-label="View featured image" onClick={onPreview}>
              <Image src={imageUrl} alt={alt ?? ""} fill unoptimized />
            </button>
          )}
          {featured && <small>{dimensions} · {(file.size / 1048576).toFixed(2)} MB</small>}
          <div className={styles.fileRow}>
            <FileText size={17} />
            <span title={file.name}>{file.name}</span>
            {!featured && imageUrl && (
              <button type="button" aria-label="View attached image" title="View image" onClick={onPreview}><Eye size={16} /></button>
            )}
            <button type="button" ref={fileAction} disabled={checking} aria-label={`Replace ${file.name}`} title="Replace file"
              aria-describedby={description} data-invalid={!!warning}
              onClick={() => input.current?.click()}><RefreshCw size={16} /></button>
            <button type="button" disabled={checking} title="Remove file" aria-label={"Remove " + file.name}
              onClick={() => {
                setWarning("");
                restoreFocus.current = true;
                onChange(null);
              }}><X size={18} /></button>
          </div>
        </>
      )}
      {(warning || error) && <p role="alert" className={styles.error} id={id + "-error"}>{warning || error}</p>}
    </div>
  );
}

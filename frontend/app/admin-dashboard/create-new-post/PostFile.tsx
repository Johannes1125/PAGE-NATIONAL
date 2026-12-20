import { useRef, useState } from "react";
import Image from "next/image";
import { Eye, FileText, Paperclip, RefreshCw, X } from "lucide-react";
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
  file: File | null;
  imageUrl?: string;
  onChange: (file: File | null) => void;
  onPreview: () => void;
  error?: string;
};

export default function PostFile({ featured, file, imageUrl, onChange, onPreview, error }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [warning, setWarning] = useState("");
  const id = featured ? "featured" : "supporting";

  function select(files: FileList) {
    if (!files.length) return;
    if (files.length > 1) return setWarning("Choose one file at a time.");
    if (featured && !files[0].type.startsWith("image/")) return setWarning("Choose an image file.");
    setWarning("");
    onChange(files[0]);
  }

  return (
    <div className={styles.upload} data-dragging={dragging}
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        select(event.dataTransfer.files);
      }}>
      <input ref={input} hidden type="file" accept={featured ? "image/*" : undefined}
        id={id + "-input"} onChange={(event) => {
          if (event.target.files) select(event.target.files);
          event.target.value = "";
        }} />
      {!file ? (
        <button type="button" id={id} className={featured ? styles.drop : styles.attach}
          data-invalid={!!(warning || error)} aria-describedby={warning || error ? id + "-error" : undefined}
          onClick={() => input.current?.click()}>
          {featured ? (
            <>
              <PhotoIllustration />
              <span><strong>Choose an image</strong> or drag it here</span>
              <small>Use a landscape image for best results</small>
            </>
          ) : (
            <><Paperclip size={17} /> Attach a supporting file <small>Optional</small></>
          )}
        </button>
      ) : (
        <>
          {featured && imageUrl && (
            <button type="button" className={styles.thumbnail} aria-label="View featured image" onClick={onPreview}>
              <Image src={imageUrl} alt="" fill unoptimized />
            </button>
          )}
          <div className={styles.fileRow}>
            <FileText size={17} />
            <span title={file.name}>{file.name}</span>
            {!featured && imageUrl && (
              <button type="button" aria-label="View attached image" title="View image" onClick={onPreview}><Eye size={16} /></button>
            )}
            <button type="button" aria-label="Replace file" title="Replace file" onClick={() => input.current?.click()}><RefreshCw size={16} /></button>
            <button type="button" title="Remove file" aria-label={"Remove " + file.name}
              onClick={() => { setWarning(""); onChange(null); }}><X size={18} /></button>
          </div>
        </>
      )}
      {(warning || error) && <p role="alert" className={styles.error} id={id + "-error"}>{warning || error}</p>}
    </div>
  );
}

"use client";

import Image from "next/image";
import { useCallback, useState, useSyncExternalStore } from "react";
import { failedChapterImages, getChapterImageSource } from "./image-source";
import styles from "./ChapterCover.module.css";

type Props = {
  src?: string | null;
  className?: string;
  imageClassName?: string;
  loading?: "eager" | "lazy";
  showStatus?: boolean;
};

export default function ChapterCover(props: Props) {
  const src = getChapterImageSource(props.src);
  return <CoverImage key={src} {...props} src={src} />;
}

function CoverImage({ src, className = "", imageClassName = "", loading = "lazy", showStatus }: Props) {
  const [loaded, setLoaded] = useState(false);
  const failed = useSyncExternalStore(
    failedChapterImages.subscribe,
    () => Boolean(src && failedChapterImages.getSnapshot().has(src)),
    () => false,
  );
  // Next reassigns the image URL when its error callback changes.
  const recordFailure = useCallback(() => {
    if (src) failedChapterImages.record(src);
  }, [src]);
  const ready = loaded && !failed;

  let status = "Checking cover…";
  if (!src) status = "No cover available. The PAGE fallback is shown.";
  else if (failed) status = "Cover could not load. The PAGE fallback is shown.";
  else if (ready) status = "Cover preview loaded.";

  return (
    <>
      <span className={`${styles.cover} ${className}`} aria-hidden="true">
        {!ready && <span className={styles.fallback} />}
        {src && !failed && (
          <Image
            src={src}
            alt=""
            fill
            unoptimized
            loading={loading}
            className={`${styles.photo} ${imageClassName}`}
            data-ready={ready || undefined}
            onLoad={() => setLoaded(true)}
            onError={recordFailure}
          />
        )}
      </span>
      {showStatus && <span className={styles.status} role="status">{status}</span>}
    </>
  );
}

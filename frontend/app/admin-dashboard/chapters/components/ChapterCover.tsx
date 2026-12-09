import Image from "next/image";
import { useState } from "react";
import type { Chapter } from "../types";

export default function ChapterCover({ chapter }: { chapter: Chapter }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  if (!chapter.coverUrl || chapter.coverUrl === failedUrl) return null;
  return (
    <span className="chapters-cover" aria-hidden="true">
      <Image src={chapter.coverUrl} alt="" fill unoptimized onError={() => setFailedUrl(chapter.coverUrl)} />
    </span>
  );
}

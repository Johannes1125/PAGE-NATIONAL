import { BookOpen } from "lucide-react";
import type { PublishedLibraryDocument } from "./document-library-state";
import styles from "./PublicationCover.module.css";

type Publication = Pick<PublishedLibraryDocument, "id" | "title"> & {
  type: PublishedLibraryDocument["type"] | "";
};

// Original jacket designs for the sample publications. New records use
// the same print series, chosen by publication type.
const byType = {
  Journal: "forest",
  "Research paper": "wave",
  Report: "wind",
  "Conference paper": "crystal",
};

const byId: Record<string, string> = {
  "doc-urban-mobility": "city",
  "doc-public-health": "orbit",
  "doc-digital-literacy": "pixels",
};

function Print({ design }: { design: string }) {
  switch (design) {
    case "forest":
      return (
        <>
          <circle cx="111" cy="34" r="19" fill="#fcdfa0" />
          <path opacity=".45" d="M0 48 39 25 58 36 75 32 118 51 160 24V110H0Z" />
          <path opacity=".72" d="M0 65 58 41 96 54 122 40 160 56V110H0Z" />
          <path fill="var(--cloth)" d="M0 46Q42 51 72 69T160 52V110H0Z" />
          {Array.from({ length: 30 }, (_, i) => (
            <path key={i} fill="var(--shadow)" d="M0 0 5-15 2-14 6-26 4-24 8-43 12-24 10-26 14-14 11-15 16 0Z"
              transform={`translate(${i * 6 - 8} 108) scale(1 ${0.45 + Math.abs(i - 14) / 19 + (i * 7 % 5) / 10})`} />
          ))}
        </>
      );
    case "city":
      return (
        <>
          <circle cx="60" cy="40" r="26" />
          {[36, 60, 43, 23, 53, 77, 49, 66, 41].map((h, i) => (
            <g key={i} transform={`translate(${i * 19 - 5} ${105 - h})`}>
              <path d="M0 85V0L13 -5V85Z" fill="var(--shadow)" />
              <path d="M13 -5 22 0V85H13Z" fill="var(--cloth)" />
              <path d="M3 3V85M7 2V85M11 0V85" stroke="currentColor" strokeWidth=".9" />
            </g>
          ))}
          <path fill="var(--shadow)" d="M0 83Q69 107 160 67V110H0Z" />
          <path fill="none" stroke="currentColor" strokeWidth="2" d="M-4 80Q69 104 164 64M-4 85Q69 109 164 69" />
        </>
      );
    case "wind":
      return (
        <>
          <circle cx="46" cy="45" r="22" />
          <path d="M0 70Q54 89 86 65T160 58V110H0Z" opacity=".6" />
          <path fill="var(--shadow)" d="M0 80Q52 57 102 81T160 73V110H0Z" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={["translate(100 38)", "translate(58 56) scale(.6)", "translate(136 54) scale(.55)"][i]}>
              <path d="M0 0 2 66H-2Z" />
              {[0, 120, 240].map(angle => <path key={angle} transform={`rotate(${angle + 17})`} d="M0 0-3-11 0-36 1-10Z" />)}
            </g>
          ))}
        </>
      );
    case "pixels":
      return Array.from({ length: 96 }, (_, i) => (
        <rect key={i} x={i % 12 * 14} y={Math.floor(i / 12) * 14} width="13" height="13"
          opacity={(i * 23 % 17) / 17 * (i / 96)} />
      ));
    case "orbit":
      return Array.from({ length: 28 }, (_, i) => (
        <ellipse key={i} cx="82" cy="65" rx="78" ry="22" fill="none" stroke="currentColor"
          strokeWidth=".9" transform={`rotate(${i * 6.4} 82 67)`} />
      ));
    case "crystal":
      return Array.from({ length: 18 }, (_, i) => (
        <path key={i} d="M80 6 138 39 138 103 80 136 22 103 22 39Z" fill="none"
          stroke="currentColor" transform={`rotate(${i * 5} 80 71) translate(${i * 2} ${i * 1.78}) scale(${1 - i * .025})`} />
      ));
    default:
      return Array.from({ length: 30 }, (_, i) => (
        <path key={i} fill="none" stroke="currentColor" strokeWidth="1"
          d={`M-5 ${28 + i * 2.6} C48 ${135 - i * 3.9} 95 ${-55 + i * 6.7} 166 ${44 - i * 1.3}`} />
      ));
  }
}

export default function PublicationCover({ record }: { record: Publication }) {
  const design = byId[record.id] ?? (record.type ? byType[record.type] : "wave");
  return (
    <span className={styles.stage} data-design={design} aria-hidden="true">
      <span className={styles.book}>
        <span className={styles.imprint}><BookOpen /> PAGE NATIONAL</span>
        <span className={styles.title} data-long={record.title.length > 26}>{record.title}</span>
        <svg className={styles.print} viewBox="0 0 160 104" preserveAspectRatio="xMidYMin slice" fill="currentColor">
          <Print design={design} />
        </svg>
      </span>
    </span>
  );
}

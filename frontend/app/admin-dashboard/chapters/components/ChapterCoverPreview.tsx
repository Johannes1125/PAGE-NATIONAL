import ChapterCover from "../../../components/chapter-cover/ChapterCover";
import type { WizardImageEntry } from "../types";
import styles from "./ChapterCoverPreview.module.css";

export default function ChapterCoverPreview({ image }: { image?: WizardImageEntry }) {
  return (
    <div className={styles.preview}>
      <ChapterCover src={image?.file_url} className={styles.photo} loading="eager" showStatus />
      {image?.file_name && <span className={styles.filename}>{image.file_name}</span>}
    </div>
  );
}

"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FocusEvent,
} from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUp,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Eye,
  ListCollapse,
  PencilLine,
  Plus,
  Trash2,
  RotateCw,
  X,
} from "lucide-react";
import { gooeyToast } from "goey-toast";
import "goey-toast/styles.css";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import PublicationCover from "./PublicationCover";
import library from "./[slug]/documents.module.css";
import {
  publishLibraryDocuments,
  type PublishedLibraryDocument,
} from "./document-library-state";
import styles from "./DocumentBulkUpload.module.css";

type PublicationType = PublishedLibraryDocument["type"];
type UploadStatus = "uploaded" | "uploading" | "failed";

type BatchFile = {
  id: string;
  filename: string;
  sizeMb: number;
  title: string;
  author: string;
  type: PublicationType | "";
  year: string;
  status: UploadStatus;
  progress: number;
};

const MAX_FILE_SIZE_MB = 50;
const MAX_BATCH_FILES = 20;
const FILES_PER_PAGE = 5;

const publicationTypes: PublicationType[] = [
  "Journal",
  "Research paper",
  "Report",
  "Conference paper",
];

const initialBatch: BatchFile[] = [
  {
    id: "batch-environmental-studies",
    filename: "environmental-studies-vol19.pdf",
    sizeMb: 4.8,
    title: "Journal of Environmental Studies, Vol. 19",
    author: "R. Chen et al.",
    type: "Journal",
    year: "2026",
    status: "uploaded",
    progress: 100,
  },
  {
    id: "batch-machine-learning-healthcare",
    filename: "machine-learning-healthcare.pdf",
    sizeMb: 4.1,
    title: "Machine Learning in Healthcare",
    author: "Dr. Maya Patel",
    type: "Research paper",
    year: "2026",
    status: "uploaded",
    progress: 100,
  },
  {
    id: "batch-coastal-resilience",
    filename: "coastal-resilience-report.pdf",
    sizeMb: 8.2,
    title: "Coastal Resilience Report",
    author: "Coastal Research Institute",
    type: "Report",
    year: "2026",
    status: "uploading",
    progress: 64,
  },
  {
    id: "batch-education-policy",
    filename: "education-policy-review.pdf",
    sizeMb: 1.6,
    title: "Education Policy Review",
    author: "S. Williams",
    type: "Research paper",
    year: "2025",
    status: "failed",
    progress: 0,
  },
  {
    id: "batch-urban-mobility",
    filename: "urban-mobility-study.pdf",
    sizeMb: 3.6,
    title: "Urban Mobility & Sustainable Cities",
    author: "James Wilson",
    type: "Research paper",
    year: "2026",
    status: "uploaded",
    progress: 100,
  },
  {
    id: "batch-renewable-energy",
    filename: "renewable-energy-outlook.pdf",
    sizeMb: 6.4,
    title: "Renewable Energy Outlook 2026",
    author: "Institute for Energy Policy",
    type: "Report",
    year: "2026",
    status: "uploaded",
    progress: 100,
  },
  {
    id: "batch-materials-science",
    filename: "materials-science-advances.pdf",
    sizeMb: 1.9,
    title: "Advances in Materials Science",
    author: "Prof. Elena Rossi",
    type: "Conference paper",
    year: "2026",
    status: "uploaded",
    progress: 100,
  },
  {
    id: "batch-digital-literacy",
    filename: "digital-literacy-higher-ed.pdf",
    sizeMb: 2.3,
    title: "Digital Literacy in Higher Education",
    author: "A. Thompson & S. Lee",
    type: "Research paper",
    year: "2025",
    status: "uploaded",
    progress: 100,
  },
];

function formatFileSize(sizeMb: number) {
  if (sizeMb < 0.1) return `${Math.ceil(sizeMb * 1024)} KB`;
  return `${sizeMb.toFixed(1)} MB`;
}

function formatTransferredSize(sizeMb: number, progress: number) {
  return `${formatFileSize((sizeMb * progress) / 100)} of ${formatFileSize(sizeMb)}`;
}

function titleFromFilename(filename: string) {
  return filename
    .replace(/\.pdf$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function hasDetails(file: BatchFile) {
  return Boolean(file.title.trim() && file.author.trim() && file.type);
}

const backAction = (
  <div className={library.headerActions}>
    <Link href="/admin-dashboard/documents/library" className={library.secondary}>
      <ArrowLeft size={17} aria-hidden="true" />
      Back to library
    </Link>
  </div>
);

function UploadFolder() {
  return (
    <span className={styles.folder} aria-hidden="true">
      <span className={styles.paper} />
      <span className={styles.paper} />
      <span className={styles.front}><CloudUpload size={30} strokeWidth={2.2} /></span>
    </span>
  );
}

function FileStatus({ file, onRetry }: { file: BatchFile; onRetry: () => void }) {
  if (file.status === "uploading") {
    return (
      <span className={styles.progress} title={formatTransferredSize(file.sizeMb, file.progress)}>
        <progress value={file.progress} max={100} aria-label={`Uploading ${file.filename}`} />
        {file.progress}%
      </span>
    );
  }
  if (file.status === "failed") {
    return (
      <button
        className={styles.retry}
        id={`${file.id}-retry`}
        title="Connection interrupted. Retry upload"
        onClick={onRetry}
      >
        <RotateCw size={15} aria-hidden="true" /> Retry
      </button>
    );
  }
  return hasDetails(file) ? (
    <span className={styles.ready}><CheckCircle2 size={15} aria-hidden="true" /> Ready</span>
  ) : (
    <span className={styles.missing}><AlertCircle size={15} aria-hidden="true" /> Missing details</span>
  );
}

export default function DocumentBulkUpload() {
  const [batch, setBatch] = useState(initialBatch);
  const [isDragging, setIsDragging] = useState(false);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [showValidation, setShowValidation] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [touched, setTouched] = useState(() => new Set<string>());
  const [expanded, setExpanded] = useState<string[]>([]);
  const [requestedPage, setPage] = useState(1);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingFocusRef = useRef<string | null>(null);

  const uploadedFiles = batch.filter((file) => file.status === "uploaded");
  const readyFiles = uploadedFiles.filter(hasDetails);
  const incomplete = uploadedFiles.filter((file) => !hasDetails(file));
  const failed = batch.filter((file) => file.status === "failed");
  const uploadingCount = batch.length - uploadedFiles.length - failed.length;
  const totalSize = batch.reduce((total, file) => total + file.sizeMb, 0);
  const pageCount = Math.max(1, Math.ceil(batch.length / FILES_PER_PAGE));
  const page = Math.min(requestedPage, pageCount);
  const visibleBatch = batch.slice((page - 1) * FILES_PER_PAGE, page * FILES_PER_PAGE);
  const firstVisible = batch.length === 0 ? 0 : (page - 1) * FILES_PER_PAGE + 1;
  const lastVisible = Math.min(page * FILES_PER_PAGE, batch.length);
  const allExpanded = batch.every((file) => expanded.includes(file.id));
  const preview = visibleBatch.filter((file) => file.status !== "failed").slice(0, 3);
  const isUploading = uploadingCount > 0;

  useEffect(() => {
    if (!isUploading) return;
    const timer = window.setInterval(() => {
      setBatch((current) =>
        current.map((file) => {
          if (file.status !== "uploading") {
            return file;
          }
          const progress = Math.min(file.progress + 18, 100);
          return {
            ...file,
            progress,
            status: progress === 100 ? "uploaded" : "uploading",
          };
        }),
      );
    }, 450);

    return () => window.clearInterval(timer);
  }, [isUploading]);

  useEffect(() => {
    if (!pendingFocusRef.current) {
      return;
    }
    document.getElementById(pendingFocusRef.current)?.focus();
    pendingFocusRef.current = null;
  }, [page, batch.length, expanded]);

  function goToPage(targetPage: number, targetId = "batch-heading") {
    if (targetPage === page) {
      document.getElementById(targetId)?.focus();
    } else {
      pendingFocusRef.current = targetId;
    }
    setPage(targetPage);
  }

  function filePage(file: BatchFile) {
    return Math.floor(batch.indexOf(file) / FILES_PER_PAGE) + 1;
  }

  function openEditor(file: BatchFile, field = "title") {
    pendingFocusRef.current = `${file.id}-${field}`;
    setPage(filePage(file));
    setExpanded((current) => [...new Set([...current, file.id])]);
  }

  function toggleEditor(id: string) {
    setExpanded((current) => current.includes(id)
      ? current.filter((entry) => entry !== id)
      : [...current, id]);
  }

  const addFiles = (files: FileList | File[]) => {
    const fileList = Array.from(files);
    const errors: string[] = [];
    const newFiles: BatchFile[] = [];
    let remainingSlots = MAX_BATCH_FILES - batch.length;
    const existingNames = new Set(batch.map((file) => file.filename.toLocaleLowerCase()));

    for (const file of fileList) {
      if (!file.name.toLocaleLowerCase().endsWith(".pdf") || file.type !== "application/pdf") {
        errors.push(`${file.name} was not added. Only PDF files are allowed.`);
        continue;
      }

      const sizeMb = file.size / (1024 * 1024);
      if (sizeMb > MAX_FILE_SIZE_MB) {
        errors.push(`${file.name} is larger than 50 MB and was not added.`);
        continue;
      }

      const normalizedName = file.name.toLocaleLowerCase();
      if (existingNames.has(normalizedName)) {
        errors.push(`${file.name} was skipped because a file with that name is already in the batch.`);
        continue;
      }

      if (remainingSlots <= 0) {
        errors.push(`Only ${MAX_BATCH_FILES} files are allowed per batch.`);
        continue;
      }

      newFiles.push({
        id: `upload-${crypto.randomUUID()}`,
        filename: file.name,
        sizeMb,
        title: titleFromFilename(file.name),
        author: "",
        type: "",
        year: String(new Date().getFullYear()),
        status: "uploading",
        progress: 0,
      });
      existingNames.add(normalizedName);
      remainingSlots -= 1;
    }

    if (newFiles.length > 0) {
      if (!errors.length) pendingFocusRef.current = `${newFiles[0].id}-name`;
      setExpanded((current) => [...current, ...newFiles.map((file) => file.id)]);
      setBatch((current) => [...current, ...newFiles]);
      setPage(Math.floor(batch.length / FILES_PER_PAGE) + 1);
    }
    setFileErrors([...new Set(errors)]);
  };

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.currentTarget.files) {
      addFiles(event.currentTarget.files);
    }
    event.currentTarget.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setIsDragging(false);
    addFiles(event.dataTransfer.files);
  };

  const updateFile = (id: string, updates: Partial<BatchFile>) => {
    setBatch((current) =>
      current.map((file) => (file.id === id ? { ...file, ...updates } : file)),
    );
  };

  const removeFile = (id: string) => {
    const index = batch.findIndex((file) => file.id === id);
    const next = batch[index + 1] ?? batch[index - 1];
    pendingFocusRef.current = next ? `${next.id}-name` : "browse-files";
    setExpanded((current) => current.filter((entry) => entry !== id));
    setBatch((current) => current.filter((file) => file.id !== id));
  };

  const retryFile = (id: string) => {
    document.getElementById(`${id}-name`)?.focus();
    updateFile(id, { status: "uploading", progress: 0 });
  };

  function reviewMissingDetails() {
    const file = incomplete[0];
    if (!file) return;
    setShowValidation(true);
    const field = !file.title.trim() ? "title" : !file.author.trim() ? "author" : "type";
    openEditor(file, field);
  }

  const publishReadyFiles = () => {
    if (isPublishing || incomplete.length || readyFiles.length === 0) {
      return;
    }

    setIsPublishing(true);
    try {
      const today = new Date();
      const uploaded = today.toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
      });
      const uploadedIso = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0"),
      ].join("-");
      const publishedDocuments: PublishedLibraryDocument[] = readyFiles.map((file) => ({
        id: file.id,
        title: file.title.trim(),
        author: file.author.trim(),
        size: formatFileSize(file.sizeMb),
        type: file.type as PublicationType,
        year: file.year,
        uploaded,
        uploadedIso,
      }));

      publishLibraryDocuments(publishedDocuments);
      const publishedIds = new Set(readyFiles.map((file) => file.id));
      pendingFocusRef.current = publishedIds.size === batch.length ? "browse-files" : "batch-heading";
      setExpanded((current) => current.filter((id) => !publishedIds.has(id)));
      setBatch((current) => current.filter((file) => !publishedIds.has(file.id)));
      setShowValidation(false);
      gooeyToast.success(
        `${publishedDocuments.length} ${publishedDocuments.length === 1 ? "document" : "documents"} published to the library.`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not publish documents.";
      gooeyToast.error(message);
    } finally {
      setIsPublishing(false);
    }
  };

  function markTouched(event: FocusEvent<HTMLInputElement | HTMLSelectElement>) {
    const id = event.currentTarget.id;
    setTouched((current) => new Set(current).add(id));
  }

  function fieldError(file: BatchFile, field: "title" | "author" | "type") {
    const id = `${file.id}-${field}`;
    return (showValidation || touched.has(id)) && !file[field].trim();
  }

  const cancelBatch = () => {
    if (!window.confirm("Clear all files from this batch?")) return;
    setBatch([]);
    setExpanded([]);
    setPage(1);
    setShowValidation(false);
    setTouched(new Set());
    setFileErrors([]);
    document.getElementById("browse-files")?.focus();
  };

  return (
    <AdminSidebarLayout
      pageClassName=""
      mainClassName=""
      title="Bulk upload"
      subtitle="Upload PDFs, review publication details, and publish to the library."
      headerActions={backAction}
      centerHeaderActions
    >
      <section className={styles.page} aria-label="Bulk upload">
        <div className={styles.workspace} data-empty={!batch.length}>
          <div className={styles.upload}>
            <button
              type="button"
              id="browse-files"
              className={styles.dropzone}
              aria-label="Browse files"
              aria-describedby="file-limits"
              data-dragging={isDragging}
              onClick={() => fileInputRef.current?.click()}
              onDragEnter={(event) => {
                event.preventDefault();
                if (event.dataTransfer.types.includes("Files")) setIsDragging(true);
              }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <UploadFolder />
              <span className={styles.dropText}>
                <strong>{isDragging ? "Release to add PDFs" : "Drop your PDFs here"}</strong>
                <span id="file-limits">Up to {MAX_BATCH_FILES} files · {MAX_FILE_SIZE_MB} MB each</span>
              </span>
              <span className={styles.browse}><Plus size={17} aria-hidden="true" /> Browse files</span>
            </button>
            <input
              ref={fileInputRef}
              hidden
              type="file"
              accept="application/pdf,.pdf"
              multiple
              onChange={handleFileInput}
              aria-label="Choose PDF files"
            />
            {fileErrors.length > 0 && (
              <div className={styles.fileError} role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <ul>
                  {fileErrors.map((error) => <li key={error}>{error}</li>)}
                </ul>
                <button aria-label="Dismiss file errors" onClick={() => setFileErrors([])}>
                  <X size={18} />
                </button>
              </div>
            )}
          </div>

          {batch.length > 0 && (
            <aside className={styles.summary} aria-label="Batch summary">
              {preview.length > 0 && (
                <div className={styles.books} role="group" aria-label="Edit these publications">
                  {preview.map((file) => (
                    <button
                      key={file.id}
                      aria-label={`Edit details for ${file.title || file.filename}`}
                      title={`Edit ${file.title || file.filename}`}
                      onClick={() => openEditor(file)}
                    >
                      <PublicationCover record={file} />
                    </button>
                  ))}
                </div>
              )}
              <div className={styles.overview}>
                <h2 id="batch-summary" tabIndex={-1}>Batch summary</h2>
                <p>{batch.length} {batch.length === 1 ? "file" : "files"} · {formatFileSize(totalSize)}</p>
                <div className={styles.meter} aria-hidden="true">
                  {batch.map((file) => (
                    <span key={file.id} data-state={file.status === "uploaded" && !hasDetails(file) ? "missing" : file.status} />
                  ))}
                </div>
                <div className={styles.counts} aria-live="polite">
                  <div>
                    <CheckCircle2 size={17} className={styles.ready} />
                    Ready to publish <strong>{readyFiles.length}</strong>
                  </div>
                  {isUploading && (
                    <div><CloudUpload size={17} /> Uploading <strong>{uploadingCount}</strong></div>
                  )}
                  {incomplete.length > 0 && (
                    <button className={styles.missing} onClick={reviewMissingDetails}>
                      <AlertCircle size={17} /> Missing details <strong>{incomplete.length}</strong><ChevronRight size={16} />
                    </button>
                  )}
                  {failed.length > 0 && (
                    <button
                      className={styles.failure}
                      onClick={() => goToPage(filePage(failed[0]), `${failed[0].id}-retry`)}
                      title="Go to the first failed upload"
                    >
                      <AlertCircle size={17} /> Upload failed <strong>{failed.length}</strong><ChevronRight size={16} />
                    </button>
                  )}
                </div>
                <button
                  className={styles.publish}
                  disabled={!uploadedFiles.length || isPublishing}
                  onClick={incomplete.length ? reviewMissingDetails : publishReadyFiles}
                >
                  {incomplete.length ? (
                    <><PencilLine size={18} /> Review missing details</>
                  ) : (
                    <><BookOpenCheck size={19} /> Publish {readyFiles.length || ""} {readyFiles.length === 1 ? "file" : "files"}</>
                  )}
                </button>
                <p className={styles.access}><Eye size={15} /> View only in the library</p>
              </div>
            </aside>
          )}

          {batch.length > 0 && (
            <section className={styles.batch} aria-labelledby="batch-heading">
              <header className={styles.batchHeader}>
                <h2 id="batch-heading" tabIndex={-1}>Upload queue <span>{batch.length}</span></h2>
                <button onClick={() => setExpanded(allExpanded ? [] : batch.map((file) => file.id))}>
                  {allExpanded ? <ListCollapse size={16} /> : <PencilLine size={16} />}
                  {allExpanded ? "Collapse all" : "Edit all"}
                </button>
                <button className={styles.clear} onClick={cancelBatch}><Trash2 size={16} />Clear all</button>
              </header>

              <ul className={styles.files}>
                {visibleBatch.map((file) => {
                  const isOpen = expanded.includes(file.id);
                  const description = file.status === "failed"
                    ? "Upload failed · Connection interrupted"
                    : isOpen || file.status === "uploading" || !hasDetails(file)
                      ? `${file.filename} · ${formatFileSize(file.sizeMb)}`
                      : [file.author.trim(), file.type, file.year].filter(Boolean).join(" · ");
                  return (
                    <li key={file.id} data-open={isOpen} data-status={file.status}>
                      <div className={styles.fileHeader}>
                        <button
                          id={`${file.id}-name`}
                          className={styles.toggle}
                          onClick={() => toggleEditor(file.id)}
                          aria-expanded={isOpen}
                          aria-controls={`${file.id}-editor`}
                        >
                          <span className={styles.pdf} aria-hidden="true">PDF</span>
                          <span className={styles.fileName}>
                            <strong title={file.title || file.filename}>{file.title.trim() || file.filename}</strong>
                            <span title={file.filename}>{description}</span>
                          </span>
                          <ChevronDown className={styles.chevron} size={17} aria-hidden="true" />
                        </button>
                        <FileStatus file={file} onRetry={() => retryFile(file.id)} />
                        <button
                          className={styles.remove}
                          aria-label={`Remove ${file.filename} from batch`}
                          onClick={() => removeFile(file.id)}
                        >
                          <X size={18} />
                        </button>
                      </div>
                      <fieldset id={`${file.id}-editor`} className={styles.fields} hidden={!isOpen}>
                        <legend className={styles.srOnly}>{file.filename}</legend>
                        {(["title", "author"] as const).map((field) => {
                          const label = field === "title" ? "Title" : "Author";
                          const id = `${file.id}-${field}`;
                          const invalid = fieldError(file, field);
                          return (
                            <label key={field} htmlFor={id}>
                              {label}
                              <input
                                required
                                id={id}
                                value={file[field]}
                                onChange={(event) => updateFile(file.id, { [field]: event.target.value })}
                                onBlur={markTouched}
                                placeholder={field === "title" ? "Document title" : "Author or institution"}
                                aria-invalid={invalid}
                                aria-describedby={invalid ? `${id}-error` : undefined}
                              />
                              {invalid && <span id={`${id}-error`}>{label} is required.</span>}
                            </label>
                          );
                        })}
                        <label htmlFor={`${file.id}-type`}>
                          Publication type
                          <span className={styles.select}>
                            <select
                              required
                              id={`${file.id}-type`}
                              value={file.type}
                              onChange={(event) =>
                                updateFile(file.id, { type: event.target.value as PublicationType | "" })
                              }
                              onBlur={markTouched}
                              aria-invalid={fieldError(file, "type")}
                              aria-describedby={fieldError(file, "type") ? `${file.id}-type-error` : undefined}
                            >
                              <option value="">Select type</option>
                              {publicationTypes.map((type) => <option key={type}>{type}</option>)}
                            </select>
                            <ChevronDown size={16} aria-hidden="true" />
                          </span>
                          {fieldError(file, "type") && <span id={`${file.id}-type-error`}>Type is required.</span>}
                        </label>
                        <label htmlFor={`${file.id}-year`}>
                          Year (optional)
                          <input
                            id={`${file.id}-year`}
                            type="number"
                            min="1000"
                            max="9999"
                            value={file.year}
                            onChange={(event) => updateFile(file.id, { year: event.target.value })}
                            aria-label={`Publication year for ${file.filename}`}
                          />
                        </label>
                      </fieldset>
                    </li>
                  );
                })}
              </ul>
              <footer className={styles.queueFooter}>
                <button
                  className={styles.toSummary}
                  onClick={() => document.getElementById("batch-summary")?.focus()}
                >
                  <ArrowUp size={16} /> Batch summary
                </button>
                {pageCount > 1 && (
                  <nav className={styles.pagination} aria-label="Batch pagination">
                    <span aria-live="polite">{firstVisible}–{lastVisible} of {batch.length}</span>
                    <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => goToPage(page - 1)}>
                      <ChevronLeft size={18} />
                    </button>
                    {Array.from({ length: pageCount }, (_, index) => {
                      const number = index + 1;
                      const hasError = showValidation && incomplete.some((file) => filePage(file) === number);
                      return (
                        <button
                          key={number}
                          type="button"
                          onClick={() => goToPage(number)}
                          aria-current={page === number ? "page" : undefined}
                          aria-label={`Page ${number}${hasError ? ", contains validation errors" : ""}`}
                        >
                          {number}
                          {hasError && <span className={styles.errorDot} />}
                        </button>
                      );
                    })}
                    <button type="button" aria-label="Next page" disabled={page === pageCount} onClick={() => goToPage(page + 1)}>
                      <ChevronRight size={18} />
                    </button>
                  </nav>
                )}
              </footer>
            </section>
          )}
        </div>
      </section>
    </AdminSidebarLayout>
  );
}

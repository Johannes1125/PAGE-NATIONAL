"use client";

import { useState, type FormEvent } from "react";
import {
  documentsApi, publicationTypeCodes, validateDocumentMetadata,
  type AdminLibraryRecord, type DocumentMetadata,
} from "../../lib/documents-api";
import styles from "./[slug]/documents.module.css";

export default function DocumentMetadataForm({
  record, onSave, onCancel,
}: {
  record: AdminLibraryRecord;
  onSave: () => void;
  onCancel: () => void;
}) {
  const [metadata, setMetadata] = useState<DocumentMetadata>(record);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !validateDocumentMetadata(metadata)) return;
    setPending(true);
    setError("");
    try {
      await documentsApi.edit(record.id, metadata);
      onSave();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the document.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className={styles.metadata} onSubmit={save}>
      <label>Title
        <input required maxLength={200} value={metadata.title}
          onChange={(event) => setMetadata({ ...metadata, title: event.target.value })} />
      </label>
      <label>Author
        <input required maxLength={200} value={metadata.author}
          onChange={(event) => setMetadata({ ...metadata, author: event.target.value })} />
      </label>
      <label>Publication type
        <select required value={metadata.type} onChange={(event) => {
          setMetadata({ ...metadata, type: event.target.value as DocumentMetadata["type"] });
        }}>
          {Object.keys(publicationTypeCodes).map((type) => <option key={type}>{type}</option>)}
        </select>
      </label>
      <label>Publication year (optional)
        <input inputMode="numeric" pattern="[1-9][0-9]{3}" value={metadata.year}
          onChange={(event) => setMetadata({ ...metadata, year: event.target.value })} />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} onClick={onCancel} disabled={pending}>Cancel</button>
        <button className={styles.primary} disabled={pending || !validateDocumentMetadata(metadata)}>
          {pending ? "Saving…" : "Save details"}
        </button>
      </div>
    </form>
  );
}

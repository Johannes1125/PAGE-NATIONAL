"use client";

import { useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import {
  documentMetadataErrors, documentsApi, publicationTypeCodes,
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
  const [invalidField, setInvalidField] = useState<{ name: string }>();
  const form = useRef<HTMLFormElement>(null);
  const formId = useId();
  const errors = documentMetadataErrors(metadata);

  useLayoutEffect(() => {
    if (invalidField) form.current?.querySelector<HTMLElement>(`[name="${invalidField.name}"]`)?.focus();
  }, [invalidField]);

  function fieldProps(field: keyof DocumentMetadata) {
    return {
      name: field,
      id: `${formId}-${field}`,
      "aria-invalid": !!invalidField && !!errors[field],
      "aria-describedby": invalidField && errors[field] ? `${formId}-${field}-error` : undefined,
    };
  }

  function fieldError(field: keyof DocumentMetadata) {
    return invalidField && errors[field] && (
      <p id={`${formId}-${field}-error`} role="alert">{errors[field]}</p>
    );
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      setInvalidField({ name: firstInvalid });
      return;
    }
    setPending(true);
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
    <form ref={form} className={styles.metadata} onSubmit={save} noValidate>
      <div>
        <label htmlFor={`${formId}-title`}>Title</label>
        <input {...fieldProps("title")} required maxLength={200} value={metadata.title}
          onChange={(event) => {
            const title = event.currentTarget.value;
            setMetadata(current => ({ ...current, title }));
          }} />
        {fieldError("title")}
      </div>
      <div>
        <label htmlFor={`${formId}-author`}>Author</label>
        <input {...fieldProps("author")} required maxLength={200} value={metadata.author}
          onChange={(event) => {
            const author = event.currentTarget.value;
            setMetadata(current => ({ ...current, author }));
          }} />
        {fieldError("author")}
      </div>
      <div>
        <label htmlFor={`${formId}-type`}>Publication type</label>
        <select {...fieldProps("type")} required value={metadata.type} onChange={(event) => {
          const type = event.currentTarget.value as DocumentMetadata["type"];
          setMetadata(current => ({ ...current, type }));
        }}>
          {!metadata.type && <option value="">Choose a publication type</option>}
          {Object.keys(publicationTypeCodes).map((type) => <option key={type}>{type}</option>)}
        </select>
        {fieldError("type")}
      </div>
      <div>
        <label htmlFor={`${formId}-year`}>Publication year (optional)</label>
        <input {...fieldProps("year")} inputMode="numeric" pattern="[1-9][0-9]{3}" value={metadata.year}
          onChange={(event) => {
            const year = event.currentTarget.value;
            setMetadata(current => ({ ...current, year }));
          }} />
        {fieldError("year")}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} onClick={onCancel} disabled={pending}>Cancel</button>
        <button type="submit" className={styles.primary} disabled={pending}>
          {pending ? "Saving…" : "Save details"}
        </button>
      </div>
    </form>
  );
}

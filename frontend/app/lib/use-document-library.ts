"use client";

import { useEffect, useState } from "react";

const DOCUMENT_LIBRARY_STATE_EVENT = "page-document-library-changed";

export function notifyDocumentLibraryChanged() {
  window.dispatchEvent(new Event(DOCUMENT_LIBRARY_STATE_EVENT));
}

export function useDocumentResource<T>(load: () => Promise<T>) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ revision: number; data?: T; error?: string }>();

  useEffect(() => {
    let cancelled = false;
    load().then(
      (data) => { if (!cancelled) setState({ revision, data }); },
      (error: unknown) => {
        if (!cancelled) {
          setState({ revision, error: error instanceof Error ? error.message : "Could not load documents." });
        }
      },
    );
    return () => { cancelled = true; };
  }, [load, revision]);

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    window.addEventListener(DOCUMENT_LIBRARY_STATE_EVENT, refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener(DOCUMENT_LIBRARY_STATE_EVENT, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return {
    data: state?.data,
    error: state?.revision === revision ? state.error : undefined,
    loading: state?.revision !== revision,
    retry: () => setRevision((value) => value + 1),
  };
}

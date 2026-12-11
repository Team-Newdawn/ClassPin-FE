"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useSessions } from "@/app/_controller/provider/session-store";
import { localizeUploadError } from "@/app/_model/core/i18n";
import type { Slide } from "@/app/_model/core/types";
import { convertToSlides, removeSource } from "@/app/_service/upload/convert";

export const UPLOAD_MAX_FILES = 3;

export type UploadItem = { id: string; file: File; phase: "waiting" | "uploading" | "processing" | "done" | "failed"; progress: number; error?: string; slides?: Slide[] };

/**
 * Staging queue for `MaterialUploadDialog`. Chosen files upload and convert one at a time; nothing becomes a material
 * until `commit`, which saves the converted files to the chosen folder. Files that are removed, or still staged when
 * the dialog closes, have their uploaded source deleted.
 */
export function useMaterialUpload(folderId: string | null) {
  const { t, locale } = useLanguage();
  const { folders, createSession } = useSessions();
  const [targetFolder, setTargetFolder] = useState(folderId);
  const [items, setItems] = useState<UploadItem[]>([]);
  const [busy, setBusy] = useState(false);
  const queue = useRef<UploadItem[]>([]);
  const running = useRef(false);
  const dropped = useRef(new Set<string>());
  // Sources uploaded but not yet saved as a material: item id -> Storage path. Kept in a ref so unmount sees the latest.
  const staged = useRef(new Map<string, string>());
  const closed = useRef(false);

  useEffect(() => {
    closed.current = false;
    const sources = staged.current;
    return () => {
      closed.current = true;
      sources.forEach((sourcePath) => void removeSource(sourcePath));
      sources.clear();
    };
  }, []);

  const update = (id: string, changes: Partial<UploadItem>) => setItems((previous) => previous.map((item) => item.id === id ? { ...item, ...changes } : item));

  const run = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      for (let item = queue.current.shift(); item; item = queue.current.shift()) {
        const { id, file } = item;
        if (dropped.current.has(id)) continue;
        update(id, { phase: "uploading", progress: 0, error: undefined });
        try {
          let slidesReady = 0;
          const result = await convertToSlides(file, {
            onUploadProgress: (fraction) => update(id, fraction >= 1 ? { phase: "processing", progress: 0 } : { phase: "uploading", progress: Math.round(fraction * 100) }),
            onMeta: () => update(id, { phase: "processing" }),
            onSlide: (_slide, total) => update(id, { phase: "processing", progress: Math.round((slidesReady += 1) / total * 100) }),
          });
          // ponytail: convertToSlides cannot be aborted, so a file removed mid-flight finishes and is thrown away here.
          // Pass an AbortSignal down to tus and the convert request if wasted uploads start to matter.
          if (closed.current || dropped.current.has(id)) { if (result.sourcePath) void removeSource(result.sourcePath); continue; }
          if (result.sourcePath) staged.current.set(id, result.sourcePath);
          update(id, { phase: "done", progress: 100, slides: result.slides });
        } catch (error) {
          update(id, { phase: "failed", error: error instanceof Error ? localizeUploadError(locale, error.message) : t("upload.failed") });
        }
      }
    } finally { running.current = false; setBusy(false); }
  };

  const enqueue = (pending: UploadItem[]) => { queue.current.push(...pending); void run(); };

  return {
    folders, targetFolder, setTargetFolder, items, busy,
    /** Returns false, adding nothing, when the list would exceed `UPLOAD_MAX_FILES`. */
    add: (files: File[]) => {
      if (items.length + files.length > UPLOAD_MAX_FILES) return false;
      const pending: UploadItem[] = files.map((file) => ({ id: crypto.randomUUID(), file, phase: "waiting", progress: 0 }));
      setItems((previous) => [...previous, ...pending]);
      enqueue(pending);
      return true;
    },
    retry: (item: UploadItem) => { update(item.id, { phase: "waiting", progress: 0, error: undefined }); enqueue([item]); },
    remove: (item: UploadItem) => {
      dropped.current.add(item.id);
      const sourcePath = staged.current.get(item.id);
      if (sourcePath) { staged.current.delete(item.id); void removeSource(sourcePath); }
      setItems((previous) => previous.filter((row) => row.id !== item.id));
    },
    /** Saves every converted file as a material in the chosen folder and returns how many were saved. */
    commit: async () => {
      let saved = 0;
      setBusy(true);
      try {
        for (const item of items) {
          if (item.phase !== "done" || !item.slides) continue;
          // From here the source belongs to the material (or to a save whose outcome is unknown), so unmount must not delete it.
          const sourcePath = staged.current.get(item.id);
          staged.current.delete(item.id);
          try {
            await createSession({ folderId: targetFolder, title: item.file.name.replace(/\.(pdf|pptx?)$/i, ""), fileName: item.file.name, slides: item.slides, sourcePath });
            saved += 1;
            setItems((previous) => previous.filter((row) => row.id !== item.id));
          } catch {
            update(item.id, { phase: "failed", error: t("upload.failed") });
          }
        }
      } finally { setBusy(running.current); }
      return saved;
    },
  };
}

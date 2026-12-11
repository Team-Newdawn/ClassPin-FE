"use client";

import { useEffect, useState } from "react";
import type { ClassSession } from "@/app/_model/core/types";
import { classSessionPersistenceEnabled, fetchFolderJoinCode } from "@/app/_service/lecture/class-session-service";

/**
 * LRR-030: the code the instructor's QR and link carry. A file in a folder uses the folder's code, so every file in
 * the folder shows the same QR; an unfiled file, or a folder whose code cannot be read, uses the lecture's own code.
 */
export function useJoinCode(session: Pick<ClassSession, "code" | "folderId"> | undefined) {
  const folderId = session?.folderId ?? null;
  const [folderCode, setFolderCode] = useState<{ folderId: string; code: string } | null>(null);
  useEffect(() => {
    if (!folderId || !classSessionPersistenceEnabled) return;
    let active = true;
    fetchFolderJoinCode(folderId)
      .then((code) => { if (active && code) setFolderCode({ folderId, code }); })
      .catch((error) => console.error("Folder join code lookup failed", error));
    return () => { active = false; };
  }, [folderId]);
  return folderCode?.folderId === folderId ? folderCode.code : session?.code ?? "";
}

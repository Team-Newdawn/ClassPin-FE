"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useSessions } from "@/app/_controller/provider/session-store";
import { useBrowserPreferences } from "@/app/_controller/workspace/use-browser-preferences";

import { buildMaterialSearchIndex, searchMaterialIndex } from "@/app/_model/material/material-search";
import type { ClassSession } from "@/app/_model/core/types";

type View = "grid" | "list";

export function useFolderController() {
  const { id } = useParams<{ id: string }>();
  const folderId = id === "unfiled" ? null : id;
  const { t } = useLanguage();
  const router = useRouter();
  const { folders, sessions, deleteSession, moveSessionToFolder, setStatus, ready } = useSessions();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [view, setView] = useState<View>("grid");
  const [sort, setSort] = useState<"recent" | "name">("recent");
  const [materialPreferences, saveMaterialPreferences] = useBrowserPreferences<Record<string, { pinned?: boolean }>>("materials");
  const [moveTarget, setMoveTarget] = useState<ClassSession | null>(null);
  const [startTarget, setStartTarget] = useState<ClassSession | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [movingId, setMovingId] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClassSession | null>(null);
  const [deletingSession, setDeletingSession] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const folder = folderId === null ? { id: "unfiled", name: t("folders.unfiled") } : folders.find((item) => item.id === folderId);
  const scopedSessions = useMemo(() => sessions.filter((session) => session.folderId === folderId), [folderId, sessions]);
  const searchIndex = useMemo(() => buildMaterialSearchIndex(scopedSessions), [scopedSessions]);
  const isPinned = (id: string) => materialPreferences[id]?.pinned === true;
  const visibleSessions = useMemo(() => [...searchMaterialIndex(searchIndex, query)].sort((a, b) =>
    Number(materialPreferences[b.id]?.pinned === true) - Number(materialPreferences[a.id]?.pinned === true)
    || (sort === "name" ? a.title.localeCompare(b.title) : (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))), [materialPreferences, query, searchIndex, sort]);



  const move = async (sessionId: string, nextFolderId: string) => {
    setMoveError(null);
    setMovingId(sessionId);
    try {
      await moveSessionToFolder(sessionId, nextFolderId || null);
      setMoveTarget(null);
    } catch {
      setMoveError(t("folders.moveError"));
    } finally {
      setMovingId(null);
    }
  };

  const openDelete = (session: ClassSession) => {
    setDeleteError(null);
    setDeleteTarget(session);
  };

  const closeDelete = () => {
    if (deletingSession) return;
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deletingSession) return;
    setDeletingSession(true);
    setDeleteError(null);
    try {
      await deleteSession(deleteTarget.id);
      setDeleteTarget(null);
    } catch (error) {
      console.error("Class material deletion failed", error);
      setDeleteError(error instanceof Error ? error.message : t("materials.deleteError"));
    } finally {
      setDeletingSession(false);
    }
  };

  return {
    t,
    folderId,
    folders,
    ready,
    uploadOpen,
    closeUpload: () => setUploadOpen(false),
    view,
    setView,
    sort,
    setSort,
    isPinned,
    togglePin: (session: ClassSession) => saveMaterialPreferences({ [session.id]: { pinned: !isPinned(session.id) } }),
    moveTarget,
    openMove: (session: ClassSession) => { setMoveError(null); setMoveTarget(session); },
    closeMove: () => { if (!movingId) setMoveTarget(null); },
    startTarget,
    // LRR-038: 강의 상태는 자료마다 따로다. LIVE인 자료는 묻지 않고 플레이어를 열고, 아닌 자료는 그 자료의 강의만 시작할지 묻는다.
    requestStart: (session: ClassSession) => {
      if (session.status === "live") return router.push(`/admin/session/${session.id}`);
      setStartError(null);
      setStartTarget(session);
    },
    closeStart: () => { if (!starting) setStartTarget(null); },
    starting,
    startError,
    confirmStart: async () => {
      if (!startTarget || starting) return;
      setStarting(true);
      setStartError(null);
      try {
        await setStatus(startTarget.id, "live");
        router.push(`/admin/session/${startTarget.id}`);
      } catch (error) {
        console.error("Lecture start failed", error);
        setStartError(t("session.saveLectureError"));
        setStarting(false);
      }
    },
    sidebarOpen,
    toggleSidebar: () => setSidebarOpen((open) => !open),
    query,
    setQuery,
    movingId,
    moveError,
    deleteTarget,
    deletingSession,
    deleteError,
    folder,
    scopedSessions,
    visibleSessions,
    requestUpload: () => setUploadOpen(true),
    move,
    openDelete,
    closeDelete,
    confirmDelete
  };
}

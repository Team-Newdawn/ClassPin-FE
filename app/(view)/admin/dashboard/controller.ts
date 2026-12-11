"use client";

import { useMemo, useState } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useSessions } from "@/app/_controller/provider/session-store";

import { summarizeFolders, type FolderSummary } from "@/app/_model/material/stats";
import { normalizeClassFolderColorIndex, CLASS_FOLDER_DEFAULT_PURPOSE, CLASS_UNFILED_COLOR_INDEX, type ClassFolder } from "@/app/_model/core/types";

import { useAuth } from "@/app/_controller/provider/auth-context";
import { useBrowserPreferences } from "@/app/_controller/workspace/use-browser-preferences";
import { useToast } from "@/app/component/layout/toast";
export const UNFILED_ID = "unfiled";

export function useDashboardController() {
  const { t } = useLanguage();
  const { profile } = useAuth();
  const [view, setView] = useState<"grid" | "list">("grid");
  const [sort, setSort] = useState<"recent" | "name">("recent");
  const { folders, sessions, updateFolder, deleteFolder, deleteSession, ready } = useSessions();
  const [folderPreferences, saveFolderPreferences] = useBrowserPreferences<Record<string, { pinned?: boolean; colorIndex?: number }>>("folders");
  const [folderToDelete, setFolderToDelete] = useState<FolderSummary | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [folderEditor, setFolderEditor] = useState(false);
  const [query, setQuery] = useState("");
  const [deletingFolderId, setDeletingFolderId] = useState<string | null>(null);
  const [folderActionError, setFolderActionError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [toast, setToast] = useToast();

  const summaries = useMemo(() => summarizeFolders(folders, sessions, {
    id: UNFILED_ID,
    name: t("folders.unfiled"),
    createdAt: "",
    colorIndex: CLASS_UNFILED_COLOR_INDEX,
    purpose: CLASS_FOLDER_DEFAULT_PURPOSE
  }), [folders, sessions, t]);
  const visibleSummaries = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return summaries.map((folder) => ({ ...folder, colorIndex: normalizeClassFolderColorIndex(folderPreferences[folder.id]?.colorIndex ?? folder.colorIndex) })).filter((folder) => folder.name.toLocaleLowerCase().includes(needle)).sort((a, b) => Number(folderPreferences[b.id]?.pinned === true) - Number(folderPreferences[a.id]?.pinned === true) || (sort === "name" ? a.name.localeCompare(b.name) : (Date.parse(b.updatedAt ?? "") || 0) - (Date.parse(a.updatedAt ?? "") || 0)));
  }, [query, sort, summaries, folderPreferences]);



  const onFolderCreated = (folder: ClassFolder) => setToast(t("folders.createdToast", { name: folder.name }));

  const changeFolderAppearance = (folder: FolderSummary, patch: { pinned?: boolean; colorIndex?: number }) => {
    setFolderActionError(null);
    try { saveFolderPreferences({ [folder.id]: { ...folderPreferences[folder.id], ...patch } }); }
    catch { setFolderActionError(t("folders.appearanceError")); }
  };

  const removeFolder = async (contents: boolean) => {
    if (!folderToDelete || deletingFolderId) return;
    setDeletingFolderId(folderToDelete.id);
    setFolderActionError(null);
    try {
      if (contents) for (const session of sessions.filter((item) => item.folderId === folderToDelete.id)) await deleteSession(session.id);
      await deleteFolder(folderToDelete.id);
      setToast(t("folders.deletedToast", { name: folderToDelete.name }));
      setFolderToDelete(null);
    } catch (error) {
      console.error("Class folder deletion failed", error);
      setFolderActionError(t(contents ? "folders.partialDeleteError" : "folders.deleteError"));
    } finally { setDeletingFolderId(null); }
  };

  return {
    t,
    displayName: profile?.displayName ?? t("nav.myWorkspace"), view, setView, sort, setSort,
    folders,
    ready,
    uploadOpen,
    closeUpload: () => setUploadOpen(false),
    folderEditor,
    query,
    setQuery,
    deletingFolderId,
    folderActionError, setFolderActionError,
    sidebarOpen,
    toggleSidebar: () => setSidebarOpen((open) => !open),
    requestUpload: () => setUploadOpen(true),
    openFolderEditor: () => setFolderEditor(true),
    closeFolderEditor: () => setFolderEditor(false),
    onFolderCreated,
    removeFolder, folderToDelete, setFolderToDelete, folderPreferences, changeFolderAppearance,
    renameFolder: (folder: ClassFolder, name: string) => updateFolder(folder.id, { ...folder, name }),
    visibleSummaries,
    toast, setToast
  };
}

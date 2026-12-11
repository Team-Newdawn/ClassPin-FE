"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/app/_controller/provider/auth-context";
import { reportRequest } from "@/app/_controller/workspace/use-report";
import type { ClassSession } from "@/app/_model/core/types";
import type { ReportSummary } from "../reports/controller";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useBrowserPreferences } from "@/app/_controller/workspace/use-browser-preferences";
import { useSessions } from "@/app/_controller/provider/session-store";

export const lectureDate = (session: { startedAt: string | null; createdAt: string }) => session.startedAt ?? session.createdAt;

/** docs/instructor-insight-dashboard.md §7. */
export function deletedDemoAnalysisIds(sessions: readonly Pick<ClassSession, "id" | "startedAt">[], deletedRuns?: Record<string, string | null>) {
  return sessions.filter(({ id, startedAt }) => deletedRuns?.[id] === (startedAt ?? null)).map(({ id }) => id);
}

type ResultRow = {
  id: string; title: string; folderId: string; folderName: string; lectureTitle: string;
  createdAt: string; updatedAt: string; startedAt?: string | null; slide?: ClassSession["slides"][number]; questions?: number;
};
const koreanDate = new Intl.DateTimeFormat("sv-SE", { year: "2-digit", month: "2-digit", day: "2-digit", timeZone: "Asia/Seoul" });
const englishDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Seoul" });
const fold = (text: string) => text.normalize("NFC").toLocaleLowerCase();

export function useResultList(reports: boolean) {
  const { sessions, folders, ready } = useSessions();
  const { configured, user } = useAuth();
  const userId = user?.id;
  const { locale, t } = useLanguage();
  const allFolders = t("analysisList.allFolders"), unfiled = t("folders.unfiled");
  const [preferences, savePreferences] = useBrowserPreferences<{ pins?: Record<string, boolean>; deletedRuns?: Record<string, string | null> }>(reports ? "report-list" : "analysis-results");
  const pins = preferences.pins ?? {};
  const [savedReports, setSavedReports] = useState<ReportSummary[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(configured), [listError, setListError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [query, changeQuery] = useState(""), [folderId, changeFolder] = useState("all"), [sort, changeSort] = useState("recent");
  const [selectedPage, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<ResultRow | null>(null);
  const [deleting, setDeleting] = useState(false), [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (!configured || !userId) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await reportRequest(reports ? "/api/admin/reports" : "/api/admin/analysis-results", { signal: controller.signal });
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (reports) setSavedReports(data.reports);
        else setDeletedIds(data.deletedLectureIds);
      } catch (error) {
        if (!controller.signal.aborted) setListError((error as Error).message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [configured, userId, reports]);

  const folderNames = new Map(folders.map(({ id, name }) => [id, name]));
  const source = (session?: ClassSession) => ({
    folderId: session?.folderId ?? "", folderName: folderNames.get(session?.folderId ?? "") ?? unfiled,
    lectureTitle: session?.title ?? "", slide: session?.slides[0], questions: session?.questions.length,
  });
  const materials = new Map(sessions.map((item) => [item.materialId, item]));
  const hidden = new Set(configured ? deletedIds : deletedDemoAnalysisIds(sessions, preferences.deletedRuns));
  const rows: ResultRow[] = reports
    ? savedReports.map((row) => ({ ...source(materials.get(row.materialId)), ...row }))
    : sessions.filter((session) => session.status === "ended" && !hidden.has(session.id))
      .map((session) => ({ ...source(session), id: session.id, title: session.title, startedAt: session.startedAt, createdAt: lectureDate(session), updatedAt: lectureDate(session) }));
  const options = [{ id: "all", name: allFolders }, ...folders, { id: "", name: unfiled }];
  const needle = fold(query.trim());
  const visible = rows.filter((row) => (folderId === "all" || folderId === row.folderId)
    && [row.title, row.lectureTitle, row.folderName].some((name) => fold(name).includes(needle)))
    .sort((a, b) => Number(!!pins[b.id]) - Number(!!pins[a.id])
      || (sort === "name" ? a.title.localeCompare(b.title, locale) : b.updatedAt.localeCompare(a.updatedAt))
      || a.id.localeCompare(b.id));
  const pageCount = Math.max(1, Math.ceil(visible.length / 10)), page = Math.min(pageCount, selectedPage);
  const firstPage = Math.floor((page - 1) / 5) * 5 + 1;
  const askDelete = (row: ResultRow | null) => { setDeleteTarget(row); setDeleteError(""); };
  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      if (configured) await reportRequest(`/api/admin/${reports ? "reports" : "analysis-results"}/${encodeURIComponent(deleteTarget.id)}`, { method: "DELETE" });
      if (reports) setSavedReports((items) => items.filter(({ id }) => id !== deleteTarget.id));
      else if (configured) setDeletedIds((ids) => [...ids, deleteTarget.id]);
      else savePreferences({ deletedRuns: { ...preferences.deletedRuns, [deleteTarget.id]: deleteTarget.startedAt ?? null } });
      setDeleteTarget(null);
    } catch (error) { setDeleteError((error as Error).message); }
    finally { setDeleting(false); }
  }
  return {
    ready, folders, sidebarOpen, toggleSidebar: () => setSidebarOpen(!sidebarOpen), query, folderId, sort, options,
    selectedFolder: options.find((folder) => folder.id === folderId)?.name ?? allFolders,
    setQuery: (value: string) => { changeQuery(value); setPage(1); },
    selectFolder: (id: string) => { changeFolder(id); setPage(1); },
    setSort: (value: string) => { changeSort(value); setPage(1); },
    rows: visible.slice((page - 1) * 10, page * 10).map((row) => ({
      ...row, dateLabel: locale === "ko" ? koreanDate.format(new Date(row.createdAt)).replaceAll("-", ".") : englishDate.format(new Date(row.createdAt)),
    })),
    count: visible.length, empty: rows.length === 0, page, setPage, pageCount,
    pages: Array.from({ length: Math.min(5, pageCount - firstPage + 1) }, (_, i) => firstPage + i),
    pins, togglePin: (id: string) => savePreferences({ pins: { ...pins, [id]: !pins[id] } }),
    loading, listError, deleteTarget, deleting, deleteError, askDelete, confirmDelete,
  };
}

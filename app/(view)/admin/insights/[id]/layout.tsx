"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useBrowserPreferences } from "@/app/_controller/workspace/use-browser-preferences";
import { reportRequest } from "@/app/_controller/workspace/use-report";
import { useAuth } from "@/app/_controller/provider/auth-context";
import { useSessions } from "@/app/_controller/provider/session-store";
import { deletedDemoAnalysisIds } from "../controller";
import { DeletedAnalysisIds } from "./deleted-analysis-results";
import shell from "../shell.module.css";
import { LoadingScreen } from "@/app/component/layout/loading-screen";

export default function AnalysisResultLayout({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const { configured, user } = useAuth();
  const { t } = useLanguage();
  const [result, setResult] = useState<{ key: string; error?: string; deletedLectureIds?: string[] } | null>(null);
  const { sessions } = useSessions();
  const [demo] = useBrowserPreferences<{ deletedRuns?: Record<string, string | null> }>("analysis-results");
  const key = JSON.stringify([user?.id, id]);

  useEffect(() => {
    if (!configured || !user) return;
    const controller = new AbortController();
    reportRequest("/api/admin/analysis-results", { signal: controller.signal })
      .then(response => response.json())
      .then(({ deletedLectureIds }: { deletedLectureIds: string[] }) => {
        if (!controller.signal.aborted) setResult({ key, deletedLectureIds });
      }).catch((error: Error) => {
        if (!controller.signal.aborted) setResult({ key, error: error.message });
      });
    return () => controller.abort();
  }, [configured, user, id, key]);

  if (configured && result?.key !== key) return <LoadingScreen />;
  const deletedIds = configured ? result?.deletedLectureIds ?? [] : deletedDemoAnalysisIds(sessions, demo.deletedRuns);
  if (result?.error || deletedIds.includes(id)) return <main className={shell.root}>
    <p className={result?.error ? shell.error : shell.empty} role="status">{result?.error || t("insight.resultDeleted")}</p>
    <Link href="/admin/insights">{t("insight.backToList")}</Link>
  </main>;
  return <DeletedAnalysisIds.Provider value={deletedIds}>{children}</DeletedAnalysisIds.Provider>;
}

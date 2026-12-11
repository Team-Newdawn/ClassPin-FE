"use client";

import { useState } from "react";
import type { ReportView } from "@/app/_model/report/report";
import { useSearchParams } from "next/navigation";
import { useOpenReport } from "@/app/_controller/workspace/use-report";
import { useSessions } from "@/app/_controller/provider/session-store";
export type ReportSummary = Pick<ReportView, "id" | "materialId" | "title" | "status" | "createdAt" | "updatedAt">;

export function useReportHomeController() {
  const { sessions, folders, ready } = useSessions();
  const report = useOpenReport();
  const params = useSearchParams();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  // `?material=` (from the analysis dashboard) preselects that material and its folder.
  const preset = sessions.find((session) => session.materialId === params.get("material"));
  const [picked, setPicked] = useState<{ folderId?: string; materialId?: string }>({});
  const [request, setRequest] = useState("");
  const materials = sessions.filter((session) => session.materialId);
  const folderId = picked.folderId ?? (preset ? preset.folderId ?? "" : folders[0]?.id ?? "");
  const inFolder = materials.filter((session) => (session.folderId ?? "") === folderId);
  // Default: the preset material, else the folder's first ended lecture.
  const materialId = picked.materialId ?? (preset && (preset.folderId ?? "") === folderId ? preset.materialId!
    : inFolder.find((session) => session.status === "ended")?.materialId ?? "");

  return {
    ready, folders, inFolder, folderId, materialId, request, report,
    sidebarOpen, toggleSidebar: () => setSidebarOpen((open) => !open),
    setFolder: (id: string) => setPicked({ folderId: id }), setMaterial: (id: string) => setPicked({ folderId, materialId: id }), setRequest,
    create: () => void report.open(materialId, request.trim() ? { request: request.trim() } : {}),
  };
}

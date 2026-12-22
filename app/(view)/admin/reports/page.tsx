"use client";

import { Button } from "@/app/component/control/button";
import { useAuth } from "@/app/_controller/provider/auth-context";

import { useSearchParams } from "next/navigation";
import { ResultList } from "../insights/result-list";
import { Suspense } from "react";
import { FolderTreeSidebar } from "@/app/component/layout/folder-tree-sidebar";
import { FileText, Folder, Sparkles } from "@/app/component/icon/icons";
import dropdown from "@/app/component/control/dropdown-trigger.module.css";
import { LoadingScreen } from "@/app/component/layout/loading-screen";
import { REPORT_REQUEST_MAX } from "@/app/_model/report/report";
import { useReportHomeController } from "./controller";
import shell from "../insights/shell.module.css";
import { TextArea } from "@/app/component/control/text-area";
import styles from "./page.module.css";

/** Figma ClassPin 2227:2258 (RPT-011/036). */
function ReportHome() {
  const c = useReportHomeController();
  if (!c.ready) return <LoadingScreen />;
  const step = (n: number, title: string, optional?: boolean) => <h2 className={styles.step}><span aria-hidden="true">{n}</span>{title}{optional && <small>선택</small>}</h2>;

  return <main className={`${shell.shell} ${c.sidebarOpen ? "" : shell.collapsed}`}>
    <FolderTreeSidebar folders={c.folders} open={c.sidebarOpen} onToggle={c.toggleSidebar} />
    <div className={shell.root}>
      <header className={shell.head}><h1>리포트</h1><p>강의 데이터를 바탕으로 AI와 함께 리포트를 만들고 다듬어요</p></header>

      <form className={styles.card} onSubmit={(event) => { event.preventDefault(); c.create(); }}>
        <section>
          {step(1, "어떤 자료로 만들까요?")}
          <div className={styles.selectors}>
            <label><span>폴더</span><span className={dropdown.native}><Folder aria-hidden="true" />
              <select value={c.folderId} onChange={(event) => c.setFolder(event.target.value)}>
                {c.folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
                <option value="">미분류</option>
              </select></span></label>
            <label><span>자료</span><span className={dropdown.native}><FileText aria-hidden="true" />
              <select value={c.materialId} onChange={(event) => c.setMaterial(event.target.value)} disabled={!c.inFolder.length}>
                {!c.inFolder.length && <option value="">이 폴더에 자료가 없어요</option>}
                {/* LECTURE_NOT_ENDED: a lecture still before or in LIVE cannot have a report yet. */}
                {c.inFolder.map((session) => <option key={session.id} value={session.materialId!} disabled={session.status !== "ended"}>
                  {session.title}{session.status !== "ended" ? " (강의 종료 후 가능)" : ""}</option>)}
              </select></span></label>
          </div>
        </section>

        <fieldset>
          <legend>{step(2, "원하는 리포트를 설명해 주세요", true)}</legend>
          {/* RPT-031/036: the format is fixed; the prompt shapes the AI-written sections between the overview and the evidence. */}
          <p id="report-prompt-hint" className={styles.hint}>개요 · 슬라이드별 PIN 질문 흐름 · 질문 유형별 분석 · 슬라이드별 분석은 항상 들어가요. 요청은 AI가 쓰는 본문(독자·관점·분량·문체·꼭 넣을 내용)에 반영돼요.</p>
          <div className={styles.prompt}>
            <TextArea value={c.request} onChange={(event) => c.setRequest(event.target.value)} maxLength={REPORT_REQUEST_MAX} rows={4} aria-label="원하는 리포트 설명" aria-describedby="report-prompt-hint"
              placeholder="예) 학과장님께 보고할 문서로, 개조식으로 짧게 써 줘. P.8에 질문이 몰린 이유와 다음 강의 개선안 3개는 꼭 넣어 줘." />
            <Button type="submit" disabled={!c.materialId || c.report.busy}>
              <Sparkles aria-hidden="true" />{c.report.busy ? "만드는 중…" : "AI로 리포트 만들기"}</Button>
          </div>
        </fieldset>
        {c.report.error && <p className={shell.error} role="alert">{c.report.error}</p>}
      </form>

    </div>
  </main>;
}

// useSearchParams needs a Suspense boundary for the static shell.
function ReportRoute() {
  const params = useSearchParams();
  const { user } = useAuth();
  return params.has("material") || params.get("create") === "1"
    ? <ReportHome /> : <ResultList key={user?.id ?? "demo"} reports />;
}
export default function ReportHomePage() {
  return <Suspense fallback={<LoadingScreen />}><ReportRoute /></Suspense>;
}

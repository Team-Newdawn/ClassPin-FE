"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { reportRequest } from "@/app/_controller/workspace/use-report";
import { useSessions } from "@/app/_controller/provider/session-store";
import { reportAge } from "@/app/_model/report/report";
import type { ReportSummary } from "../../controller";
import { Input } from "@/app/component/control/input";
import menuStyles from "@/app/component/navigation/menu.module.css";
import styles from "./report-switcher.module.css";

const icon = (name: string, size = 16) => <Image src={`/assets/design/report-editor/${name}.svg`} alt="" width={size} height={size} />;

export function ReportSwitcher({ reportId, materialId, title }: { reportId: string; materialId: string; title: string }) {
  const { sessions } = useSessions();
  const [open, setOpen] = useState(false), [query, setQuery] = useState("");
  const [reports, setReports] = useState<ReportSummary[] | null>(null), [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null), toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || reports) return;
    const controller = new AbortController();
    reportRequest("/api/admin/reports", { signal: controller.signal }).then((response) => response.json())
      .then((body: { reports: ReportSummary[] }) => setReports(body.reports), (failure: Error) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [open, reports]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const material = sessions.find((session) => session.materialId === materialId);
  const materialNames = new Map(sessions.map((session) => [session.materialId, session.title.normalize("NFC")]));
  const own = (reports ?? []).filter((row) => row.materialId === materialId);
  const needle = query.trim().normalize("NFC").toLowerCase();
  const others = (reports ?? []).filter((report) => report.materialId !== materialId
    && [report.title, materialNames.get(report.materialId) ?? ""].some((label) => label.normalize("NFC").toLowerCase().includes(needle)));
  const close = () => setOpen(false);

  return <div ref={root} className={styles.root} onKeyDown={(event) => { if (event.key === "Escape" && open) { event.stopPropagation(); close(); toggle.current?.focus(); } }}>
    <h1><button ref={toggle} type="button" className={styles.toggle} aria-expanded={open} aria-controls="report-switcher" onClick={() => setOpen(!open)}>
      <span>{title}</span>{icon("chev")}<span className="sr-only">리포트 바꾸기</span>
    </button></h1>
    {open && <div id="report-switcher" className={`${menuStyles.rows} ${styles.panel}`}>
      <p className={styles.group}>이 자료의 리포트{material ? ` · ${material.title.normalize("NFC")}` : ""}</p>
      {error ? <p role="alert" className={styles.error}>{error}</p> : !reports ? <p role="status" className={styles.empty}>불러오는 중…</p>
        : <ul>{own.map((row) => <li key={row.id}>
          <Link href={`/admin/reports/${row.id}`} className={`${menuStyles.item} ${styles.option}`} aria-current={row.id === reportId ? "page" : undefined} onClick={close}>
            {icon(row.id === reportId ? "doc-active" : "doc")}
            <span><b>{row.title}</b><small>{reportAge(row.updatedAt)}</small></span>
            {row.id === reportId && icon("check")}
          </Link></li>)}</ul>}
      <hr />
      <p className={styles.group}>다른 자료의 리포트</p>
      <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="리포트 제목 또는 자료명 검색" aria-label="다른 자료의 리포트 검색" />
      <ul className={styles.materials}>{others.map((report) => <li key={report.id}>
        <Link className={`${menuStyles.item} ${styles.option}`} href={`/admin/reports/${report.id}`} onClick={close}>
          {icon("doc")}
          <span><b>{report.title}</b><small>{[materialNames.get(report.materialId), reportAge(report.updatedAt)].filter(Boolean).join(" · ")}</small></span>
        </Link>
      </li>)}</ul>
      {reports && !others.length && <p className={styles.empty}>{needle ? "검색 결과가 없어요." : "다른 자료로 만든 리포트가 없어요."}</p>}
      <hr />
      <Link href="/admin/reports" className={styles.create} onClick={close}>{icon("plus")}새 리포트 만들기 (자료·템플릿 선택)</Link>
    </div>}
  </div>;
}

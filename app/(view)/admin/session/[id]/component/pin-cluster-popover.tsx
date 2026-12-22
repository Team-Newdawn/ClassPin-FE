"use client";

import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ShortQuestionRow } from "@/app/component/question/short-question-row";
import { useLanguage } from "@/app/_controller/provider/language-context";
import type { Question } from "@/app/_model/core/types";
import { useQuestionSummary, type SummaryPurpose } from "./pin-cluster-controller";
import styles from "./pin-cluster-popover.module.css";

/** 질문 묶음 팝오버와 강의 관리 오른쪽 패널(현재 슬라이드 질문)이 함께 쓰는 AI 요약 상자. `text`가 있으면 AI를 부르지 않고 그 예시를 보여 준다. */
export function QuestionSummary({ questions, folder, className = "", text, refreshKey }: { questions: readonly Question[]; folder: SummaryPurpose; className?: string; text?: string; /** 있으면(슬라이드 ID) 그 슬라이드 요약을 5개 변화·30초 기준으로만 다시 만든다. */ refreshKey?: string }) {
  const { t } = useLanguage();
  const { loading, summary } = useQuestionSummary({ questions, folder, text, refreshKey });
  return <div className={`${styles.summary} ${className}`} aria-busy={loading}>
    <b><Image src="/assets/design/cluster-sparkle.svg" width={14} height={14} alt="" />{t("report.aiSummary")}</b>
    <p role="status">{text ?? (loading ? t("session.clusterSummaryLoading") : summary?.text ?? t(summary?.limited ? "session.summaryRateLimited" : "session.clusterSummaryError"))}</p>
  </div>;
}

export function PinClusterPopover({ questions, folder, summary, highlightedId, onHighlight, onClose }: {
  questions: Question[];
  /** 요약 관점을 정하는 폴더 사용 목적. 미분류 자료는 null. */
  folder: SummaryPurpose;
  /** 강의 준비 화면의 예시 요약. 있으면 AI를 부르지 않는다. */
  summary?: string;
  highlightedId: string | null;
  onHighlight: (id: string) => void;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const ref = useRef<HTMLElement>(null);
  const [sort, setSort] = useState<"empathy" | "newest">("empathy");
  const [open, setOpen] = useState(false);
  const listId = useId();
  // questions는 PIN 번호와 같은 공감순이다. 최신순으로 바꿔도 번호는 PIN에 붙은 번호를 유지한다.
  const sorted = useMemo(() => sort === "newest" ? [...questions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : questions, [questions, sort]);
  const numbers = useMemo(() => new Map(questions.map((question, index) => [question.id, index + 1])), [questions]);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target || ref.current?.contains(target) || target.closest(".pin-cluster-expanded, dialog, [role='dialog'], [role='alertdialog']")) return;
      onClose();
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [onClose]);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [highlightedId, sort, open]);

  const x = questions.reduce((sum, question) => sum + (question.x ?? 0), 0) / questions.length;
  return <section
    ref={ref}
    className={styles.popover}
    role="dialog"
    aria-label={t("session.clusterTitle", { count: questions.length })}
    style={{ left: `clamp(8px, calc(${x * 100}% ${x > 0.5 ? "- 388px" : "+ 68px"}), calc(100% - 328px))` }}
    onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } }}
  >
    <QuestionSummary questions={questions} folder={folder} text={summary} />
    {/* 닫기는 Escape·바깥 클릭. 처음 초점은 목록 펼치기 버튼에 둔다. */}
    <ShortQuestionRow className={styles.toggle} autoFocus aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
      <span className={styles.action}><b>{t("session.clusterViewCount", { count: questions.length })}</b>{t("session.clusterViewAll")}</span>
      {open && <span className={styles.preview} aria-hidden="true">{sorted.find(q => q.id === highlightedId)?.text ?? sorted[0]?.text}</span>}
      <picture>
        <source media="(max-width: 600px)" srcSet={open ? "/assets/design/question/collapse-mobile.svg" : "/assets/design/question/expand-mobile.svg"} width={14} height={14} />
        <Image src="/assets/design/question/expand.svg" alt="" width={20} height={20} />
      </picture>
    </ShortQuestionRow>
    <div id={listId} className={styles.list} hidden={!open}>
      <div className={styles.listHeader}>
        <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} aria-label={t("student.sortQuestions")}>
          <option value="empathy">{t("student.sortByEmpathy")}</option>
          <option value="newest">{t("student.sortByNewest")}</option>
        </select>
      </div>
      {sorted.map((question) => <ShortQuestionRow key={question.id} aria-pressed={question.id === highlightedId} onClick={() => onHighlight(question.id)}>
        <span className={styles.number} aria-hidden="true">{numbers.get(question.id)}</span>
        <span className={styles.text}>{question.text}</span>
        <span className={styles.empathy} aria-label={t("question.empathyCount", { count: question.reactionCount })}><Image src="/assets/design/cluster-thumb.svg" width={12} height={12} alt="" />{question.reactionCount}</span>
      </ShortQuestionRow>)}
    </div>
  </section>;
}

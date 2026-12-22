"use client";

import { DesignIcon } from "@/app/component/icon/design-icon";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import type { ClassSession, Question } from "@/app/_model/core/types";
import { Folder, MessageCircleQuestion, X } from "@/app/component/icon/icons";
import { QuestionCard } from "@/app/component/question/question-card";
import menuStyles from "@/app/component/navigation/menu.module.css";
import styles from "./presentation-lists.module.css";

type Panel = "files" | "questions";

export function PresentationLists({ panel, setPanel, fileItems, questions, selectedQuestionId, onSelectQuestion, sessionId, canListQuestions, switchFile, switchingFile, actionError }: {
  panel: Panel | null;
  setPanel: (panel: Panel | null) => void;
  fileItems: readonly ClassSession[];
  questions: readonly Question[];
  selectedQuestionId: string | null;
  onSelectQuestion: (id: string) => void;
  sessionId: string;
  canListQuestions: boolean;
  switchFile: (id: string) => Promise<void>;
  switchingFile: boolean;
  actionError: string | null;
}) {
  const { t } = useLanguage();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!panel) return;
    closeButton.current?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setPanel(null);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [panel, setPanel]);

  const close = () => {
    setPanel(null);
    trigger.current?.focus({ preventScroll: true });
  };
  const label = (kind: Panel) => t(kind === "files" ? "presentation.folderFiles" : "presentation.slideQuestions");

  return <div className={styles.tools} ref={root} onKeyDown={event => {
    if (panel && event.key === "Escape") { event.stopPropagation(); event.preventDefault(); close(); }
  }} onBlur={event => {
    if (panel && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setPanel(null);
  }}>
    {(["files", "questions"] as const).map(kind => {
      if (kind === "files" ? !fileItems.length : !canListQuestions) return null;
      return <button key={kind} type="button" className={`${styles.fab} ${kind === "files" ? styles.left : styles.right}`}
        title={label(kind)} aria-label={label(kind)} aria-expanded={panel === kind} aria-controls={panel === kind ? id : undefined}
        onClick={event => { trigger.current = event.currentTarget; setPanel(panel === kind ? null : kind); }}>
        {kind === "files" ? <Folder aria-hidden="true" /> : <MessageCircleQuestion aria-hidden="true" />}
      </button>;
    })}
    {panel && <section id={id} aria-label={label(panel)} className={`${styles.panel} ${panel === "files" ? styles.left : styles.right}`}>
      <header className={styles.head}><h2>{label(panel)}</h2>
        <button ref={closeButton} type="button" className={styles.close} aria-label={t("common.close")} onClick={close}><X aria-hidden="true" /></button>
      </header>
      {panel === "files" && actionError && <p role="alert" className={styles.error}>{actionError}</p>}
      {panel === "files" ? <ul className={styles.list}>{fileItems.map(item => <li key={item.id}>
        <Link href={`/admin/session/${encodeURIComponent(item.id)}/present`} prefetch={false} className={menuStyles.item} aria-current={item.id === sessionId ? "page" : undefined} aria-disabled={switchingFile || undefined}
          onClick={event => {
            if (switchingFile) { event.preventDefault(); return; }
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            if (item.id === sessionId) close();
            else void switchFile(item.id);
          }}>
          <DesignIcon name="file" size={20} /><span className={menuStyles.label}>{item.title}</span>
        </Link>
      </li>)}</ul> : questions.length ? <ul className={`${styles.list} ${styles.questions}`}>
        {questions.map(question => <li key={question.id}><QuestionCard question={question} selected={question.id === selectedQuestionId} onClick={() => onSelectQuestion(question.id)} /></li>)}
      </ul> : <p className={styles.empty}>{t("session.noQuestions")}</p>}
    </section>}
  </div>;
}

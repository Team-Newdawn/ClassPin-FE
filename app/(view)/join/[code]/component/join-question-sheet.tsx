"use client";

import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import Image from "next/image";
import { ChevronDown, ChevronLeft, Trash2 } from "@/app/component/icon/icons";
import { Grabber } from "@/app/component/dialog/grabber";
import { QuestionCard } from "@/app/component/question/question-card";
import type { useJoinSessionController } from "../controller";
import { QuestionScope } from "@/app/component/navigation/tabs";
import styles from "./join-question-sheet.module.css";

type Controller = Extract<ReturnType<typeof useJoinSessionController>, { state: "live" }>;

// 손잡이를 이만큼 넘게 끌어야 높이가 바뀐다. 덜 끌면 원래 높이로 돌아간다.
const SNAP_DISTANCE = 24;

/** 청중 화면 PIN 리스트(Figma 329:70240). 휴대폰은 남은 자리를 채우다가 끌면 80%가 되는 바텀 시트, 넓은 화면은 오른쪽 패널이다. */
export function JoinQuestionSheet({ controller }: { controller: Controller }) {
  const {
    t, session, slideQuestions, submittedQuestions, selectedQuestions, selectedQuestionId,
    questionScope, setQuestionScope, questionSort, selectQuestionSort, pendingReactionIds, reactionError,
    toggleQuestionReaction, startEditingQuestion, selectQuestion, clearSelection
  } = controller;
  const [expanded, setExpanded] = useState(false);
  const [dragY, setDragY] = useState<number | null>(null);
  const drag = useRef<{ startY: number; moved: boolean } | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const selecting = selectedQuestions.length > 0;
  const questions = selecting ? selectedQuestions : submittedQuestions;

  const startDrag = (event: PointerEvent<HTMLButtonElement>) => {
    drag.current = { startY: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: PointerEvent<HTMLButtonElement>) => {
    if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const distance = event.clientY - drag.current.startY;
    if (Math.abs(distance) > 4) drag.current.moved = true;
    if (drag.current.moved) setDragY(distance);
  };
  const endDrag = (event: PointerEvent<HTMLButtonElement>) => {
    if (drag.current?.moved) {
      const distance = event.clientY - drag.current.startY;
      if (Math.abs(distance) > SNAP_DISTANCE) setExpanded(distance < 0);
    }
    setDragY(null);
    // 끌기 뒤에 바로 따라오는 click이 높이를 다시 뒤집지 않게, click이 지나간 다음 지운다.
    setTimeout(() => { drag.current = null; });
  };
  // 키보드(Enter·Space)와 짧은 탭은 기본 높이↔80%를 바꾼다.
  const toggle = () => { if (!drag.current?.moved) setExpanded(!expanded); };

  return (
    <div className={styles.slot}><section
      id="student-question-sheet"
      className={styles.sheet}
      data-expanded={expanded}
      data-dragging={dragY !== null || undefined}
      style={dragY === null ? undefined : { "--sheet-drag": `${dragY}px` } as CSSProperties}
      aria-labelledby="student-feedback-title"
    >
      <button
        type="button"
        className={styles.handle}
        aria-label={t("student.resizePinList")}
        aria-expanded={expanded}
        aria-controls="student-question-sheet"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={() => { drag.current = null; setDragY(null); }}
        onClick={toggle}
      ><Grabber /></button>
      <div className={styles.titleRow}>
        {selecting && <button type="button" className={styles.back} onClick={() => { clearSelection(); titleRef.current?.focus(); }} aria-label={t("student.backToPinList")}><ChevronLeft aria-hidden="true" /></button>}
        <h2 id="student-feedback-title" ref={titleRef} tabIndex={-1}>{t(selecting ? "student.selectedPinTitle" : "student.pinListTitle")}</h2>
      </div>
      {!selecting && <header className={styles.head}>
        <QuestionScope label={t("student.commentScope")} value={questionScope} onChange={setQuestionScope}
          slideCount={slideQuestions.length} total={session.questions.length} controls="student-question-list" />
        <label className={styles.sort}><span className="sr-only">{t("student.sortComments")}</span><select value={questionSort} onChange={(event) => selectQuestionSort(event.target.value)}>
          <option value="empathy">{t("student.sortByEmpathy")}</option>
          <option value="newest">{t("student.sortByNewest")}</option>
        </select><ChevronDown aria-hidden="true" /></label>
      </header>}
      <div id="student-question-list" className={styles.body}>
        {questions.length ? <ul className={styles.list}>
          {questions.map((question) => {
            const menuId = `question-menu-${question.id}`;
            const actions = question.isMine && <>
              <button type="button" className={styles.more} popoverTarget={menuId} aria-label={t("student.questionMenu")} onClick={(event) => { const box = event.currentTarget.getBoundingClientRect(); const menu = document.getElementById(menuId); if (menu) Object.assign(menu.style, { left: `${box.right}px`, top: `${box.bottom + 4}px` }); }}><Image src="/assets/design/participant-more.svg" width={18} height={18} alt="" aria-hidden="true" /></button>
              <span id={menuId} popover="auto" className={styles.menu} role="menu">
                <button type="button" role="menuitem" onClick={(event) => { event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover(); startEditingQuestion(question.id); }}>{t("student.editQuestion")}</button>
                <button type="button" role="menuitem" className={styles.danger} disabled title={t("student.deleteUnavailable")}><Trash2 aria-hidden="true" />{t("student.deleteQuestion")}</button>
              </span>
            </>;
            return <li key={question.id}>
              <QuestionCard question={question} onClick={() => selectQuestion(question.id)}
                selected={selectedQuestionId === question.id} clamp={!selecting}
                audience={{
                  pending: pendingReactionIds.has(question.id),
                  onReact: session.allowQuestionReactions ? () => void toggleQuestionReaction(question) : undefined,
                  menu: actions,
                }} />
            </li>;
          })}
        </ul> : <p className={styles.empty}>{t("student.feedbackEmpty")}</p>}
        {reactionError && <p className={styles.error} role="alert">{reactionError}</p>}
      </div>
    </section></div>
  );
}

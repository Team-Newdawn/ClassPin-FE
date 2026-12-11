"use client";

import { useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, X } from "@/app/component/icon/icons";
import { LanguageSwitcher } from "@/app/component/control/language-switcher";
import { LoadingScreen } from "@/app/component/layout/loading-screen";
import { PinLogo } from "@/app/component/icon/pin-logo";
import { SlideCanvas } from "@/app/component/slide/slide-canvas";
import { trapDialogFocus } from "@/app/component/dialog/dialog-focus";
import { JoinControls } from "./component/join-controls";
import { JoinHeader } from "./component/join-header";
import { JoinQuestionSheet } from "./component/join-question-sheet";
import { NICKNAME_MAX_LENGTH, useJoinSessionController, useJoinTarget } from "./controller";
import styles from "./page.module.css";

type Join = ReturnType<typeof useJoinTarget>;
const EMPTY = `${styles.root} student-empty`;
const failedScreen = (t: Join["t"], retry: () => void) => <div className={EMPTY}><PinLogo /><p role="alert">{t("common.tryAgain")}</p><button type="button" className="btn primary" onClick={retry}>{t("common.retry")}</button></div>;
const missingScreen = (t: Join["t"]) => <div className={EMPTY}><PinLogo /><LanguageSwitcher /><h1>{t("student.sessionNotFound")}</h1><p>{t("student.checkLink")}</p></div>;

/** LRR-031: 접속 코드가 이어지는 강의를 찾아 그 강의 화면을 띄운다. 강의가 바뀌면 화면을 새로 시작해 발표자를 다시 따라간다. */
export default function JoinSession() {
  const join = useJoinTarget();
  if (join.failed) return failedScreen(join.t, join.retry);
  if (join.target === undefined) return <LoadingScreen />;
  if (join.target === null) return missingScreen(join.t);
  if (!join.target.code) return <div className={EMPTY}><PinLogo /><LanguageSwitcher /><h1>{join.t("student.waitingTitle")}</h1><p role="status">{join.t("student.waitingDescription")}</p></div>;
  return <JoinLecture key={join.target.code} code={join.target.code} join={join} />;
}

function JoinLecture({ code, join }: { code: string; join: Join }) {
  const controller = useJoinSessionController(code, join);
  const [tapped, setTapped] = useState(false);

  if (controller.state === "loading") return <LoadingScreen />;
  if (controller.state === "failed") return failedScreen(controller.t, controller.retry);
  if (controller.state === "missing") return missingScreen(controller.t);
  if (controller.state === "ended") return <div className={EMPTY}><PinLogo /><LanguageSwitcher /><h1>{controller.t("student.sessionEndedTitle")}</h1><p>{controller.t("student.sessionEndedDescription")}</p><Link className="btn primary" href={controller.finalHref}>{controller.t("experience.complete")}</Link></div>;

  const {
    t, finalHref, session, activeTool, current, slide,
    draftQuestion, draftText, nickname, setNickname, editingQuestionId, viewingQuestion, submitting, toast,
    submitError, composerOpen, selectedQuestionId, selectedClusterIds, slidePins, captureShielded, setCaptureShielded,
    handleSlideWheel, placeDraftTag, selectQuestion, selectCluster, clearSelection, updateDraftText, startMovingDraftTag, moveDraftTag,
    finishMovingDraftTag, openDraftComposer, submit, closeComposer, selectTool
  } = controller;
  const showCoach = !tapped && !composerOpen && !controller.hasOwnQuestions;

  return (
    <main className={`${styles.root} student-shell student-slide-shell`} onPointerDown={() => setTapped(true)} onKeyDown={(event) => { if (event.key === "Escape") { if (composerOpen) closeComposer(); else clearSelection(); } }}>
      <JoinHeader session={{ title: session.title, startedAt: session.startedAt }} code={join.entry} finalHref={finalHref} />
      <section className="student-stage" aria-label={t("student.slideAria", { title: session.title })} onWheel={handleSlideWheel}>
        <div className="student-image-stage">
          <div className="student-image-viewport" onContextMenu={(event) => event.preventDefault()}>
            <div className={`student-canvas lecture-fit tool-${activeTool}`} style={{ "--student-image-width": "min(100%, calc((100dvh - 180px) * 16 / 9))" } as CSSProperties}>
              <SlideCanvas
                slide={slide}
                questions={slidePins}
                selectedId={selectedQuestionId}
                onSelectPin={selectQuestion}
                onSelectCluster={selectCluster}
                expandedIds={selectedClusterIds}
                highlightedId={selectedQuestionId}
                onCanvasClick={activeTool === "pin" ? placeDraftTag : undefined}
              >
                {showCoach && <span className="participant-coach" aria-hidden="true">{t("student.coachTap")}</span>}
                {draftQuestion && !editingQuestionId && <button
                  className="draft-pin"
                  style={{ left: `${draftQuestion.x * 100}%`, top: `${draftQuestion.y * 100}%` }}
                  aria-label={t("student.movePin")}
                  onPointerDown={startMovingDraftTag}
                  onPointerMove={moveDraftTag}
                  onPointerUp={finishMovingDraftTag}
                  onPointerCancel={finishMovingDraftTag}
                  onClick={openDraftComposer}
                  onKeyDown={(event) => { const delta = { ArrowLeft: [-.01, 0], ArrowRight: [.01, 0], ArrowUp: [0, -.01], ArrowDown: [0, .01] }[event.key]; if (delta) { event.preventDefault(); placeDraftTag(Math.max(0, Math.min(1, draftQuestion.x + delta[0])), Math.max(0, Math.min(1, draftQuestion.y + delta[1]))); } }}
                >
                  <span className="question-pin-dot" aria-hidden="true" />
                </button>}
              </SlideCanvas>
            </div>
          </div>
          <JoinControls controller={controller} />
        </div>
        <JoinQuestionSheet controller={controller} />
      </section>
      <button type="button" className="student-fab" aria-label={t("student.askHere")} onClick={() => { selectTool("pin"); placeDraftTag(.5, .5); }}><Image src="/assets/design/join/pin-add.svg" width={26} height={26} alt="" aria-hidden="true" /></button>
      {captureShielded && <button type="button" className="capture-shield" autoFocus onClick={() => setCaptureShielded(false)}>{t("student.captureShieldResume")}</button>}
      <div className="student-toast-region" role="status">{toast && <div className="student-toast"><span><Check aria-hidden="true" /></span>{toast}</div>}</div>
      {composerOpen && <div className={`student-modal-backdrop ${viewingQuestion ? "modal-blocking" : "sheet"}`} onMouseDown={(event) => { if (event.target === event.currentTarget) closeComposer(); }}>
        <section className="student-question-modal" role="dialog" aria-modal={viewingQuestion ? true : undefined} aria-labelledby="question-modal-title" onKeyDown={(event) => { if (viewingQuestion) trapDialogFocus(event); }}>
          {viewingQuestion ? <div className="student-answer-view">
            <button type="button" className="icon-btn modal-close" onClick={closeComposer} aria-label={t("student.closeComposer")}><X /></button>
            <h2 id="question-modal-title">{t("student.myQuestion")}</h2>
            <p className="student-answer-question">{viewingQuestion.text}</p>
            <button className="btn primary large full" onClick={closeComposer}>{t("common.confirm")}</button>
          </div> : <>
            <span className="student-sheet-handle" aria-hidden="true" />
            <h2 id="question-modal-title" className="student-sheet-title">{editingQuestionId ? t("student.editPrompt") : t("student.askHere")}</h2>
            {!editingQuestionId && <label className="student-nickname"><span>{t("student.nickname")}</span>
              <input type="text" value={nickname} onChange={(event) => setNickname(event.target.value)} maxLength={NICKNAME_MAX_LENGTH} placeholder={t("student.nicknamePlaceholder")} aria-describedby="student-nickname-hint" autoComplete="nickname" />
              <small id="student-nickname-hint">{t("student.nicknameHint")}</small>
            </label>}
            <div className="textarea-wrap"><textarea autoFocus aria-label={t("student.optionalQuestion")} value={draftText} onChange={(event) => updateDraftText(event.target.value)} maxLength={300} placeholder={t("student.placeholder")} /><span>{t("common.slideLabel", { number: current + 1 })} | {draftText.length} / 300</span></div>
            {submitError && <div className="student-submit-error" role="alert">{submitError}</div>}
            <div className="student-sheet-actions">
              <button type="button" className="cancel" onClick={closeComposer}>{t("common.cancel")}</button>
              <button type="button" className="send" onClick={() => void submit()} disabled={submitting}>{submitting && <span className="spinner" />}{editingQuestionId ? t("student.sendEdited") : t("student.sendQuestion")}</button>
            </div>
          </>}
        </section>
      </div>}
    </main>
  );
}

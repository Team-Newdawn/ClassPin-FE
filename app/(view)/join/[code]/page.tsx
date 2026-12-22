"use client";

import { Button } from "@/app/component/control/button";
import { IconButton } from "@/app/component/control/icon-button";
import { useState, type CSSProperties } from "react";
import Image from "next/image";
import { ParticipationStatus } from "./component/participation-status";
import { Toast } from "@/app/component/layout/toast";
import { X } from "@/app/component/icon/icons";
import { LanguageSwitcher } from "@/app/component/control/language-switcher";
import { LoadingScreen } from "@/app/component/layout/loading-screen";
import { PinLogo } from "@/app/component/icon/pin-logo";
import { PinMarker } from "@/app/component/indicator/pin-marker";
import { SlideCanvas } from "@/app/component/slide/slide-canvas";
import { trapDialogFocus } from "@/app/component/dialog/dialog-focus";
import { JoinControls } from "./component/join-controls";
import { JoinHeader } from "./component/join-header";
import { JoinQuestionSheet } from "./component/join-question-sheet";
import { NICKNAME_MAX_LENGTH, useJoinSessionController, useJoinTarget } from "./controller";
import { Input } from "@/app/component/control/input";
import { TextArea } from "@/app/component/control/text-area";
import styles from "./page.module.css";

type Join = ReturnType<typeof useJoinTarget>;
const EMPTY = `${styles.root} student-empty`;
const failedScreen = (t: Join["t"], retry: () => void) => <div className={EMPTY}><PinLogo /><p role="alert">{t("common.tryAgain")}</p><Button onClick={retry}>{t("common.retry")}</Button></div>;

/** LRR-031: 접속 코드가 이어지는 강의를 찾아 그 강의 화면을 띄운다. 강의가 바뀌면 화면을 새로 시작해 발표자를 다시 따라간다. */
export default function JoinSession() {
  const join = useJoinTarget();
  if (join.failed) return failedScreen(join.t, join.retry);
  if (join.target === undefined) return <LoadingScreen />;
  if (join.target === null) return <ParticipationStatus missing />;
  if (!join.target.code) return <div className={EMPTY}><PinLogo /><LanguageSwitcher /><h1>{join.t("student.waitingTitle")}</h1><p role="status">{join.t("student.waitingDescription")}</p></div>;
  return <JoinLecture key={join.target.code} code={join.target.code} join={join} />;
}

function JoinLecture({ code, join }: { code: string; join: Join }) {
  const controller = useJoinSessionController(code, join);
  const [tapped, setTapped] = useState(false);

  if (controller.state === "loading") return <LoadingScreen />;
  if (controller.state === "failed") return failedScreen(controller.t, controller.retry);
  if (controller.state === "missing") return <ParticipationStatus missing />;
  if (controller.state === "ended") return <ParticipationStatus finalHref={controller.finalHref} />;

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
                mobilePins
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
                  <PinMarker device="mo" state="selected" />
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
      <Toast className={styles.toastRegion} message={toast} />
      {composerOpen && <div className={`student-modal-backdrop ${viewingQuestion ? "modal-blocking" : "sheet"}`} onMouseDown={(event) => { if (event.target === event.currentTarget) closeComposer(); }}>
        <section className="student-question-modal" role="dialog" aria-modal={viewingQuestion ? true : undefined} aria-labelledby="question-modal-title" onKeyDown={(event) => { if (viewingQuestion) trapDialogFocus(event); }}>
          {viewingQuestion ? <div className="student-answer-view">
            <IconButton round className="modal-close" onClick={closeComposer} aria-label={t("student.closeComposer")}><X /></IconButton>
            <h2 id="question-modal-title">{t("student.myQuestion")}</h2>
            <p className="student-answer-question">{viewingQuestion.text}</p>
            <Button full onClick={closeComposer}>{t("common.confirm")}</Button>
          </div> : <>
            <span className="student-sheet-handle" aria-hidden="true" />
            <h2 id="question-modal-title" className="student-sheet-title">{editingQuestionId ? t("student.editPrompt") : t("student.askHere")}</h2>
            {!editingQuestionId && <label className="student-nickname"><span>{t("student.nickname")}</span>
              <Input controlSize="mobile" type="text" value={nickname} onChange={(event) => setNickname(event.target.value)} maxLength={NICKNAME_MAX_LENGTH} placeholder={t("student.nicknamePlaceholder")} aria-describedby="student-nickname-hint" autoComplete="nickname" />
              <small id="student-nickname-hint">{t("student.nicknameHint")}</small>
            </label>}
            <div className="textarea-wrap"><TextArea controlSize="mobile" autoFocus aria-label={t("student.optionalQuestion")} value={draftText} onChange={(event) => updateDraftText(event.target.value)} maxLength={300} placeholder={t("student.placeholder")} /><span>{t("common.slideLabel", { number: current + 1 })} | {draftText.length} / 300</span></div>
            {submitError && <div className="student-submit-error" role="alert">{submitError}</div>}
            <div className="student-sheet-actions">
              <Button variant="gray" size="mobile" onClick={closeComposer}>{t("common.cancel")}</Button>
              <Button loading={submitting} size="mobile" onClick={() => void submit()}>{editingQuestionId ? t("student.sendEdited") : t("student.sendQuestion")}</Button>
            </div>
          </>}
        </section>
      </div>}
    </main>
  );
}

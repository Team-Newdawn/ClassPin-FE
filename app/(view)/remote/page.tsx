"use client";

import { ChevronDown, ChevronLeft, ChevronRight, MessageCircleQuestion, X } from "@/app/component/icon/icons";
import { useCallback, useRef, useState } from "react";
import { presentationOptions, QR_POSITION_LABELS, QR_POSITIONS, QR_SIZES, type PresentationOptions, type QrPosition } from "@/app/_model/presentation/presentation-options";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useLectureRemote } from "@/app/_controller/live/use-lecture-remote";
import { LoadingScreen } from "@/app/component/layout/loading-screen";
import styles from "./page.module.css";

/** 로그인 없는 발표 리모컨. 처음 연 기기 한 대만 LIVE 슬라이드를 한 장씩 넘긴다. */
export default function LectureRemote() {
  const { locale, t } = useLanguage();
  const { state, lecture, syncError, busy, previous, next, changeSettings, questionsOpen, setQuestionsOpen } = useLectureRemote();
  // LRR-039: 설정 묶음마다 세부 설정을 접는다. 처음에는 펴져 있고 저장하지 않는다.
  const [folded, setFolded] = useState({ questions: false, qr: false });
  const questionsRef = useRef<HTMLDialogElement>(null);
  const attachQuestionsRef = useCallback((node: HTMLDialogElement | null) => {
    questionsRef.current = node;
    if (node && !node.open) node.showModal();
  }, []);

  if (state === "loading") return <LoadingScreen />;
  if (state !== "ready" || !lecture) {
    const [title, body] = state === "inUse" ? ["remote.inUseTitle", "remote.inUseBody"] as const
      : state === "revoked" ? ["remote.revokedTitle", "remote.revokedBody"] as const
        : ["remote.offlineTitle", "remote.syncError"] as const;
    return <main className={styles.root}><section className={styles.notice}><h1>{t(title)}</h1><p>{t(body)}</p></section></main>;
  }

  const { currentSlide, slideCount, live } = lecture;
  const disabled = !live || busy;
  const options = presentationOptions({ ...lecture, showQuestionPins: true }, {});
  const changeOptions = (patch: Partial<PresentationOptions>) => changeSettings({ presentation_options: patch });
  const positionLabel = (position: QrPosition) => t(QR_POSITION_LABELS[position]);
  // LRR-040: 리모컨이 고른 질문. 발표 화면이 이 값을 따라 강조한다.
  const focusedQuestionId = lecture.presentationOptions?.focusedQuestionId;
  const slideQuestions = lecture.questions?.filter((question) => question.slideIndex === currentSlide);
  const closeQuestions = () => {
    questionsRef.current?.close();
    setQuestionsOpen(false);
  };
  return <main className={styles.root}>
    <header className={styles.header}>
      <span className={styles.badge} data-live={live}><i aria-hidden="true" />{t(live ? "session.liveLabel" : "session.notStartedLabel")}</span>
      <h1 title={lecture.title}>{lecture.title}</h1>
    </header>
    <p className={styles.page} aria-live="polite"><b>{slideCount ? currentSlide + 1 : 0}</b> / {slideCount}</p>
    {!live && <p className={styles.hint}>{t("remote.waiting")}</p>}
    {syncError && <p className={styles.error} role="alert">{t("remote.syncError")}</p>}
    <div className={styles.controls}>
      <button type="button" className={`${styles.step} ${styles.prev}`} disabled={disabled || currentSlide <= 0} onClick={previous}><ChevronLeft aria-hidden="true" />{t("remote.previous")}</button>
      <button type="button" className={`${styles.step} ${styles.nextStep}`} disabled={disabled || currentSlide >= slideCount - 1} onClick={next}>{t("remote.next")}<ChevronRight aria-hidden="true" /></button>
    </div>
    <button type="button" className={styles.questionsButton} disabled={!live} onClick={() => setQuestionsOpen(true)} aria-haspopup="dialog" aria-expanded={questionsOpen} aria-controls="remote-questions">
      <MessageCircleQuestion aria-hidden="true" /><span>{t("session.questionList")}</span><b>{lecture.questionCount}</b>
    </button>
    <section className={styles.settings} aria-label={t("remote.displaySettings")}>
      <div className={styles.groupHead}>
        <button type="button" className={styles.fold} aria-expanded={!folded.questions} aria-controls="remote-questions-settings" onClick={() => setFolded({ ...folded, questions: !folded.questions })}><ChevronDown aria-hidden="true" />{t("session.questionDisplay")}</button>
        <button type="button" className={styles.switch} role="switch" aria-label={t("session.questionDisplay")} aria-checked={lecture.showQuestionPins} disabled={disabled} onClick={() => changeSettings({ show_question_pins: !lecture.showQuestionPins })}><i className={styles.switchTrack} aria-hidden="true" /></button>
      </div>
      <div id="remote-questions-settings" className={styles.groupBody} hidden={folded.questions}>
        <div className={styles.modes} role="group" aria-label={t("session.questionDisplay")}>
          {(["pins", "questions", "bubbles"] as const).map(mode => <button key={mode} type="button" aria-pressed={options.questionMode === mode} disabled={disabled || !lecture.showQuestionPins} onClick={() => changeSettings({ show_question_labels: mode === "questions" || mode === "bubbles", presentation_options: { questionBubbles: mode === "bubbles" } })}>{mode === "bubbles" ? (locale === "ko" ? "슬라이드쇼 모드" : "Slideshow mode") : t(mode === "pins" ? "session.pinsOnly" : "session.pinsAndQuestions")}</button>)}
        </div>
      </div>
      <hr />
      <div className={styles.groupHead}>
        <button type="button" className={styles.fold} aria-expanded={!folded.qr} aria-controls="remote-qr-settings" onClick={() => setFolded({ ...folded, qr: !folded.qr })}><ChevronDown aria-hidden="true" />{t("session.qrCode")}</button>
        <button type="button" className={styles.switch} role="switch" aria-label={t("session.qrCode")} aria-checked={lecture.showPresentationQr} disabled={disabled} onClick={() => changeSettings({ show_presentation_qr: !lecture.showPresentationQr })}><i className={styles.switchTrack} aria-hidden="true" /></button>
      </div>
      <div id="remote-qr-settings" className={styles.groupBody} hidden={folded.qr}>
        <h2>{t("session.qrLayout")}</h2>
        <div className={styles.positions} role="group" aria-label={t("session.qrPosition")}>
          {QR_POSITIONS.map(position => <button key={position} type="button" data-position={position} aria-pressed={options.qrPosition === position} disabled={disabled || !lecture.showPresentationQr} onClick={() => {
            const base = position.endsWith("center") ? lecture.presentationQrPosition : position as typeof lecture.presentationQrPosition;
            changeSettings({ presentation_qr_position: base, presentation_options: { qrPosition: position, qrBasePosition: base, qrOffset: null } });
          }}><span className={styles.thumbnail} aria-hidden="true" /><span>{positionLabel(position)}</span></button>)}
        </div>
        <hr />
        <h2>{t("session.qrSize")}</h2>
        <div className={styles.sizes} role="group" aria-label={t("session.qrSize")}>
          {QR_SIZES.map(({ size, label }) => <button key={size} type="button" aria-pressed={options.qrSize === size} disabled={disabled || !lecture.showPresentationQr} onClick={() => changeOptions({ qrSize: size })}><b>{label}</b><small>{size}px</small></button>)}
        </div>
        <hr />
        <button type="button" className={styles.toggle} role="switch" aria-checked={options.qrEditable} disabled={disabled || !lecture.showPresentationQr} onClick={() => changeOptions({ qrEditable: !options.qrEditable })}><span>{t("session.qrEditable")}</span><i className={styles.switchTrack} aria-hidden="true" /></button>
        <p className={styles.editHint}>{t("session.qrEditHint")}</p>
      </div>
    </section>
    {questionsOpen && <dialog id="remote-questions" ref={attachQuestionsRef} className={styles.dialog} aria-labelledby="remote-questions-title" onClose={() => setQuestionsOpen(false)} onCancel={(event) => { event.preventDefault(); closeQuestions(); }} onClick={(event) => { if (event.target === event.currentTarget) closeQuestions(); }}>
      <section className={styles.sheet}>
        <header className={styles.sheetHeader}>
          <h2 id="remote-questions-title">{t("common.slideNumber", { number: currentSlide + 1 })} <span>{slideQuestions?.length ?? "…"}</span></h2>
          <button type="button" onClick={closeQuestions} aria-label={t("session.closeQuestions")}><X aria-hidden="true" /></button>
        </header>
        {syncError && <p className={styles.error} role="alert">{t("remote.syncError")}</p>}
        {slideQuestions === undefined ? <p className={styles.hint} role="status">{t("remote.loadingQuestions")}</p>
          : slideQuestions.length ? <ul className={styles.questionList} tabIndex={0} aria-label={t("session.questionList")}>{slideQuestions.map((question) => <li key={question.id}>
            <button type="button" aria-pressed={question.id === focusedQuestionId} disabled={!live} onClick={() => changeOptions({ focusedQuestionId: question.id === focusedQuestionId ? null : question.id })}>{question.text}</button>
          </li>)}</ul> : <p className={styles.hint}>{t("session.noQuestions")}</p>}
      </section>
    </dialog>}
  </main>;
}

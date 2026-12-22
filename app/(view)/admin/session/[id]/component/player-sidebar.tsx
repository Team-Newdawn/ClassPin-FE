"use client";

import { useState } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { FileText, GripVertical, MessageCircleQuestion } from "@/app/component/icon/icons";
import { MAX_QUESTION_PANEL, MIN_QUESTION_PANEL, type useSessionAdminController } from "../controller";
import { QuestionSummary } from "./pin-cluster-popover";
import { QuestionCard } from "@/app/component/question/question-card";
import { TextArea } from "@/app/component/control/text-area";
import { QuestionScope, Tabs } from "@/app/component/navigation/tabs";
import styles from "./player-sidebar.module.css";
import { SortMenu } from "@/app/component/control/sort-menu";

type SidebarTab = "questions" | "notes";
const NOTE_MAX = 10000;

/** 강의 관리 플레이어의 오른쪽 패널. 실시간 질문과 발표자 노트를 탭으로 나눈다. */
export function PlayerSidebar({ controller }: { controller: ReturnType<typeof useSessionAdminController> }) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<SidebarTab>("questions");
  const {
    session, slide, liveReactions, slideQuestions, panelQuestions, selected,
    questionScope, setQuestionScope, questionSort, setQuestionSort, questionPanelWidth,
    noteDraft, noteDirty, noteSavingSlideId, noteSavedSlideId, changeNoteDraft, saveNoteOnBlur,
    selectQuestionFromList, startQuestionPanelResize, resizeQuestionPanel, finishQuestionPanelResize,
    cancelQuestionPanelResize, resizeQuestionPanelByKeyboard
  } = controller;
  if (!session || !slide) return null;

  const live = session.status === "live";
  const noteStatus = noteSavingSlideId === slide.id
    ? t("session.speakerNotesSaving")
    : noteDirty
      ? t("session.speakerNotesPending")
      : noteSavedSlideId === slide.id
        ? t("session.speakerNotesSaved")
        : t("session.speakerNotesAutosaveHint");

  return <aside className={styles.sidebar}>
    <div
      className={styles.resizer}
      role="separator"
      aria-orientation="vertical"
      aria-label={t("session.resizeQuestions")}
      aria-valuemin={MIN_QUESTION_PANEL}
      aria-valuemax={MAX_QUESTION_PANEL}
      aria-valuenow={questionPanelWidth}
      tabIndex={0}
      onPointerDown={startQuestionPanelResize}
      onPointerMove={resizeQuestionPanel}
      onPointerUp={finishQuestionPanelResize}
      onPointerCancel={cancelQuestionPanelResize}
      onKeyDown={resizeQuestionPanelByKeyboard}
    ><GripVertical /></div>

    <Tabs<SidebarTab> id="player-sidebar" label={t("session.liveQuestions")} value={tab} onChange={setTab}
      items={[["questions", t("session.liveQuestionsTab")], ["notes", t("session.speakerNotesTab")]]} />

    <section id="player-sidebar-panel-questions" className={styles.panel} role="tabpanel" aria-labelledby="player-sidebar-tab-questions" hidden={tab !== "questions"}>
      <div className={styles.controls}>
        <QuestionScope label={t("session.questionScope")} value={questionScope} onChange={setQuestionScope}
          slideCount={slideQuestions.length} total={session.questions.length} />
        <SortMenu variant="text" value={questionSort} onChange={setQuestionSort} options={[["empathy", t("student.sortByEmpathy")], ["latest", t("student.sortByNewest")]]} label={t("student.sortQuestions")} />
      </div>
      <div className={`${styles.list} ${panelQuestions.length ? "" : styles.listEmpty}`}>
        {slideQuestions.length > 0 && <QuestionSummary questions={slideQuestions} folder={controller.folder ?? null} className={styles.summary} refreshKey={slide.id} />}
        {panelQuestions.length
          ? panelQuestions.map((q) => <QuestionCard key={q.id} question={q} selected={selected?.id === q.id} onClick={() => selectQuestionFromList(q.id, q.slideIndex)} />)
          : <div className={`${styles.empty} ${live ? styles.emptyLive : ""}`}><span><MessageCircleQuestion aria-hidden="true" /></span><b>{t(live ? "session.waitingQuestions" : "session.waitingFirstQuestion")}</b><small>{t(live ? "session.waitingQuestionsHint" : "session.waitingFirstQuestionHint")}</small></div>}
      </div>
    </section>

    <section id="player-sidebar-panel-notes" className={styles.panel} role="tabpanel" aria-labelledby="player-sidebar-tab-notes" hidden={tab !== "notes"}>
      <div className={styles.noteHead}>
        <FileText aria-hidden="true" />
        <b id="speaker-note-label">{t("session.speakerNotesTab")}</b>
        <span>{t("common.slideLabel", { number: session.currentSlide + 1 })}</span>
        <small id="speaker-note-status" role="status" aria-live="polite">{noteStatus}</small>
      </div>
      <TextArea
        id="speaker-note"
        className={styles.note}
        aria-labelledby="speaker-note-label"
        aria-describedby="speaker-note-status"
        value={noteDraft}
        maxLength={NOTE_MAX}
        placeholder={t("session.speakerNotesHint")}
        onChange={(event) => changeNoteDraft(event.target.value)}
        onBlur={saveNoteOnBlur}
      />
      <span className={styles.counter} aria-hidden="true">{noteDraft.length.toLocaleString("en-US")} / {NOTE_MAX.toLocaleString("en-US")}</span>
    </section>

    <div className={styles.reactions} aria-hidden="true">
      {liveReactions.map((reaction) => <span key={reaction.id} style={{ left: `${reaction.left}%`, animationDelay: `${reaction.delay}ms` }}>{reaction.emoji}</span>)}
    </div>
  </aside>;
}

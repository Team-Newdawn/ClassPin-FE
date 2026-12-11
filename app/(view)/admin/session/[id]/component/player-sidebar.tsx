"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { ChevronDown, FileText, GripVertical, MessageCircleQuestion } from "@/app/component/icon/icons";
import { MAX_QUESTION_PANEL, MIN_QUESTION_PANEL, type useSessionAdminController } from "../controller";
import { QuestionSummary } from "./pin-cluster-popover";
import { QuestionCard } from "./question-card";
import styles from "./player-sidebar.module.css";
import { uiZoom } from "@/app/component/layout/ui-zoom";

type SidebarTab = "questions" | "notes";
const TABS: SidebarTab[] = ["questions", "notes"];
const NOTE_MAX = 10000;

/** 강의 관리 플레이어의 오른쪽 패널. 실시간 질문과 발표자 노트를 탭으로 나눈다. */
export function PlayerSidebar({ controller }: { controller: ReturnType<typeof useSessionAdminController> }) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<SidebarTab>("questions");
  const tabRefs = useRef<Record<SidebarTab, HTMLButtonElement | null>>({ questions: null, notes: null });
  const sortButtonRef = useRef<HTMLButtonElement>(null);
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
  const sortLabel = t(questionSort === "empathy" ? "student.sortByEmpathy" : "student.sortByNewest");

  const moveTab = (event: KeyboardEvent<HTMLElement>) => {
    const index = TABS.indexOf(tab);
    const next = { ArrowRight: TABS[(index + 1) % TABS.length], ArrowLeft: TABS[(index + TABS.length - 1) % TABS.length], Home: TABS[0], End: TABS[TABS.length - 1] }[event.key];
    if (!next) return;
    event.preventDefault();
    setTab(next);
    tabRefs.current[next]?.focus();
  };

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

    <div className={styles.tabs} role="tablist" aria-label={t("session.liveQuestions")} onKeyDown={moveTab}>
      {TABS.map((item) => <button
        key={item}
        ref={(node) => { tabRefs.current[item] = node; }}
        type="button"
        role="tab"
        id={`player-sidebar-tab-${item}`}
        aria-selected={tab === item}
        aria-controls={`player-sidebar-panel-${item}`}
        tabIndex={tab === item ? 0 : -1}
        onClick={() => setTab(item)}
      >{t(item === "questions" ? "session.liveQuestionsTab" : "session.speakerNotesTab")}</button>)}
    </div>

    <section id="player-sidebar-panel-questions" className={styles.panel} role="tabpanel" aria-labelledby="player-sidebar-tab-questions" hidden={tab !== "questions"}>
      <div className={styles.controls}>
        <div className={styles.scope} role="group" aria-label={t("session.questionScope")}>
          {(["slide", "all"] as const).map((scope) => <button key={scope} type="button" aria-pressed={questionScope === scope} onClick={() => setQuestionScope(scope)}>
            {t(scope === "slide" ? "session.thisSlide" : "common.all")}<span className={styles.chip}>{scope === "slide" ? slideQuestions.length : session.questions.length}</span>
          </button>)}
        </div>
        <button ref={sortButtonRef} type="button" className={styles.sort} popoverTarget="question-sort-menu" aria-haspopup="menu" aria-label={`${t("student.sortQuestions")}: ${sortLabel}`} onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const menu = document.getElementById("question-sort-menu"), zoom = uiZoom();
          if (menu) Object.assign(menu.style, { left: `${Math.max(8, Math.min(box.right / zoom - 150, window.innerWidth / zoom - 158))}px`, top: `${Math.max(8, Math.min(box.bottom / zoom + 6, window.innerHeight / zoom - 98))}px` });
        }}>{sortLabel}<ChevronDown aria-hidden="true" /></button>
      </div>
      <div id="question-sort-menu" popover="auto" className={styles.sortMenu} role="menu" aria-label={t("student.sortQuestions")} onToggle={(event) => { if (event.newState === "open") event.currentTarget.querySelector<HTMLElement>("[aria-checked=true]")?.focus(); }} onKeyDown={(event) => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const items = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=menuitemradio]")];
        const index = items.indexOf(document.activeElement as HTMLElement);
        items[(index + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
      }}>
        {(["empathy", "latest"] as const).map((sort) => <button key={sort} type="button" role="menuitemradio" aria-checked={questionSort === sort} onClick={(event) => { setQuestionSort(sort); event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover(); sortButtonRef.current?.focus(); }}>
          <span aria-hidden="true">{questionSort === sort ? "✓" : ""}</span>{t(sort === "empathy" ? "student.sortByEmpathy" : "student.sortByNewest")}
        </button>)}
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
      <textarea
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

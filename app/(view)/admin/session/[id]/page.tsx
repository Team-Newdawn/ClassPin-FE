"use client";

import { Button } from "@/app/component/control/button";
import { IconButton } from "@/app/component/control/icon-button";
import { MobileLecture } from "./component/mobile-lecture";
import { PlayerHeader } from "./component/player-header";
import { useState } from "react";
import { Toast } from "@/app/component/layout/toast";
import { ChevronLeft, ChevronRight, ListFilter, MoreHorizontal, Search, Trash2, X } from "@/app/component/icon/icons";
import { ShareDialog } from "@/app/component/dialog/share-dialog";
import { RemoteDialog } from "./component/remote-dialog";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { LoadingScreen } from "@/app/component/layout/loading-screen";
import { QuestionMeta } from "@/app/component/question/question-card";
import { SlideCanvas } from "@/app/component/slide/slide-canvas";
import { StatusBadge } from "./component/status-badge";
import { useSessionAdminController } from "./controller";
import { Input } from "@/app/component/control/input";
import { Badge } from "@/app/component/indicator/badge";
import styles from "./page.module.css";
import { LecturePreparation } from "./component/lecture-preparation";
import { PinClusterPopover } from "./component/pin-cluster-popover";
import { PlayerSidebar } from "./component/player-sidebar";
import { usePinCluster } from "./component/pin-cluster-controller";


import { trapDialogFocus } from "@/app/component/dialog/dialog-focus";
import { uiZoom } from "@/app/component/layout/ui-zoom";

export default function SessionAdmin() {
  const { t, timeAgo } = useLanguage();
  const controller = useSessionAdminController();
  const [menuSlideId, setMenuSlideId] = useState<string | null>(null);
  const [remoteOpen, setRemoteOpen] = useState(false);
  const { expandedIds, highlightedId, highlightPin, clusterQuestions, openCluster, closeCluster } = usePinCluster(controller.slide?.id, controller.session?.questions ?? []);
  const {
    prepare, showQuestionLabels,
    ready, session, liveElapsed, audienceCount, slide, questionsBySlide, questionCounts, slideQuestions,
    selected, visibleQuestions, tab, filter, query, shareOpen, copied,
    actionError, lectureSaving, presentationError, questionPanelWidth,
    deleteTarget, deletingSlide,
    deleteSlideError, deleteTargetQuestionCount, joinUrl, joinCode, playerWorkspaceRef, filmstripRef,
    handleSlideWheel,
    closeShare, changeQuery, changeFilter, selectQuestion,
    selectQuestionFromList, changeSlide,
    endConfirmOpen, closeEndConfirm, confirmEnd, startedToast,
    openDeleteSlide,
    closeDeleteSlide, confirmDeleteSlide,

    openPresentation, copyJoinLink, goHome
  } = controller;

  if (!ready) return <LoadingScreen />;
  if (!session || !slide) return <div className={`${styles.root} empty-state`}><h1>{t("session.notFound")}</h1><Button onClick={goHome}>{t("common.home")}</Button></div>;

  if (prepare && !controller.mobileViewport) return <LecturePreparation controller={controller} />;

  const selectedPin = selected?.slideIndex === session.currentSlide && Number.isFinite(selected.x) && Number.isFinite(selected.y) ? selected : undefined;
  const openClusterIds = session.showQuestionPins ? expandedIds : undefined;

  return <>
    <div
      className={`${styles.root} session-admin-shell`}
      style={{ "--question-panel-width": `${questionPanelWidth}px` } as React.CSSProperties}
      inert={lectureSaving || endConfirmOpen}
      aria-busy={lectureSaving}
    >
      {controller.mobileViewport ? <MobileLecture key={session.id} controller={controller} onOpenRemote={() => setRemoteOpen(true)} /> : <main className="session-admin-main">
        <PlayerHeader controller={controller} onOpenRemote={() => setRemoteOpen(true)} />
        {presentationError
          ? <div className="login-error" role="alert">{presentationError}</div>
          : actionError && <div className="login-error" role="alert">{actionError} {t("common.tryAgain")}</div>}

        {tab === "live" ? (
          <div className="player-workspace" ref={playerWorkspaceRef}>
            <section className="player-stage">
              <div className="stage-canvas-wrap" onWheel={handleSlideWheel} onClick={(event) => { if (!(event.target as Element).closest("button, [role='dialog']")) selectQuestion(null); }}>
                <SlideCanvas
                  slide={slide}
                  questions={session.showQuestionPins ? slideQuestions : selectedPin ? [selectedPin] : []}
                  liveQuestionId={controller.liveQuestionId}
                  selectedId={selectedPin?.id}
                  onSelectPin={(id) => openClusterIds?.includes(id) ? highlightPin(id) : selectQuestion(selected?.id === id ? null : id)}
                  onSelectCluster={(ids) => { selectQuestion(null); openCluster(ids); }}
                  expandedIds={openClusterIds}
                  highlightedId={openClusterIds ? highlightedId : selectedPin?.id}
                  dimmed={Boolean(openClusterIds || selectedPin)}
                  showQuestionLabels={showQuestionLabels}
                  focusedBubbleMeta={(question) => <QuestionMeta question={question} />}
                >
                  {openClusterIds && clusterQuestions.length > 0 && <PinClusterPopover key={openClusterIds.join("|")} questions={clusterQuestions} folder={controller.folder ?? null} highlightedId={highlightedId} onHighlight={highlightPin} onClose={closeCluster} />}
                </SlideCanvas>
              </div>
              <div className="filmstrip-row">
                <button type="button" className="filmstrip-arrow" disabled={session.currentSlide === 0} onClick={() => changeSlide(session.currentSlide - 1)} aria-label={t("session.previousSlide")}><ChevronLeft aria-hidden="true" /></button>
                <div className="filmstrip" ref={filmstripRef}>{session.slides.map((item, index) => {
                  const questionCount = questionsBySlide.get(index)?.length ?? 0;
                  return <div key={item.id} className={`filmstrip-item ${index === session.currentSlide ? "active" : ""}`}>
                    <button type="button" className="filmstrip-thumb" aria-current={index === session.currentSlide ? "page" : undefined} aria-label={t("common.slideLabel", { number: index + 1 })} onClick={() => changeSlide(index)}><SlideCanvas slide={item} compact /><span aria-hidden="true">{index + 1}</span></button>
                    {questionCount > 0 && <Badge className={styles.questionCount} aria-hidden={true} count={questionCount} tone="blue" />}
                    <button type="button" className="filmstrip-more" popoverTarget="slide-page-menu" aria-label={t("session.slideMenu", { number: index + 1 })} onClick={(event) => {
                      const box = event.currentTarget.getBoundingClientRect();
                      const menu = document.getElementById("slide-page-menu"), zoom = uiZoom();
                      if (menu) Object.assign(menu.style, { left: `${box.left / zoom}px`, top: `${box.top / zoom - 6}px` });
                      setMenuSlideId(item.id);
                    }}><MoreHorizontal aria-hidden="true" /></button>
                  </div>;
                })}</div>
                <button type="button" className="filmstrip-arrow" disabled={session.currentSlide === session.slides.length - 1} onClick={() => changeSlide(session.currentSlide + 1)} aria-label={t("session.nextSlide")}><ChevronRight aria-hidden="true" /></button>
              </div>
              <div id="slide-page-menu" popover="auto" className="slide-page-menu" role="menu" aria-label={t("session.slideMenu", { number: (session.slides.findIndex((item) => item.id === menuSlideId) + 1) || 1 })}>
                <button type="button" role="menuitem" disabled={session.slides.length <= 1} title={t(session.slides.length <= 1 ? "session.deleteLastSlideHint" : "session.deleteSlideHint")} onClick={(event) => { event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover(); if (menuSlideId) openDeleteSlide(menuSlideId); }}><Trash2 aria-hidden="true" />{t("session.deletePage")}</button>
              </div>
              <Toast className={styles.toastRegion} message={startedToast ? t("session.lectureStartedToast") : null} />
            </section>
            <PlayerSidebar controller={controller} />
          </div>
        ) : (
          <div className="questions-page">
            <div className="questions-header"><div><h1>{t("session.questionList")}</h1><p>{t("session.questionsDescription")}</p></div><div className="kpi-inline"><span><b>{questionCounts.total}</b>{t("session.totalQuestions")}</span><span><b>{questionCounts.unanswered}</b>{t("status.unanswered")}</span><span><b>{questionCounts.resolved}</b>{t("status.resolved")}</span></div></div>
            <div className="filterbar"><Input leadingIcon={<Search aria-hidden="true" />} value={query} onChange={(event) => changeQuery(event.target.value)} aria-label={t("session.searchQuestions")} placeholder={t("session.searchQuestions")} /><div className="filter-tabs">{(["all", "unanswered", "answered", "resolved"] as const).map((item) => <button key={item} className={filter === item ? "active" : ""} onClick={() => changeFilter(item)}>{item === "all" ? t("common.all") : item === "unanswered" ? t("status.unanswered") : item === "answered" ? t("status.answered") : t("status.resolved")}</button>)}</div><Button variant="white" size="pc-s"><ListFilter />{t("common.filter")}</Button></div>
            <div className="question-table"><div className="table-head"><span>{t("common.slide")}</span><span>{t("common.question")}</span><span>{t("common.status")}</span><span>{t("common.createdAt")}</span><span /></div>{visibleQuestions.map((q) => <button className="table-row" key={q.id} onClick={() => selectQuestionFromList(q.id, q.slideIndex)}><span className="slide-cell"><b>{q.slideIndex + 1}</b><small>Slide {q.slideIndex + 1}</small></span><span className="question-text">{q.text}</span><span><StatusBadge status={q.status} /></span><span className="muted">{timeAgo(q.createdAt)}</span><span><ChevronRight /></span></button>)}</div>
          </div>
        )}
      </main>}

      {deleteTarget && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDeleteSlide(); }}>
        <section className="delete-slide-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-slide-title" aria-describedby="delete-slide-description">
          <IconButton round size="s" className="modal-close" disabled={deletingSlide} onClick={closeDeleteSlide} aria-label={t("common.cancel")}><X /></IconButton>
          <span className="delete-slide-icon"><Trash2 /></span>
          <h2 id="delete-slide-title">{t("session.deleteSlideTitle")}</h2>
          <p id="delete-slide-description">{t("session.deleteSlideDescription", { number: deleteTarget.pageIndex + 1 })}</p>
          <div className="delete-slide-preview"><SlideCanvas slide={deleteTarget} compact /><span>{deleteTarget.pageIndex + 1}</span></div>
          <div className="delete-slide-warning"><b>{t("session.deleteSlideWarning")}</b>{deleteTargetQuestionCount > 0 && <span>{t("session.deleteSlideQuestions", { count: deleteTargetQuestionCount })}</span>}</div>
          {deleteSlideError && <div className="login-error" role="alert">{deleteSlideError} {t("common.tryAgain")}</div>}
          <div className="delete-slide-actions">
            <Button variant="white" disabled={deletingSlide} onClick={closeDeleteSlide}>{t("common.cancel")}</Button>
            <Button variant="red" loading={deletingSlide} icon={<Trash2 />} onClick={confirmDeleteSlide}>{t(deletingSlide ? "session.deletingSlide" : "session.deleteSlideConfirm")}</Button>
          </div>
        </section>
      </div>}
      {shareOpen && <ShareDialog code={joinCode} joinUrl={joinUrl} copied={copied} onCopy={copyJoinLink} onClose={closeShare} onShowOnPresentation={controller.mobileViewport ? undefined : () => { closeShare(); openPresentation(); }} />}
      {/* key는 형제인 MobileLecture(key=session.id)와 겹치면 안 된다. 리모컨은 폴더에 하나라서(LRR-028) 같은 폴더의 다른 자료로 넘어가도 발급한 링크를 그대로 보여 준다. */}
      {remoteOpen && <RemoteDialog key={`remote:${session.folderId ?? session.id}`} sessionId={session.id} onClose={() => setRemoteOpen(false)} />}
    </div>
    {endConfirmOpen && <div className={styles.root}><div className="modal-backdrop">
      <section className="end-lecture-modal" role="alertdialog" aria-modal="true" aria-labelledby="end-confirm-title" aria-describedby="end-confirm-description" onKeyDown={(event) => { trapDialogFocus(event); if (event.key === "Escape" && !lectureSaving) closeEndConfirm(); }}>
        <h2 id="end-confirm-title">{t("report.endConfirm")}</h2>
        <p id="end-confirm-description">{t("report.endDescription")}</p>
        <dl className="end-lecture-summary">{liveElapsed && <div><dt>{t("report.endElapsed")}</dt><dd>{liveElapsed}</dd></div>}<div><dt>{t("report.endAudience")}</dt><dd>{t("report.endAudienceCount", { count: audienceCount })}</dd></div><div><dt>{t("common.question")}</dt><dd>{t("report.endQuestionCount", { count: session.questions.length })}</dd></div></dl>
        {actionError && <p className="end-lecture-error" role="alert">{actionError}</p>}
        <div className="end-lecture-actions"><Button variant="white" autoFocus disabled={lectureSaving} onClick={closeEndConfirm}>{t("report.endContinue")}</Button><Button variant="red" loading={lectureSaving} onClick={confirmEnd}>{t("report.endAndView")}</Button></div>
      </section>
    </div></div>}
  </>;
}

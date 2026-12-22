"use client";

import { Button } from "@/app/component/control/button";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { lectureRemoteAvailable } from "@/app/_controller/live/use-lecture-remote";
import { QRCodeSVG } from "qrcode.react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { SlideCanvas } from "@/app/component/slide/slide-canvas";
import type { useSessionAdminController } from "../controller";
import { FileSwitcher } from "./file-switcher";
import { LectureSettings } from "./lecture-preparation";
import { Grabber } from "@/app/component/dialog/grabber";
import { QuestionCard } from "@/app/component/question/question-card";
import { QuestionSummary } from "./pin-cluster-popover";
import { TextArea } from "@/app/component/control/text-area";
import { QuestionScope } from "@/app/component/navigation/tabs";
import { Tag } from "@/app/component/indicator/tag";
import { LiveBadge } from "@/app/component/indicator/live-badge";
import { DesignIcon } from "@/app/component/icon/design-icon";
import { MobileHeader } from "@/app/component/layout/mobile-header";
import { SlidePager } from "@/app/component/navigation/slide-pager";
import styles from "./mobile-lecture.module.css";

type Controller = ReturnType<typeof useSessionAdminController>;
type Sheet = "settings" | "questions" | "selected";

function Icon({ name, size = 24 }: { name: string; size?: number }) {
  return <Image src={`/assets/design/mobile-lecture/${name}.svg`} width={size} height={size} alt="" />;
}

function LectureSlide({ c, onPins, ids = [] }: { c: Controller; onPins?: (ids: string[]) => void; ids?: readonly string[] }) {
  const { session, slide, presentationOptions } = c;
  if (!session || !slide) return null;
  return <div className={styles.canvas}>
    <SlideCanvas slide={slide} questions={session.showQuestionPins ? c.slideQuestions : []}
      selectedId={ids.length === 1 ? ids[0] : c.selected?.id} liveQuestionId={c.liveQuestionId}
      showQuestionLabels={session.showQuestionLabels}
      onSelectPin={onPins && (id => onPins([id]))} onSelectCluster={onPins}
      expandedIds={ids.length > 1 ? ids : undefined} highlightedId={ids.includes(c.selected?.id ?? "") ? c.selected?.id : undefined} dimmed={ids.length > 0} />
    {session.showPresentationQr && c.joinUrl && <div className={styles.qr} data-position={presentationOptions.qrPosition} style={{ "--qr-width": `${presentationOptions.qrSize / 19.2}%` } as CSSProperties}>
      <QRCodeSVG value={c.joinUrl} size={presentationOptions.qrSize} style={{ width:"100%", height:"100%" }} />
    </div>}
  </div>;
}

export function MobileLecture({ controller: c, onOpenRemote }: { controller: Controller; onOpenRemote: () => void }) {
  const { t, locale } = useLanguage();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const startY = useRef<number | null>(null);
  const dragged = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const shareMenu = useRef<HTMLDivElement>(null);
  const { session, slide, prepare } = c;
  if (!session || !slide) return null;
  const copy = (ko: string, en: string) => locale === "ko" ? ko : en;
  const live = session.status === "live";
  const livePlayer = live && !prepare;
  const current = session.currentSlide;
  const openSheet = (next: Sheet, ids: string[] = []) => {
    setExpanded(next === "settings"); setSelectedIds(ids); setSheet(next);
  };
  const shownQuestions = sheet === "selected" ? session.questions.filter(q => selectedIds.includes(q.id)) : c.panelQuestions;
  const closeSheet = () => { setSheet(null); setSelectedIds([]); c.selectQuestion(null); };
  const beginDrag = (event: PointerEvent<HTMLElement>) => {
    startY.current = event.clientY;
    dragged.current = false;
    (event.target as Element).setPointerCapture(event.pointerId);
  };

  const finishDrag = (event: PointerEvent<HTMLElement>) => {
    if (startY.current === null) return;
    const distance = event.clientY - startY.current;
    startY.current = null;
    dragged.current = Math.abs(distance) > 28;
    if (!dragged.current) return;
    if (distance < 0) setExpanded(true);
    else if (expanded && sheet !== "settings") setExpanded(false);
    else dialog.current?.close();
  };

  const selectFromSheet = (id: string, slideIndex: number) => {
    c.selectQuestionFromList(id, slideIndex);
    if (sheet !== "selected") openSheet("selected", [id]);
  };

  const noteStatus = c.noteSavingSlideId === slide.id ? t("session.speakerNotesSaving") : c.noteDirty ? t("session.speakerNotesPending") : c.noteSavedSlideId === slide.id ? t("session.speakerNotesSaved") : "";
  return <main className={styles.root}>
    <MobileHeader className={livePlayer ? styles.liveHeader : styles.header} data-live={live || undefined}>
      <Link className={livePlayer ? styles.icon : styles.back} href={c.folderHref} aria-label={t("session.backToFolder")} title={t("session.backToFolder")}>
        {livePlayer ? <Image src="/assets/design/prepare/back.svg" alt="" width={24} height={24} /> : <Icon name="back" />}
      </Link>
      {live ? <LiveBadge elapsed={c.liveElapsed} audienceCount={c.audienceCount} /> : <Tag size="small" tone="neutral" dot>{copy("준비 중", "Preparing")}</Tag>}
      <FileSwitcher session={session} prepare={prepare} mobile={livePlayer ? "live" : "compact"} />
      <div className={styles.tools}>
        {!prepare && <button className={styles.icon} aria-label={t("session.questionList")} title={t("session.questionList")} onClick={() => openSheet("questions")}>{livePlayer ? <Icon name="questions" /> : <DesignIcon name="pin" />}</button>}
        {lectureRemoteAvailable && <button className={styles.icon} aria-haspopup="dialog" aria-label={t("session.remote")} title={t("session.remote")} onClick={onOpenRemote}><Icon name={livePlayer ? "phone" : "tablet"} /></button>}
        <button className={styles.icon} aria-label={copy("강의 설정", "Lecture settings")} title={copy("강의 설정", "Lecture settings")} onClick={() => openSheet("settings")}><Icon name="settings" /></button>
      </div>
    </MobileHeader>
    {c.actionError && <p role="alert">{c.actionError}</p>}
    <div className={styles.body}>
      <LectureSlide c={c} ids={selectedIds} onPins={ids => { c.selectQuestion(ids.length === 1 ? ids[0] : null); openSheet("selected", ids); }} />
      <SlidePager className={styles.pager} current={current} total={session.slides.length} label={t("session.slideNavigation")} onChange={c.changeSlide} />
      <div className={styles.notes}><label htmlFor="mobile-note"><Icon name="note" size={20} />{t("session.speakerNotesTab")}</label>
        <TextArea controlSize="bare" id="mobile-note" maxLength={10000} placeholder={t("session.speakerNotesHint")} value={c.noteDraft} onChange={event => c.changeNoteDraft(event.target.value)} onBlur={c.saveNoteOnBlur} /><small role="status">{noteStatus}</small></div>
      {prepare && <nav className={styles.strip} aria-label={t("session.slideNavigation")}>{session.slides.map((item,i) =>
        <button className={styles.thumb} key={item.id} aria-current={current === i ? "page" : undefined} aria-label={t("common.slideLabel",{number:i+1})} onClick={() => c.changeSlide(i)}><small>{i+1}</small><span><SlideCanvas slide={item} compact /></span></button>)}</nav>}
    </div>
    {prepare && <p className={styles.hint}>{copy("세션을 시작하면 청중 QR이 열리고 LIVE로 바뀌어요.", "Start the session to go live and open the audience QR code.")}</p>}
    <footer className={styles.footer}>
      {prepare ? <Button size="mobile" className={styles.primary} disabled={c.lectureSaving} onClick={c.startPreparedLecture}>{t("folders.startLive")}</Button> :
        <><div className={styles.footActions}><button className={styles.icon} aria-label={copy("강의 링크 공유", "Share lecture link")} popoverTarget="mobile-lecture-share" onClick={e => {
          const box=e.currentTarget.getBoundingClientRect(); if (shareMenu.current) Object.assign(shareMenu.current.style,{left:`${box.left}px`,bottom:`${innerHeight-box.top+4}px`,top:"auto"});
        }}><Icon name="share" size={20} /></button>{!live && <span className={styles.audience}>{t("session.audienceCount", { count: c.audienceCount })}</span>}</div>
        <Button size="mobile" variant={live ? "red" : "blue"} className={live ? undefined : styles.primary} disabled={c.lectureSaving} onClick={c.toggleStatus}>{t(live ? "session.endLecture" : "folders.startLive")}</Button>
        <div ref={shareMenu} id="mobile-lecture-share" className={styles.shareMenu} popover="auto"><button onClick={() => {shareMenu.current?.hidePopover(); c.openShare();}}>{copy("강의 링크 공유","Share lecture link")}</button><button onClick={() => {shareMenu.current?.hidePopover(); void c.copyJoinLink();}}>{copy("강의 링크 복사","Copy lecture link")}</button></div></>}
    </footer>
    {c.copied && <small role="status">{copy("링크를 복사했어요.","Link copied.")}</small>}
    {sheet && <dialog ref={node => {dialog.current=node; if (node && !node.open) node.showModal();}}
      className={`${styles.sheet} ${sheet !== "settings" ? styles.questions : ""}`} style={{height:expanded ? "80%" : "55%"}}
      aria-labelledby="lecture-sheet-title" onClose={closeSheet} onClick={e => {
        const box=e.currentTarget.getBoundingClientRect(); if(e.target===e.currentTarget && e.clientY<box.top)e.currentTarget.close();
      }}>
      <header className={styles.sheetHead} onPointerDown={beginDrag} onPointerUp={finishDrag} onPointerCancel={() => { startY.current = null; }}>
        <button className={styles.handle} aria-label={copy("시트 크기 변경","Resize sheet")} onClick={() => { if (!dragged.current) setExpanded(!expanded); dragged.current = false; }} aria-expanded={expanded}><Grabber /></button>
        <h2 id="lecture-sheet-title">{sheet==="settings" ? copy("강의 설정","Lecture settings") : sheet==="selected" ? copy("선택한 질문","Selected questions") : copy("질문 리스트","Question list")}</h2>
        <button className={styles.close} aria-label={t("common.close")} onClick={() => dialog.current?.close()}>×</button>
      </header>
      <div className={styles.sheetBody}>{sheet === "settings" ? <LectureSettings controller={c} /> : <>
        {sheet==="questions" && <div className={styles.controls}>
          <QuestionScope label={t("session.questionScope")} value={c.questionScope} onChange={c.setQuestionScope}
            slideCount={c.slideQuestions.length} total={session.questions.length} />
          <select aria-label={t("student.sortQuestions")} className={styles.sort} value={c.questionSort} onChange={e=>c.setQuestionSort(e.target.value==="empathy"?"empathy":"latest")}><option value="empathy">{t("student.sortByEmpathy")}</option><option value="latest">{t("student.sortByNewest")}</option></select></div>}
        <div className={styles.cards}>{sheet==="selected" && shownQuestions.length>0 && <QuestionSummary questions={shownQuestions} folder={c.folder??null} />}
          {shownQuestions.map(q=><QuestionCard key={q.id} question={q} selected={c.selected?.id === q.id} onClick={() => selectFromSheet(q.id, q.slideIndex)} />)}
          {!shownQuestions.length && <p>{t("session.noQuestions")}</p>}</div>
      </>}</div>
    </dialog>}
  </main>;
}

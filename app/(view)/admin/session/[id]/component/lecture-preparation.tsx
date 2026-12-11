"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef, useState } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import type { Question } from "@/app/_model/core/types";
import { SlideCanvas } from "@/app/component/slide/slide-canvas";
import type { useSessionAdminController } from "../controller";
import { QR_POSITION_LABELS, QR_POSITIONS, QR_SIZES, type QrPosition } from "@/app/_model/presentation/presentation-options";
import { FileSwitcher } from "./file-switcher";
import { PinClusterPopover } from "./pin-cluster-popover";
import { usePinCluster } from "./pin-cluster-controller";
import { LectureType } from "./lecture-type";
import styles from "./lecture-preparation.module.css";

// 질문 PIN 공개를 켰을 때 "이런 식으로 PIN이 찍힌다"를 보여 주는 예시. 저장되지 않는다. 가까운 PIN은 묶음으로 보인다.
const SAMPLE_PINS: { x: number; y: number; reactions: number; ko: string; en: string }[] = [
  { x: .22, y: .28, reactions: 2, ko: "이 용어의 정확한 정의가 궁금해요.", en: "What exactly does this term mean?" },
  { x: .6, y: .45, reactions: 7, ko: "이 그래프의 세로축 단위가 뭔가요?", en: "What unit is the vertical axis in this graph?" },
  { x: .615, y: .47, reactions: 4, ko: "값이 갑자기 꺾이는 이유가 있나요?", en: "Why does the value drop suddenly here?" },
  { x: .603, y: .485, reactions: 1, ko: "이 그래프 데이터 출처를 알고 싶어요.", en: "Where does the data in this graph come from?" },
  { x: .32, y: .7, reactions: 5, ko: "이 공식이 시험에도 나오나요?", en: "Will this formula be on the exam?" },
  { x: .335, y: .72, reactions: 0, ko: "공식 유도 과정을 한 번 더 설명해 주세요.", en: "Could you explain how the formula is derived again?" },
  { x: .82, y: .22, reactions: 3, ko: "예시를 하나 더 들어 주실 수 있나요?", en: "Could you give one more example?" },
];
const SAMPLE_SUMMARY = {
  ko: "예시 요약: 같은 부분에 대해 단위·출처·변화 이유를 묻는 질문이 모였어요. 실제 강의에서는 AI가 묶인 질문을 요약해 보여 줘요.",
  en: "Example summary: These questions ask about units, sources, and changes in the same spot. During a live lecture, AI summarizes the grouped questions.",
};

function Icon({ name, size = 16 }: { name: string; size?: number }) {
  return <Image src={`/assets/design/prepare/${name}.svg`} width={size} height={size} alt="" />;
}

function Toggle({ checked, label, disabled, onClick }: { checked: boolean; label: string; disabled?: boolean; onClick?: () => void }) {
  return <button type="button" className={styles.toggle} role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={onClick} />;
}

export function LecturePreparation({ controller: c }: { controller: ReturnType<typeof useSessionAdminController> }) {
  const { locale, t } = useLanguage();
  const [previewOpen, setPreviewOpen] = useState(false);
  const dialogTrigger = useRef<HTMLButtonElement | null>(null);
  const copy = (ko: string, en: string) => locale === "ko" ? ko : en;
  const { session, slide, presentationOptions: options } = c;
  const pins: Question[] = session?.showQuestionPins ? SAMPLE_PINS.map(({ x, y, reactions, ko, en }, index) => ({
    id: `sample-pin-${index}`, sessionId: session.id, slideIndex: session.currentSlide, x, y, category: "", marker: "pin",
    text: copy(ko, en), status: "unanswered", isMine: false, reactionCount: reactions, reactedByMe: false, createdAt: "",
  })) : [];
  const previewPins = options.questionMode === "bubbles" ? pins.slice(0, 1) : pins;
  const { expandedIds, highlightedId, highlightPin, clusterQuestions, openCluster, closeCluster } = usePinCluster(slide?.id, previewPins);
  if (!session || !slide) return null;
  const openPreview = (trigger: HTMLButtonElement) => { trigger.focus(); dialogTrigger.current = trigger; setPreviewOpen(true); };
  const qr = session.showPresentationQr && <span className={styles.qr} data-position={options.qrPosition} style={{ width: `min(${options.qrSize}px, 20%)` }} aria-label={t("session.qrPosition")}><Icon name="qr" size={50} /></span>;
  const noteStatus = c.noteSavingSlideId === slide.id ? t("session.speakerNotesSaving") : c.noteDirty ? t("session.speakerNotesPending") : c.noteSavedSlideId === slide.id ? t("session.speakerNotesSaved") : t("session.speakerNotesAutosaveHint");
  return <div className={styles.root} aria-busy={c.lectureSaving}>
    <header className={styles.header}>
      <div className={styles.headerStart}>
        <Link href={c.folderHref} className={styles.back} aria-label={t("session.backToFolder")}><Icon name="back" size={24} /></Link>
        <div className={styles.switcher}><FileSwitcher session={session} /></div>
      </div>
      <div className={styles.headerEnd}>
        <span className={styles.saveStatus} role="status"><Icon name="cloud" />{noteStatus}</span>
        <button type="button" className={styles.previewButton} onClick={event => openPreview(event.currentTarget)}>{copy("청중 화면 미리보기", "Audience preview")}</button>
        <button type="button" className={styles.startButton} disabled={c.lectureSaving} onClick={c.startPreparedLecture}><Icon name="play" size={20} />{c.lectureSaving ? t("folders.startingLive") : t("folders.startLive")}</button>
      </div>
    </header>
    {c.actionError && <p className={styles.error} role="alert">{c.actionError} {t("common.tryAgain")} <button type="button" onClick={c.saveNoteOnBlur}>{copy("노트 저장 재시도", "Retry saving notes")}</button></p>}
    <div className={styles.workspace} inert={c.lectureSaving}>
      <aside className={styles.slides} aria-label={t("session.slideNavigation")}>
        <nav>{session.slides.map((item, index) => <button type="button" className={styles.slideButton} key={item.id} aria-label={t("common.slideLabel", { number: index + 1 })} aria-current={index === session.currentSlide ? "page" : undefined} onClick={() => c.changeSlide(index)}><small>{index + 1}</small><span className={styles.thumbnail}><SlideCanvas slide={item} compact />{(item.id === slide.id ? c.noteDraft.trim() : item.speakerNote?.trim()) && <span className={styles.noteMark}><Icon name="note-small" size={11} /></span>}</span></button>)}</nav>
      </aside>
      <main className={styles.stage}>
        <div className={styles.canvas} onWheel={c.handleSlideWheel}><SlideCanvas slide={slide} questions={previewPins} showQuestionLabels={session.showQuestionLabels} onSelectCluster={openCluster} expandedIds={expandedIds} highlightedId={highlightedId} dimmed={Boolean(expandedIds)}>
          {clusterQuestions.length > 0 && <PinClusterPopover key={expandedIds!.join("|")} questions={clusterQuestions} folder={null} summary={copy(SAMPLE_SUMMARY.ko, SAMPLE_SUMMARY.en)} highlightedId={highlightedId} onHighlight={highlightPin} onClose={closeCluster} />}
        </SlideCanvas>{qr}</div>
        <section className={styles.notes} aria-labelledby="prepare-notes-title">
          <div className={styles.notesHeading}><Icon name="note" size={24} /><b id="prepare-notes-title">{copy("발표자 노트", "Speaker notes")}</b><small>{t("session.speakerNotesPrivate")}</small><span>{c.noteDraft.length.toLocaleString()} / 10,000</span></div>
          <textarea aria-labelledby="prepare-notes-title" value={c.noteDraft} maxLength={10000} placeholder={t("session.speakerNotesHint")} onChange={event => c.changeNoteDraft(event.target.value)} onBlur={c.saveNoteOnBlur} />
        </section>
      </main>
      <LectureSettings controller={c} />
    </div>
    {previewOpen && <dialog aria-labelledby="prepare-dialog-title" className={styles.dialog} ref={node => { if (node && !node.open) node.showModal(); }} onClose={() => { setPreviewOpen(false); requestAnimationFrame(() => dialogTrigger.current?.focus()); }} onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}><header><h2 id="prepare-dialog-title">{copy("슬라이드쇼 미리보기", "Slideshow preview")}</h2><button type="button" autoFocus onClick={event => event.currentTarget.closest("dialog")?.close()}>{t("common.close")}</button></header>
      <div className={`${styles.canvas} class-presentation-canvas`}><SlideCanvas slide={slide} questions={previewPins} showQuestionLabels={session.showQuestionLabels} onSelectCluster={() => undefined} />{qr}</div><p>{copy("현재 슬라이드의 슬라이드쇼 표시 미리보기입니다. PIN은 예시입니다.", "Preview of the current slide in the slideshow. PINs are examples.")}</p></dialog>}
  </div>;
}

export function LectureSettings({ controller: c }: { controller: ReturnType<typeof useSessionAdminController> }) {
  const { locale, t } = useLanguage();
  const copy = (ko: string, en: string) => locale === "ko" ? ko : en;
  const { session, presentationOptions: options } = c;
  if (!session) return null;
  const positionLabel = (position: QrPosition) => t(QR_POSITION_LABELS[position]);
  const withQuestions = options.questionMode === "questions" || options.questionMode === "bubbles";
  return <aside className={styles.settings} aria-label={copy("강의 설정", "Lecture settings")}>
        <section>
          <div className={styles.sectionHeading}><h2>{t("session.questionDisplay")}<span className={styles.required} aria-hidden="true">*</span></h2><p>{copy("청중이 보는 질문 유형을 설정할 수 있어요. 강의 중 언제든 변경할 수 있어요.", "Choose what the audience sees for questions. You can change this anytime during the lecture.")}</p></div>
          <div className={styles.segmented} role="group" aria-label={t("session.questionDisplay")}>
            {(["off", "pins", "questions"] as const).map(mode => { const pressed = mode === "questions" ? withQuestions : options.questionMode === mode; return <button key={mode} type="button" aria-pressed={pressed} disabled={c.lectureSaving} onClick={() => !pressed && c.changeQuestionDisplayMode(mode)}>{mode === "off" ? t("session.displayOff") : mode === "pins" ? t("session.pinsOnly") : copy("핀+질문", "Pins + questions")}</button>; })}
          </div>
          <div className={styles.sectionHeading}>
            <div className={styles.toggleLine}><span>{copy("버블 애니메이션 효과", "Bubble animation")}</span><Toggle checked={options.questionMode === "bubbles"} disabled={c.lectureSaving || !withQuestions} label={copy("버블 애니메이션 효과", "Bubble animation")} onClick={() => c.changeQuestionDisplayMode(options.questionMode === "bubbles" ? "questions" : "bubbles")} /></div>
            <p>{copy("버블 애니메이션 효과는 이러한 효과에요. 핀+질문 모드일 때 적용할 수 있어요.", "The bubble animation applies only in Pins + questions mode.")}</p>
          </div>
        </section>
        <section>
          <div className={styles.sectionHeading}>
            <div className={styles.toggleLine}><h2>{t("session.qrLayout")}<span className={styles.required} aria-hidden="true">*</span></h2><span>{copy("QR 표출", "Show QR")}<Toggle checked={session.showPresentationQr} disabled={c.lectureSaving} label={copy("QR 표출", "Show QR")} onClick={() => c.changePresentationQrPlacement(session.showPresentationQr ? "hidden" : options.qrPosition)} /></span></div>
            <p>{copy("청중 화면 모서리에 참여 QR을 띄워요. 위치와 크기는 강의 중에도 바꿀 수 있어요.", "Show the join QR in a corner of the audience screen. You can change its position and size during the lecture.")}</p>
          </div>
          <div className={styles.cornerPicker} role="group" aria-label={t("session.qrPosition")}>{QR_POSITIONS.map(position => { const pressed = options.qrPosition === position && session.showPresentationQr; return <button key={position} type="button" aria-label={positionLabel(position)} aria-pressed={pressed} disabled={c.lectureSaving} onClick={() => c.changePresentationQrPlacement(position)}>{pressed && <Icon name="qr" size={38} />}</button>; })}</div>
          <div className={`${styles.segmented} ${styles.sizes}`} role="group" aria-label={t("session.qrSize")}>{QR_SIZES.map(({ size, label }) => <button key={size} type="button" aria-pressed={options.qrSize === size} disabled={c.lectureSaving} onClick={() => c.changePresentationOptions({ qrSize: size })}><span>{label}</span><span>{size}px</span></button>)}</div>
        </section>
        <section>
          <h2>{copy("청중 반응", "Audience reactions")}<span className={styles.required} aria-hidden="true">*</span></h2>
          <div className={styles.settingRow}><span><b>{copy("공감 허용", "Allow empathy")}</b><small>{copy("질문에 좋아요를 눌러 반응할 수 있어요.", "Audience members can like questions.")}</small></span><Toggle checked={session.allowQuestionReactions} disabled={c.lectureSaving} label={copy("공감 허용", "Allow empathy")} onClick={() => c.toggleReactionAllowed("allowQuestionReactions")} /></div>
          <div className={styles.settingRow}><span><b>{copy("이모지 반응", "Emoji reactions")}</b><small>{copy("강의 도중 이모지 버튼을 누를 수 있도록 해 청중의 빠른 반응을 파악할 수 있어요.", "Audience members can tap emoji buttons so you can read quick reactions.")}</small></span><Toggle checked={session.allowEmojiReactions} disabled={c.lectureSaving} label={copy("이모지 반응", "Emoji reactions")} onClick={() => c.toggleReactionAllowed("allowEmojiReactions")} /></div>
          <div className={styles.settingRow}><span><b>{copy("질문 핀 공개", "Show question PINs")}</b><small>{copy("청중끼리 서로의 질문 위치를 볼 수 있어요", "Audience members can see where others pinned questions.")}</small></span><Toggle checked={session.showQuestionPins} label={t("session.pinLive")} onClick={c.toggleQuestionPins} /></div>
        </section>
        {!c.prepare && <section><div className={styles.settingRow}><b>{t("session.presentationAutoplay")}</b><Toggle checked={session.presentationAutoplay} disabled={c.lectureSaving} label={t("session.presentationAutoplay")} onClick={c.togglePresentationAutoplay} /></div></section>}
        <LectureType key={c.folder?.id ?? "unfiled"} folder={c.folder} />
      </aside>;
}

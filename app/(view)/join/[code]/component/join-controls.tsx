"use client";

import Image from "next/image";
import { ChevronRight } from "@/app/component/icon/icons";
import { SlidePager } from "@/app/component/navigation/slide-pager";
import type { LectureReactionEmoji } from "@/app/_model/lecture/lecture-reactions";
import type { useJoinSessionController } from "../controller";
import styles from "./join-controls.module.css";

type Controller = Extract<ReturnType<typeof useJoinSessionController>, { state: "live" }>;

// 반응 이모지 → Figma 선 아이콘 (이모지 목록은 lecture-reactions.ts가 정한다)
const REACTION_ICONS: Record<LectureReactionEmoji, string> = {
  "👍": "thumb",
  "❓": "question",
  "💡": "bulb",
  "🙁": "face"
};

const icon = (name: string, size: number) => <Image src={`/assets/design/join/${name}.svg`} width={size} height={size} alt="" aria-hidden="true" />;

export function JoinControls({ controller }: { controller: Controller }) {
  const { t, session, current, slideIndex, activeTool, emojiError, liveReactions, selectTool, changeSlide, syncToLiveSlide, sendEmojiReaction } = controller;
  const total = session.slides.length;
  const followingPresenter = slideIndex === null || slideIndex === session.currentSlide;

  return (
    <div className={styles.controls}>
      <SlidePager current={current} total={total} label={t("student.chooseQuestionSlide")} onChange={changeSlide} />
      {followingPresenter
        ? <span className={styles.status} role="status">{t("student.following")}</span>
        : <button type="button" className={styles.follow} onClick={syncToLiveSlide}><span>{t("student.followPresenter", { number: session.currentSlide + 1 })}<ChevronRight aria-hidden="true" /></span></button>}
      {session.allowEmojiReactions && <div className={styles.reactions}>
        {activeTool === "emoji" && <div className={styles.picker} role="group" aria-label={t("student.chooseEmoji")}>
          {(Object.keys(REACTION_ICONS) as LectureReactionEmoji[]).map((emoji) => <button type="button" key={emoji} onClick={() => void sendEmojiReaction(emoji)} aria-label={t("student.sendReaction", { emoji })}>{icon(REACTION_ICONS[emoji], 20)}</button>)}
        </div>}
        <button type="button" className={`${styles.toggle} ${activeTool === "emoji" ? styles.active : ""}`} aria-expanded={activeTool === "emoji"} onClick={() => selectTool(activeTool === "emoji" ? "pin" : "emoji")} aria-label={t("student.emojiTool")} title={t("student.emoji")}>{icon("thumb", 22)}</button>
      </div>}
      {emojiError && <span className="participant-reaction-error" role="alert">{emojiError}</span>}
      <div className="participant-page-reactions" aria-hidden="true">
        {liveReactions.map((reaction) => <span key={reaction.id} className="lecture-live-reaction" style={{ left: `${reaction.left}%`, animationDelay: `${reaction.delay}ms` }}>{reaction.emoji}</span>)}
      </div>
    </div>
  );
}

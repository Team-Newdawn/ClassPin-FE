"use client";

import { useLanguage } from "@/app/_controller/provider/language-context";
import type { Question } from "@/app/_model/core/types";
import { authorToneIndex } from "@/app/_model/lecture/question-author";
import styles from "./question-card.module.css";

const TONES = [styles.tone0, styles.tone1, styles.tone2, styles.tone3, styles.tone4, styles.tone5];
const toneOf = (name: string) => TONES[authorToneIndex(name, TONES.length)];

/** 카드 위쪽 두 줄(슬라이드·시간·공감, 작성자). 플레이어에서 고른 PIN의 말풍선도 같은 줄을 쓴다. */
export function QuestionMeta({ question }: { question: Question }) {
  const { t, timeAgo } = useLanguage();
  const author = question.authorName?.trim();
  return <>
    <span className={styles.meta}>
      <span>{t("common.slideLabel", { number: question.slideIndex + 1 })}</span>
      <span className={styles.stats}>
        <time dateTime={question.createdAt}>{timeAgo(question.createdAt)}</time>
        <span className={styles.empathy} aria-label={t("question.empathyCount", { count: question.reactionCount })}><span className={styles.thumb} aria-hidden="true" />{question.reactionCount}</span>
      </span>
    </span>
    {author && <span className={styles.author}><span className={`${styles.avatar} ${toneOf(author)}`} aria-hidden="true">{[...author][0].toUpperCase()}</span><span className={styles.name}>{author}</span></span>}
  </>;
}

export function QuestionCard({ question, onClick, selected = false }: {
  question: Question;
  onClick?: () => void;
  selected?: boolean;
}) {
  const content = <>
    <QuestionMeta question={question} />
    <span className={styles.text} title={question.text}>{question.text}</span>
  </>;
  if (!onClick) return <article className={styles.card}>{content}</article>;
  return <button type="button" className={`${styles.card} ${selected ? styles.selected : ""}`} aria-pressed={selected} onClick={onClick}>{content}</button>;
}

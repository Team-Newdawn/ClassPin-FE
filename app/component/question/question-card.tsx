"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import type { Question } from "@/app/_model/core/types";
import { authorToneIndex } from "@/app/_model/lecture/question-author";
import { Tag } from "@/app/component/indicator/tag";
import styles from "./question-card.module.css";

type Audience = {
  pending: boolean;
  onReact?: () => void;
  menu?: ReactNode;
};

const TONES = [styles.tone0, styles.tone1, styles.tone2, styles.tone3, styles.tone4, styles.tone5];

function QuestionReaction({ question, audience }: { question: Question; audience?: Audience }) {
  const { t } = useLanguage();
  const { reactionCount: count, reactedByMe, isMine } = question;
  if (!audience) return (
    <span className={styles.reaction} role="img" aria-label={t("question.empathyCount", { count })}>
      <Image src="/assets/design/player/question-empathy.svg" alt="" width={14} height={14} />{count}
    </span>
  );
  if (!audience.onReact) return null;
  return (
    <button type="button" className={styles.reaction} onClick={audience.onReact}
      aria-pressed={reactedByMe} aria-busy={audience.pending} disabled={isMine || audience.pending}
      aria-label={isMine ? t("student.empathyOwn") : t(reactedByMe ? "student.empathyRemove" : "student.empathyAdd", { count })}>
      <Image src={reactedByMe ? "/assets/design/question/empathy-filled.svg" : "/assets/design/question/empathy.svg"} alt="" width={16} height={16} />
      {count}
    </button>
  );
}

export function QuestionMeta({ question, audience }: { question: Question; audience?: Audience }) {
  const { t, timeAgo } = useLanguage();
  const author = question.authorName?.trim();
  const mine = audience && question.isMine;
  return <>
    <span className={`${styles.meta} ${audience ? styles.audience : ""}`}>
      <span>{t("common.slideLabel", { number: question.slideIndex + 1 })}</span>
      <span className={styles.stats}>
        <time dateTime={question.createdAt}>{timeAgo(question.createdAt)}</time>
        <QuestionReaction question={question} audience={audience} />
        {audience?.menu}
      </span>
    </span>
    {(author || mine) && <span className={styles.author}>
      {author && <>
        <span className={`${styles.avatar} ${TONES[authorToneIndex(author, TONES.length)]}`} aria-hidden="true">{[...author][0].toUpperCase()}</span>
        <span className={styles.name}>{author}</span>
      </>}
      {mine && <Tag size="small" tone="blue" className={styles.mine}>{t("student.myQuestion")}</Tag>}
    </span>}
  </>;
}

export function QuestionCard({ question, onClick, selected = false, audience, clamp = false }: {
  question: Question;
  onClick: () => void;
  selected?: boolean;
  audience?: Audience;
  clamp?: boolean;
}) {
  const className = `${styles.card} ${selected ? styles.selected : ""}`;
  const meta = <QuestionMeta question={question} audience={audience} />;
  const text = <span className={`${styles.text} ${clamp ? styles.clamped : ""}`} title={question.text}>{question.text}</span>;
  if (!audience) return <button type="button" className={className} aria-pressed={selected} onClick={onClick}>{meta}{text}</button>;
  return (
    <article className={className}>
      {meta}
      <button type="button" className={styles.select} onClick={onClick} aria-pressed={selected}>{text}</button>
    </article>
  );
}

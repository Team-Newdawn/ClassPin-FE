"use client";

import { Check, Clock3 } from "@/app/component/icon/icons";
import { useLanguage } from "@/app/_controller/provider/language-context";
import type { QuestionStatus } from "@/app/_model/core/types";
import { Tag } from "@/app/component/indicator/tag";
import styles from "./status-badge.module.css";

export function StatusBadge({ status }: { status: QuestionStatus }) {
  const { statusLabel } = useLanguage();
  const label = statusLabel(status);
  const tone = status === "unanswered" ? "warning" : status === "answered" ? "blue" : "success";
  return <Tag className={styles.status} size="small" tone={tone}
    icon={status === "unanswered" ? <Clock3 aria-hidden="true" /> : <Check aria-hidden="true" />}>{label}</Tag>;
}

import type { ComponentPropsWithRef } from "react";
import styles from "./short-question-row.module.css";

export function ShortQuestionRow({ className = "", compact, ...props }: ComponentPropsWithRef<"button"> & { compact?: boolean }) {
  return <button type="button" className={`${styles.row} ${className}`} data-compact={compact || undefined} {...props} />;
}

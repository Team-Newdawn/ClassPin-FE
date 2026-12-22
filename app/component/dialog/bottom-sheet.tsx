"use client";

import type { ReactNode, Ref } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { Grabber } from "./grabber";
import styles from "./bottom-sheet.module.css";

export function BottomSheet({ ref, label, children, className = "", full = false, onClose }: {
  ref: Ref<HTMLDialogElement>;
  label: string;
  children: ReactNode;
  className?: string;
  full?: boolean;
  onClose?: () => void;
}) {
  const { t } = useLanguage();
  return (
    <dialog ref={ref} className={`${styles.sheet} ${full ? styles.full : ""}`} aria-label={label} onClose={onClose}
      onKeyDown={(event) => {
        // Keep Escape inside a sheet opened from another dialog.
        if (event.key === "Escape") event.stopPropagation();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && event.clientY < event.currentTarget.getBoundingClientRect().top) {
          event.currentTarget.close();
        }
      }}>
      <button type="button" className={styles.close} aria-label={t("common.close")}
        onClick={(event) => event.currentTarget.closest("dialog")?.close()}>
        <Grabber />
      </button>
      <div className={`${styles.body} ${className}`}>{children}</div>
    </dialog>
  );
}

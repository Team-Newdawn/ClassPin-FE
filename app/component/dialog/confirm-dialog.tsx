"use client";

import { Button } from "@/app/component/control/button";
import { useId, type ReactNode } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { Modal } from "./modal";
import { useModalDialog } from "./use-modal-dialog";
import styles from "./confirm-dialog.module.css";

/**
 * Modal that confirms an action (folder or report delete, chat reset, lecture start). Esc and the backdrop close it
 * unless the action is saving. Focus starts on cancel, so Enter never confirms by accident, and returns to the
 * opener on close. `tone` colors the confirm button (danger red by default, primary brand blue). `title` may contain
 * "\n" for a line break. `compact` is the 320px notice (Figma 329:63029); `cancelLabel` renames the cancel button and
 * `null` removes it, which leaves a one-button alert. `children` sits between the description and the error, e.g. delete options.
 */
export function ConfirmDialog({ title, description, confirm, saving, error, tone = "danger", compact, className = "", cancelLabel, onClose, onConfirm, children }: {
  title: ReactNode;
  description?: ReactNode;
  confirm: { label: string; saving: string };
  saving: boolean;
  error?: string | null;
  tone?: "danger" | "primary"; compact?: boolean; className?: string; cancelLabel?: string | null;
  onClose: () => void;
  onConfirm: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const id = useId();
  const dialog = useModalDialog(saving, onClose, "footer button");

  return <Modal {...dialog} compact={compact} className={`${styles.root} ${compact ? styles.compact : ""} ${className}`} aria-labelledby={`${id}-title`} aria-describedby={description ? `${id}-description` : undefined}>
    <div><h2 id={`${id}-title`}>{title}</h2>
      {description && <p id={`${id}-description`}>{description}</p>}</div>
    {children}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    <footer>{cancelLabel !== null && <Button variant="gray" disabled={saving} onClick={onClose}>{cancelLabel ?? t("common.cancel")}</Button>}
      <Button variant={tone === "primary" ? "blue" : "red"} disabled={saving} onClick={onConfirm}>{saving ? confirm.saving : confirm.label}</Button></footer>
  </Modal>;
}

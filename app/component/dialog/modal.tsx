import type { ComponentPropsWithRef } from "react";
import styles from "./modal.module.css";

type ModalProps = ComponentPropsWithRef<"dialog"> & { compact?: boolean };

export function Modal({ compact, className = "", ...props }: ModalProps) {
  return <dialog {...props} className={`${styles.modal} ${compact ? styles.compact : ""} ${className}`} />;
}

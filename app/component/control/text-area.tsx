import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import styles from "./text-area.module.css";

type TextAreaProps = ComponentPropsWithRef<"textarea"> & {
  controlSize?: "pc" | "mobile" | "bare";
  label?: ReactNode;
  description?: ReactNode;
  helperText?: ReactNode;
  error?: string;
  success?: boolean;
} & ({ showCounter: true; value: string } | { showCounter?: false });

export function TextArea({
  controlSize = "pc", label, description, helperText, error, success, showCounter, className = "", ...props
}: TextAreaProps) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const message = error || helperText;
  const describedBy = [props["aria-describedby"], description && `${id}-description`, message && `${id}-hint`].filter(Boolean).join(" ");

  return <>
    {(label || description || showCounter) && <span className={styles.header}>
      {label && <label htmlFor={id}>{label}</label>}
      {description && <small id={`${id}-description`}>{description}</small>}
      {showCounter && <small className={styles.counter}>{String(props.value).length}{props.maxLength != null && ` / ${props.maxLength}`}</small>}
    </span>}
    <textarea {...props} className={`${styles.area} ${className}`} id={id} data-size={controlSize}
      data-success={success} aria-invalid={error ? true : props["aria-invalid"]} aria-describedby={describedBy || undefined} />
    {message && <span id={`${id}-hint`} className={error ? styles.error : styles.hint} role={error ? "alert" : undefined}>{message}</span>}
  </>;
}

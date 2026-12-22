import { DesignIcon } from "@/app/component/icon/design-icon";
import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import { IconButton } from "./icon-button";
import styles from "./input.module.css";

type InputProps = Omit<ComponentPropsWithRef<"input">, "prefix"> & {
  controlSize?: "compact" | "pc" | "mobile" | "inline";
  label?: ReactNode;
  helperText?: ReactNode;
  error?: string;
  success?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  prefix?: ReactNode;
  suffix?: ReactNode;
  action?: ReactNode;
} & ({ onClear: () => void; clearLabel: string } | { onClear?: never; clearLabel?: never });

export function Input({
  controlSize = "pc", label, helperText, error, success, leadingIcon, trailingIcon,
  prefix, suffix, action, onClear, clearLabel, className = "", ...props
}: InputProps) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const message = error || helperText;
  const describedBy = [props["aria-describedby"], message && `${id}-hint`].filter(Boolean).join(" ");
  const invalid = error ? true : props["aria-invalid"];
  const state = props.disabled ? "disabled" : props.readOnly ? "readonly" :
    invalid && invalid !== "false" ? "error" : success ? "success" : undefined;

  return <span className={`${styles.root} ${className}`}>
    {label && <label htmlFor={id}>{label}</label>}
    <span className={styles.frame} data-size={controlSize} data-state={state}>
      {leadingIcon}{prefix}
      <input {...props} id={id} aria-invalid={invalid} aria-describedby={describedBy || undefined} />
      {suffix}{trailingIcon}
      {onClear && !props.disabled && !props.readOnly && !!props.value && (
        <IconButton className={styles.clear} type="button" size="xs" round aria-label={clearLabel} onClick={(event) => {
          event.currentTarget.parentElement?.querySelector("input")?.focus();
          onClear();
        }}>
          <DesignIcon name="clear" size={20} />
        </IconButton>
      )}
      {action}
    </span>
    {message && <span id={`${id}-hint`} className={error ? styles.error : styles.hint} role={error ? "alert" : undefined}>{message}</span>}
  </span>;
}

export function InputAction({ className = "", ...props }: ComponentPropsWithRef<"button">) {
  return <button type="button" {...props} className={`${styles.action} ${className}`} />;
}

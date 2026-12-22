import type { ReactNode } from "react";
import styles from "./switch.module.css";

type SwitchProps = {
  checked: boolean;
  disabled?: boolean;
  className?: string;
  onChange: (checked: boolean) => void;
} & ({ "aria-label": string; children?: never } | { children: ReactNode; "aria-label"?: never });

export function Switch({ checked, disabled, className = "", children, onChange, "aria-label": label }: SwitchProps) {
  return (
    <button type="button" role="switch" className={`${styles.switch} ${className}`}
      aria-label={label} aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}>
      {children}
      <i className={styles.track} aria-hidden="true" />
    </button>
  );
}

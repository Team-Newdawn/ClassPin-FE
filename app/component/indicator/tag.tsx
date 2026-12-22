import type { ReactNode } from "react";
import { DesignIcon } from "@/app/component/icon/design-icon";
import styles from "./indicator.module.css";

type TagProps = {
  children: ReactNode;
  className?: string;
  tone?: "neutral" | "blue" | "success" | "warning" | "danger";
  size?: "small" | "medium";
  selected?: boolean;
  disabled?: boolean;
  dot?: boolean;
  icon?: ReactNode;
  count?: number;
} & (
  | { onRemove: () => void; removeLabel: string }
  | { onRemove?: never; removeLabel?: never }
);

export function Tag({
  children, className = "", tone = "neutral", size = "medium", selected, disabled,
  dot, icon, count, onRemove, removeLabel,
}: TagProps) {
  return (
    <span className={`${styles.tag} ${className}`} data-tone={tone} data-size={size}
      data-selected={selected || undefined} data-dot={dot || undefined} aria-disabled={disabled || undefined}>
      {icon === true ? <DesignIcon name="tag-check" size={12} /> : icon}
      {children}
      {count !== undefined && <span>{count}</span>}
      {onRemove && <button type="button" className={styles.remove} aria-label={removeLabel} title={removeLabel}
        disabled={disabled} onClick={onRemove}><DesignIcon name="tag-remove" size={12} /></button>}
    </span>
  );
}

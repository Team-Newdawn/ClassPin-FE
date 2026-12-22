import type { ComponentPropsWithRef, ReactNode } from "react";
import { DesignIcon } from "@/app/component/icon/design-icon";
import styles from "./dropdown-trigger.module.css";

type DropdownTriggerProps = ComponentPropsWithRef<"button"> & {
  variant?: "outlined" | "text";
  size?: "compact" | "pc" | "mobile";
  open?: boolean;
  leadingIcon?: ReactNode;
  showChevron?: boolean;
};

export function DropdownTrigger({
  variant = "outlined", size, open, prefix, leadingIcon, showChevron = true,
  children, className = "", ...props
}: DropdownTriggerProps) {
  return (
    <button type="button" aria-expanded={open} {...props}
      className={`${styles.trigger} ${className}`} data-variant={variant} data-size={size}>
      {prefix && <span className={styles.prefix}>{prefix}</span>}
      {leadingIcon}
      <span className={styles.label}>{children}</span>
      {showChevron && <DesignIcon name="chevron" size={16} className={styles.chevron} />}
    </button>
  );
}

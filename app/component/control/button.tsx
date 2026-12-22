import type { ComponentPropsWithRef, ReactNode } from "react";
import styles from "./button.module.css";

type ButtonStyle = {
  variant?: "blue" | "gray" | "white" | "red";
  size?: "pc-m" | "pc-s" | "mobile" | "mobile-s";
  full?: boolean;
  className?: string;
};

type ButtonProps = ComponentPropsWithRef<"button"> & ButtonStyle & {
  children: ReactNode;
  icon?: ReactNode;
  loading?: boolean;
};

// Navigation uses the same visual treatment while keeping a real link.
export function buttonClass({ variant = "blue", size = "pc-m", full, className }: ButtonStyle = {}) {
  return [styles.button, variant !== "blue" && styles[variant], size !== "pc-m" && styles[size], full && styles.full, className].filter(Boolean).join(" ");
}

export function Button({ variant, size, full, className, icon, loading, children, disabled, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass({ variant, size, full, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <span className={styles.spinner} aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}

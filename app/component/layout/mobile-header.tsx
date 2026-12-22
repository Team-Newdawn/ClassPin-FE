import type { ComponentProps } from "react";
import styles from "./mobile-header.module.css";

export function MobileHeader({ className = "", ...props }: ComponentProps<"header">) {
  return <header {...props} className={`${styles.header} ${className}`} />;
}

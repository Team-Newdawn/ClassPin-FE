import type { ComponentPropsWithoutRef } from "react";
import styles from "./choice.module.css";

type RadioProps = Omit<ComponentPropsWithoutRef<"input">, "type"> & { indicator?: boolean };

export function Radio({ indicator = true, children, className = "", ...props }: RadioProps) {
  const input = <input {...props} type="radio" className={`${indicator ? styles.radio : "sr-only"} ${className}`} />;
  return children == null ? input : <label className={styles.label}>{input}{children}</label>;
}

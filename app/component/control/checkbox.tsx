import type { ComponentPropsWithoutRef, ReactNode } from "react";
import styles from "./choice.module.css";

type CheckboxProps = Omit<ComponentPropsWithoutRef<"input">, "type"> & {
  indeterminate?: boolean;
  helpIcon?: ReactNode;
};

export function Checkbox({ indeterminate = false, children, helpIcon, className = "", ...props }: CheckboxProps) {
  const input = <input {...props} type="checkbox" className={`${styles.checkbox} ${className}`}
    ref={(element) => { if (element) element.indeterminate = indeterminate; }} />;
  return children == null ? input : <label className={styles.label}>{input}{children}{helpIcon}</label>;
}

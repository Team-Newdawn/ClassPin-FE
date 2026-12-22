import type { ComponentPropsWithRef, ReactNode } from "react";
import styles from "./icon-button.module.css";

type IconButtonProps = ComponentPropsWithRef<"button"> & {
  "aria-label": string;
  children: ReactNode;
  variant?: "line" | "fill";
  size?: "xs" | "s" | "m";
  round?: boolean;
};

export function IconButton({ variant, size = "m", round, className, type = "button", ...props }: IconButtonProps) {
  const classes = [styles.icon, variant === "fill" && styles.fill, size !== "m" && styles[size], round && styles.round, className];
  return <button type={type} title={props["aria-label"]} className={classes.filter(Boolean).join(" ")} {...props} />;
}

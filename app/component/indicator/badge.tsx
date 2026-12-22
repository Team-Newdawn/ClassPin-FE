import styles from "./indicator.module.css";

type BadgeProps = {
  count: number;
  className?: string;
  "aria-hidden"?: boolean;
} & (
  | { tone?: "neutral" | "blue" | "danger"; size?: "small" | "medium" }
  | { tone: "lightBlue"; size?: "small" }
);

export function Badge({ count, className = "", tone = "neutral", size = "small", ...props }: BadgeProps) {
  return <span className={`${styles.badge} ${className}`} data-tone={tone} data-size={size} {...props}>{count}</span>;
}

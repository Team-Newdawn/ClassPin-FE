import styles from "./profile-label.module.css";

export function ProfileLabel({ name, secondary, className = "" }: {
  name: string;
  secondary: string;
  className?: string;
}) {
  return <span className={`${styles.label} ${className}`}>
    <small title={secondary}>{secondary}</small>
    <b title={name}>{name}</b>
  </span>;
}

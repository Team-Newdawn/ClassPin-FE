import styles from "./workspace-avatar.module.css";

export function WorkspaceAvatar({ name }: { name: string }) {
  return <span aria-hidden="true" className={styles.avatar}>{name.slice(0, 2).toUpperCase()}</span>;
}

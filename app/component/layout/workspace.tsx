import type { ReactNode } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { ViewToggle } from "@/app/component/navigation/view-toggle";
import styles from "./workspace.module.css";

export function WorkspaceHeading({ title, description, children }: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return <header className={`${styles.heading} ${styles.intro}`}>
    <div><h1>{title}</h1><p>{description}</p></div>
    <div className={styles.actions}>{children}</div>
  </header>;
}

export function ListTitle({ title, count, view, onChange, children }: {
  title: string;
  count: number;
  view: "grid" | "list";
  onChange: (view: "grid" | "list") => void;
  children: ReactNode;
}) {
  return <div className={styles.listTitle}>
    <h2>{title} <span>{count}</span></h2>
    <div className={styles.controls}>{children}<ViewToggle value={view} onChange={onChange} /></div>
  </div>;
}

export function WorkspaceTable({ kind, label, children, className = "" }: {
  kind: "folder" | "file" | "analysis";
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const { t } = useLanguage();
  const analysis = kind === "analysis";
  const folder = kind === "folder";
  return <div className={styles.scroll} onScroll={(event) => {
    event.currentTarget.querySelectorAll("details[open]").forEach(menu => menu.removeAttribute("open"));
  }}>
    <table aria-label={label} className={`${styles.table} ${styles[kind]} ${className}`}>
      <thead><tr>
        <th scope="col">{t(analysis ? "analysisList.lectureName" : folder ? "folders.folderLabel" : "folders.materialTab")}</th>
        <th scope="col" className={styles.wide}>{t("folders.pin")}</th>
        <th scope="col" className={styles.stat}>{t(analysis ? "folders.folderLabel" : folder ? "folders.materials" : "common.slide")}</th>
        {!folder && <th scope="col" className={styles.stat}>{t("common.question")}</th>}
        <th scope="col" className={styles.wide} title={folder ? t("folders.updatedBasis") : undefined}>{t(analysis ? "analysisList.created" : "folders.updated")}</th>
        {kind === "file" && <th scope="col" className={styles.start}><span className="sr-only">{t("folders.startLive")}</span></th>}
        <th scope="col" className={styles.menu}><span className="sr-only">{t(analysis ? "analysisList.menu" : "folders.folderActions")}</span></th>
      </tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>;
}

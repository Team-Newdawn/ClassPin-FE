"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef, useState } from "react";
import { CLASS_FOLDER_COLOR_OPTIONS, folderColorStyle, normalizeClassFolderName } from "@/app/_model/core/types";
import { timeAgo } from "@/app/_model/core/i18n";
import { SlideCanvas } from "@/app/component/slide/slide-canvas";
import { ActionMenu, closeActionMenu } from "@/app/component/control/action-menu";

import { useLanguage } from "@/app/_controller/provider/language-context";
import type { FolderSummary } from "@/app/_model/material/stats";
import styles from "./folder-card.module.css";

export function FolderCard({ folder, view, deleting, pinned, onRename, onDelete, onPin, onColor }: {
  folder: FolderSummary;
  view: "grid" | "list";
  deleting: boolean;
  pinned: boolean;
  onRename?: (name: string) => Promise<void>;
  onDelete?: () => void;
  onPin?: () => void;
  onColor?: (index: number) => void;
}) {
  const { t, locale } = useLanguage();
  const [draft, setDraft] = useState<string | null>(null);
  const [renameError, setRenameError] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const Root = view === "list" ? "tr" : "article";
  const Cell = view === "list" ? "td" : "div";
  const updated = <span className={styles.updated} title={t("folders.updatedBasis")}>{folder.updatedAt ? <time dateTime={folder.updatedAt}>{timeAgo(locale, folder.updatedAt)}</time> : "—"}</span>;
  const finishRename = async (name: string) => {
    if (savingRef.current || !onRename) return;
    savingRef.current = true;
    setSaving(true);
    setRenameError(false);
    try {
      const normalized = normalizeClassFolderName(name);
      if (normalized !== folder.name) await onRename(normalized);
      setDraft(null);
    } catch {
      setRenameError(true);
      requestAnimationFrame(() => inputRef.current?.focus());
    } finally { savingRef.current = false; setSaving(false); }
  };
  const icon = (name: string) => <Image src={`/assets/design/folder-menu/${name}.svg`} alt="" width={name === "check" ? 10 : 16} height={name === "check" ? 10 : 16} />;
  const sheet = useRef<HTMLDialogElement>(null);
  const dismissMenu = (element: HTMLElement) => {
    if (sheet.current?.open) sheet.current.close();
    else closeActionMenu(element);
  };
  const actions = <>
        <Link href={`/admin/folders/${folder.id}`}>{icon("open")}{t("folders.openMenu")}</Link>
        <button type="button" onClick={(event) => { dismissMenu(event.currentTarget); setRenameError(false); setDraft(folder.name); }}>{icon("rename")}{t("folders.rename")}</button>
        <button type="button" aria-pressed={pinned} title={t("folders.browserPreference")} onClick={(event) => { dismissMenu(event.currentTarget); onPin?.(); }}>{icon("pin")}{t(pinned ? "folders.unpin" : "folders.pin")}</button>
        <div className={styles.colors}><span>{t("folders.folderColor")}</span><div role="group" aria-label={t("folders.folderColor")}>
          {CLASS_FOLDER_COLOR_OPTIONS.map((index) => <button key={index} type="button" style={folderColorStyle(index)} aria-pressed={folder.colorIndex === index} aria-label={t(`folders.color${index}`)} title={t("folders.browserPreference")} onClick={(event) => { dismissMenu(event.currentTarget); onColor?.(index); }}>{folder.colorIndex === index && <Image src="/assets/design/dashboard/check-white.svg" alt="" width={16} height={16} />}</button>)}
        </div></div>
        <button type="button" className={styles.destructive} onClick={(event) => { dismissMenu(event.currentTarget); onDelete?.(); }}>{icon("delete")}{t("folders.delete")}</button>
  </>;
  const menu = onRename && onDelete && <>
    <ActionMenu name="folder-card-actions" className={styles.menu} triggerClassName={styles.menuTrigger} panelClassName={styles.popover}
      label={t("folders.folderMenu", { name: folder.name })} disabled={deleting || saving} busy={deleting} floating={view === "list"}>
      {actions}
    </ActionMenu>
    <button className={styles.sheetTrigger} type="button" aria-label={t("folders.folderMenu", { name: folder.name })} aria-haspopup="dialog" disabled={deleting || saving} onClick={() => sheet.current?.showModal()}>
      <Image src="/assets/design/dots.svg" alt="" width={18} height={18} />
    </button>
    <dialog ref={sheet} className={`${styles.popover} ${styles.sheet}`} aria-label={t("folders.folderMenu", { name: folder.name })} onClick={(event) => {
      if (event.target === event.currentTarget && event.clientY < event.currentTarget.getBoundingClientRect().top) sheet.current?.close();
    }}>
      <form method="dialog"><button aria-label={t("common.close")} className={styles.sheetHandle} /></form>
      {actions}
    </dialog>
  </>;

  return (
    <Root className={view === "list" ? styles.row : styles.root} style={folderColorStyle(folder.colorIndex)}>
      <Cell className={styles.materialCell}>
        <div className={styles.link}>
          <Link className={styles.openLink} href={`/admin/folders/${folder.id}`} aria-label={t("folders.openFolder", { name: folder.name })} />
          {view === "grid" ? <span className={styles.visual} aria-hidden="true">
            <svg className={styles.back} viewBox="0 0 263 212" preserveAspectRatio="none"><path d="M0 16C0 7.2 7.2 0 16 0h86.2c2.7 0 5.3.7 7.7 2l31.3 17.1c2.4 1.3 5 2 7.7 2H247c8.8 0 16 7.2 16 16V196c0 8.8-7.2 16-16 16H16c-8.8 0-16-7.2-16-16Z" /></svg>
            {folder.covers.length ? folder.covers.map((slide) => <span key={slide.id} className={styles.paper}><SlideCanvas slide={slide} compact /></span>) : <span className={styles.paper} />}
            <span className={styles.front} />
          </span> : <span className={styles.folderIcon}><i /></span>}
          <span className={styles.body}>
            {draft !== null ? <input ref={inputRef} autoFocus className={styles.renameInput} value={draft} disabled={saving} maxLength={80} aria-label={t("folders.folderName")} aria-invalid={renameError} aria-describedby={renameError ? `rename-error-${folder.id}` : undefined}
              onFocus={(event) => event.currentTarget.setSelectionRange(event.currentTarget.value.length, event.currentTarget.value.length)}
              onChange={(event) => { setDraft(event.target.value); setRenameError(false); }}
              onBlur={(event) => void finishRename(event.currentTarget.value)}
              onKeyDown={(event) => { if (event.nativeEvent.isComposing) return; if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } if (event.key === "Escape") { event.preventDefault(); setDraft(null); setRenameError(false); } }} /> : <b className={styles.title}>{view === "list" && pinned && <Image className={styles.mobilePin} src="/assets/design/dashboard/pin-filled.svg" alt={t("folders.pin")} width={15} height={15} />}{folder.name}</b>}
            {renameError && <span id={`rename-error-${folder.id}`} className={styles.renameError} role="alert">{t("folders.renameError")}</span>}
            <span className={styles.stats}><span>{folder.materialCount} {t("folders.materials")}</span>{updated}</span>
          </span>
        </div>
      </Cell>
      {view === "list" ? <><td className={styles.pinCell}><button type="button" className={styles.pinButton} aria-pressed={pinned} aria-label={t(pinned ? "folders.unpin" : "folders.pin")} onClick={onPin}><Image src={`/assets/design/dashboard/pin-${pinned ? "filled" : "outline"}.svg`} alt="" width={20} height={20} /></button></td><td>{folder.materialCount}</td><td>{updated}</td><td className={styles.menuCell}>{menu}</td></> : <>{pinned && <Image className={styles.pinMark} src="/assets/design/dashboard/pin-white.svg" alt={t("folders.pin")} width={20} height={20} />}{menu}</>}
    </Root>
  );
}

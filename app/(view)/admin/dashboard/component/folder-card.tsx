"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef, useState } from "react";
import { CLASS_FOLDER_COLOR_OPTIONS, folderColorStyle, normalizeClassFolderName } from "@/app/_model/core/types";
import { timeAgo } from "@/app/_model/core/i18n";
import { FileThumbnail } from "@/app/component/slide/file-thumbnail";
import { FolderIcon, FolderSwatch } from "@/app/component/icon/folder-icon";
import { DesignIcon } from "@/app/component/icon/design-icon";
import { ActionMenu, closeActionMenu } from "@/app/component/control/action-menu";

import { useLanguage } from "@/app/_controller/provider/language-context";
import type { FolderSummary } from "@/app/_model/material/stats";
import { Input } from "@/app/component/control/input";
import { BottomSheet } from "@/app/component/dialog/bottom-sheet";
import menuStyles from "@/app/component/navigation/menu.module.css";
import { PinnedIcon } from "@/app/component/indicator/pinned-icon";
import styles from "./folder-card.module.css";

const cardAssets = "/assets/design/folder-card";

export function AddFolderCard({ onClick }: { onClick: () => void }) {
  const { t } = useLanguage();
  return (
    <button type="button" className={styles.add} onClick={onClick}>
      <span className={styles.addFace}>
        <picture>
          <source media="(max-width: 600px)" srcSet={`${cardAssets}/plus-mobile.svg`} />
          <Image src="/assets/design/dashboard/plus-large.svg" alt="" width={32} height={32} />
        </picture>
        {t("folders.createNew")}
      </span>
    </button>
  );
}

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
  const light = folder.colorIndex === 5;
  const dots = <Image src={`${cardAssets}/dots-gray-mobile.svg`} alt="" width={20} height={20} />;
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
        <button type="button" aria-pressed={pinned} title={t("folders.browserPreference")} onClick={(event) => { dismissMenu(event.currentTarget); onPin?.(); }}><PinnedIcon selected={pinned} size={16} />{t(pinned ? "folders.unpin" : "folders.pin")}</button>
        <div className={styles.colors}><span>{t("folders.folderColor")}</span><div role="group" aria-label={t("folders.folderColor")}>
          {CLASS_FOLDER_COLOR_OPTIONS.map((index) => <button key={index} type="button" aria-pressed={folder.colorIndex === index} aria-label={t(`folders.color${index}`)} title={t("folders.browserPreference")} onClick={(event) => { dismissMenu(event.currentTarget); onColor?.(index); }}><FolderSwatch colorIndex={index} selected={folder.colorIndex === index} /></button>)}
        </div></div>
        <button type="button" data-danger onClick={(event) => { dismissMenu(event.currentTarget); onDelete?.(); }}>{icon("delete")}{t("folders.delete")}</button>
  </>;
  const menu = onRename && onDelete && <>
    <ActionMenu name="folder-card-actions" className={styles.menu} triggerClassName={styles.menuTrigger} panelClassName={styles.popover}
      trigger={view === "list" ? dots : light ? <DesignIcon name="dots" /> : <Image src={`${cardAssets}/dots-white.svg`} alt="" width={24} height={24} />}
      label={t("folders.folderMenu", { name: folder.name })} disabled={deleting || saving} busy={deleting} floating={view === "list"}>
      {actions}
    </ActionMenu>
    <button className={styles.sheetTrigger} type="button" aria-label={t("folders.folderMenu", { name: folder.name })} aria-haspopup="dialog" disabled={deleting || saving} onClick={() => sheet.current?.showModal()}>
      {view === "list" || light ? dots :
        <Image src={`${cardAssets}/dots-white-mobile.svg`} alt="" width={20} height={20} />}
    </button>
    <BottomSheet ref={sheet} className={`${menuStyles.rows} ${styles.sheet}`} label={t("folders.folderMenu", { name: folder.name })}>
      {actions}
    </BottomSheet>
  </>;

  return (
    <Root className={view === "list" ? styles.row : styles.root} data-color={folder.colorIndex} style={folderColorStyle(folder.colorIndex)}>
      <Cell className={styles.materialCell}>
        <div className={styles.link}>
          <Link className={styles.openLink} href={`/admin/folders/${folder.id}`} aria-label={t("folders.openFolder", { name: folder.name })} />
          {view === "grid" ? <span className={styles.visual} aria-hidden="true">
            <picture className={styles.back}>
              <source media="(max-width: 600px)" srcSet={`${cardAssets}/back-mobile-${folder.colorIndex}.svg`} />
              <Image src={`${cardAssets}/back-${folder.colorIndex}.svg`} alt="" fill />
            </picture>
            {folder.covers.length ? folder.covers.map((slide) => (
              <FileThumbnail key={slide.id} slide={slide} className={styles.paper} />
            )) : <FileThumbnail className={styles.paper} />}
            <span className={styles.glass} />
            <picture className={styles.front}>
              <source media="(max-width: 600px)" srcSet={`${cardAssets}/front-mobile-${folder.colorIndex}.svg`} />
              <Image src={`${cardAssets}/front-${folder.colorIndex}.svg`} alt="" fill />
            </picture>
          </span> : <FolderIcon colorIndex={folder.colorIndex} size={36} />}
          <span className={styles.body}>
            {draft !== null ? <Input controlSize="inline" ref={inputRef} autoFocus className={styles.renameInput} value={draft} disabled={saving} maxLength={80} aria-label={t("folders.folderName")} aria-invalid={renameError} aria-describedby={renameError ? `rename-error-${folder.id}` : undefined}
              onFocus={(event) => event.currentTarget.setSelectionRange(event.currentTarget.value.length, event.currentTarget.value.length)}
              onChange={(event) => { setDraft(event.target.value); setRenameError(false); }}
              onBlur={(event) => void finishRename(event.currentTarget.value)}
              onKeyDown={(event) => { if (event.nativeEvent.isComposing) return; if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } if (event.key === "Escape") { event.preventDefault(); setDraft(null); setRenameError(false); } }} /> : <b className={styles.title}>{view === "list" && pinned && <PinnedIcon className={styles.mobilePin} selected size={15} alt={t("folders.pin")} />}{folder.name}</b>}
            {renameError && <span id={`rename-error-${folder.id}`} className={styles.renameError} role="alert">{t("folders.renameError")}</span>}
            <span className={styles.stats}><span>{folder.materialCount} {t("folders.materials")}</span>{updated}</span>
          </span>
        </div>
      </Cell>
      {view === "list" ? <><td className={styles.pinCell}><button type="button" className={styles.pinButton} aria-pressed={pinned} aria-label={t(pinned ? "folders.unpin" : "folders.pin")} title={t(pinned ? "folders.unpin" : "folders.pin")} onClick={onPin}><PinnedIcon selected={pinned} /></button></td><td>{folder.materialCount}</td><td>{updated}</td><td className={styles.menuCell}>{menu}</td></> : <>{pinned && <Image className={styles.pinMark} src={`${cardAssets}/pin-${light ? "gray" : "white"}.svg`} alt={t("folders.pin")} width={20} height={20} />}{menu}</>}
    </Root>
  );
}

"use client";

import Image from "next/image";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { CLASS_UNFILED_COLOR_INDEX, folderColorStyle, type ClassFolder, type ClassSession } from "@/app/_model/core/types";
import { FolderCreateDialog } from "@/app/component/dialog/folder-create-dialog";
import { useModalDialog } from "@/app/component/dialog/use-modal-dialog";
import styles from "./material-move-dialog.module.css";

/**
 * Moves one material to another folder ("" = unfiled). The folder picker is a searchable combobox (Figma 329:62156);
 * its footer opens the shared new-folder modal and selects the result without moving.
 */
export function MaterialMoveDialog({ session, folders, saving, error, onClose, onMove }: {
  session: ClassSession;
  folders: ClassFolder[];
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onMove: (folderId: string) => void;
}) {
  const { t } = useLanguage();
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const current = session.folderId ?? "";
  const [folderId, setFolderId] = useState(current);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const dialog = useModalDialog(saving, onClose, `.${styles.trigger}`);
  useLayoutEffect(() => {
    if (!open || !panel.current) return;
    const list = panel.current;
    const mobile = window.matchMedia("(max-width: 600px)").matches;
    if (!mobile) { list.querySelector("input")?.focus(); return; }
    list.focus({ preventScroll: true });
    const viewport = window.visualViewport;
    const placePicker = () => {
      const field = list.parentElement;
      if (!field) return;
      const top = (viewport?.offsetTop ?? 0) + 8;
      const bottom = top + (viewport?.height ?? window.innerHeight) - 16;
      const fieldTop = field.getBoundingClientRect().top;
      const height = Math.min(380, bottom - top);
      const panelTop = fieldTop + height <= bottom ? fieldTop : Math.max(top, Math.min(fieldTop + field.offsetHeight, bottom) - height);
      list.style.setProperty("--picker-offset", `${panelTop - fieldTop}px`);
      list.style.setProperty("--picker-room", `${height}px`);
    };
    placePicker();
    viewport?.addEventListener("resize", placePicker);
    viewport?.addEventListener("scroll", placePicker);
    return () => {
      viewport?.removeEventListener("resize", placePicker);
      viewport?.removeEventListener("scroll", placePicker);
    };
  }, [open]);
  const options = [{ id: "", name: t("folders.unfiled"), colorIndex: CLASS_UNFILED_COLOR_INDEX }, ...folders];
  const needle = query.trim().toLocaleLowerCase();
  const matches = options.filter((option) => option.name.toLocaleLowerCase().includes(needle));
  const selected = options.find((option) => option.id === folderId) ?? options[0];
  const close = () => { setOpen(false); setQuery(""); };
  const choose = (value: string) => { setFolderId(value); close(); };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = (active + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % Math.max(matches.length, 1);
      setActive(next);
      document.getElementById(`${id}-option-${next}`)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && matches[active]) { event.preventDefault(); choose(matches[active].id); }
  };

  return <>
    <dialog {...dialog} className={styles.root} aria-labelledby={`${id}-title`}>
      <header><span className={styles.icon}><Image src="/assets/design/folder/folder-move-blue.svg" alt="" width={24} height={24} /></span>
        <h2 id={`${id}-title`}>{t("folders.moveTo")}</h2></header>
      <div className={styles.picker} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}>
        <button type="button" className={styles.trigger} disabled={saving} aria-haspopup="listbox" aria-expanded={open}
          aria-label={`${t("folders.moveMaterial", { title: session.title })}: ${selected.name}`} onClick={() => { setActive(0); setOpen((value) => !value); }}>
          <span className={styles.glyph} style={folderColorStyle(selected.colorIndex)} />{selected.name}
        </button>
        {open && <div className={styles.panel} ref={panel} tabIndex={-1} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); close(); } }}>
          <label className={styles.search}><Image src="/assets/design/dashboard/search.svg" alt="" width={20} height={20} />
            <input role="combobox" aria-expanded aria-controls={`${id}-list`} aria-label={t("upload.searchFolders")} placeholder={t("upload.searchFolders")}
              aria-activedescendant={matches[active] ? `${id}-option-${active}` : undefined}
              value={query} onChange={(event) => { setQuery(event.target.value); setActive(0); }} onKeyDown={onKeyDown} />
          </label>
          <ul id={`${id}-list`} role="listbox" aria-label={t("folders.moveTo")}>
            {matches.map((option, index) => <li key={option.id} id={`${id}-option-${index}`} role="option" aria-selected={option.id === folderId}
              className={index === active ? styles.active : undefined} onMouseEnter={() => setActive(index)}
              onMouseDown={(event) => event.preventDefault()} onClick={() => choose(option.id)}>
              <span className={styles.glyph} style={folderColorStyle(option.colorIndex)} />{option.name}
            </li>)}
            {!matches.length && <li className={styles.empty}>{t("materials.noMatch")}</li>}
          </ul>
          <button type="button" className={styles.create} onClick={() => { close(); setCreating(true); }}>
            <span><Image src="/assets/design/dashboard/plus-blue.svg" alt="" width={20} height={20} /></span>{t("folders.createNew")}
          </button>
        </div>}
      </div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <footer><button type="button" disabled={saving} onClick={onClose}>{t("common.cancel")}</button>
        <button type="button" className={styles.primary} disabled={saving || folderId === current} onClick={() => onMove(folderId)}>{saving ? t("folders.moving") : t("folders.move")}</button></footer>
    </dialog>
    {creating && <FolderCreateDialog onCreated={(folder) => setFolderId(folder.id)} onClose={() => setCreating(false)} />}
  </>;
}

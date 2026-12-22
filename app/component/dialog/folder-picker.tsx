"use client";

import Image from "next/image";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { FolderIcon } from "@/app/component/icon/folder-icon";
import { CLASS_UNFILED_COLOR_INDEX, type ClassFolder } from "@/app/_model/core/types";
import { DropdownTrigger } from "@/app/component/control/dropdown-trigger";
import { Input } from "@/app/component/control/input";
import { DesignIcon } from "@/app/component/icon/design-icon";
import { uiZoom } from "@/app/component/layout/ui-zoom";
import { BottomSheet } from "./bottom-sheet";
import { FolderCreateDialog } from "./folder-create-dialog";
import styles from "./folder-picker.module.css";

export function FolderPicker({ folders, value, onChange, label, move = false, disabled }: {
  folders: ClassFolder[];
  value: string | null;
  onChange: (folderId: string | null) => void;
  label: string;
  move?: boolean;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<"panel" | "sheet" | null>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const options = [{ id: null, name: t("folders.unfiled"), colorIndex: move ? CLASS_UNFILED_COLOR_INDEX : 2 }, ...folders];
  const needle = query.trim().toLocaleLowerCase();
  const matches = options.filter((folder) => folder.name.toLocaleLowerCase().includes(needle));
  const selected = options.find((folder) => folder.id === value) ?? options[0];

  useLayoutEffect(() => {
    const list = panel.current;
    if (!open || !list) return;
    const dialog = sheet.current;
    if (dialog) {
      dialog.showModal();
      list.focus({ preventScroll: true });
    } else {
      list.querySelector("input")?.focus({ preventScroll: true });
      if (!move) return;
    }

    // Keep the search and create buttons reachable above the keyboard.
    const viewport = window.visualViewport;
    const place = () => {
      const zoom = uiZoom();
      if (dialog) {
        if (!viewport) return;
        const bottom = Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height);
        dialog.style.setProperty("--sheet-bottom", `${bottom / zoom}px`);
        dialog.style.setProperty("--sheet-viewport", `${viewport.height / zoom}px`);
        return;
      }
      const field = trigger.current;
      if (!field) return;
      const { top, bottom } = field.getBoundingClientRect();
      const min = (viewport?.offsetTop ?? 0) + 8;
      const max = min + (viewport?.height ?? window.innerHeight) - 16;
      const height = Math.min(380 * zoom, max - min);
      const below = bottom + 8 * zoom;
      const start = below + height <= max ? below : Math.max(min, Math.min(top, max - height));
      list.style.setProperty("--picker-offset", `${(start - top) / zoom}px`);
      list.style.setProperty("--picker-room", `${height / zoom}px`);
    };
    place();
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
    };
  }, [open, move]);

  const search = (text: string) => { setQuery(text); setActive(move ? 0 : -1); };
  const close = () => {
    sheet.current?.close();
    setOpen(null);
    trigger.current?.focus({ preventScroll: true });
  };
  const choose = (folderId: string | null) => { onChange(folderId); close(); };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") { event.preventDefault(); close(); return; }
    if (event.target instanceof HTMLButtonElement || !matches.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const index = event.key === "ArrowDown" ? (active + 1) % matches.length
        : active <= 0 ? matches.length - 1 : active - 1;
      setActive(index);
      document.getElementById(`${id}-option-${index}`)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose((matches[active] ?? matches[0]).id);
    }
  };

  const listbox = open && (
    <div className={open === "sheet" ? `${styles.panel} ${styles.mobile}` : styles.panel} ref={panel} tabIndex={-1} onKeyDown={onKeyDown}>
      <Input className={styles.search} leadingIcon={<DesignIcon name="search" size={20} />}
        role="combobox" aria-expanded aria-controls={`${id}-list`}
        aria-label={move ? t("upload.searchFolders") : t("folders.search")} placeholder={t("upload.searchFolders")}
        aria-activedescendant={matches[active] ? `${id}-option-${active}` : undefined}
        value={query} onChange={(event) => search(event.target.value)}
        onClear={() => search("")} clearLabel={t("upload.clearSearch")} />
      <ul id={`${id}-list`} role="listbox" aria-label={move ? t("folders.moveTo") : label}>
        {matches.map((folder, index) => <li key={folder.id ?? "unfiled"} id={`${id}-option-${index}`}
          role="option" aria-selected={folder.id === value}
          className={index === active ? styles.active : undefined} onMouseEnter={() => setActive(index)}
          onMouseDown={(event) => event.preventDefault()} onClick={() => choose(folder.id)}>
          <FolderIcon colorIndex={folder.colorIndex} size={16} />
          <span>{folder.name}</span>
        </li>)}
        {!matches.length && <li role="presentation" className={styles.empty}><span role="status">{t("upload.noFolderMatch")}</span></li>}
      </ul>
      <button type="button" className={styles.create} onClick={() => { close(); setCreating(true); }}>
        <span><Image src="/assets/design/dashboard/plus-blue.svg" alt="" width={20} height={20} /></span>
        {t("folders.createNew")}
      </button>
    </div>
  );

  return <>
    <div className={move ? styles.move : undefined} onBlur={(event) => {
      if (open === "panel" && !event.currentTarget.contains(event.relatedTarget)) setOpen(null);
    }}>
      <DropdownTrigger ref={trigger} className={styles.trigger} disabled={disabled} aria-haspopup={open === "sheet" ? "dialog" : "listbox"} open={!!open}
        leadingIcon={move && <FolderIcon className={styles.glyph} colorIndex={selected.colorIndex} size={16} />}
        aria-label={`${label}: ${selected.name}`} onClick={() => {
          search("");
          setOpen(open ? null : window.matchMedia("(max-width: 600px)").matches ? "sheet" : "panel");
        }}>
        {selected.name}
      </DropdownTrigger>
      {open === "panel" && listbox}
    </div>
    {open === "sheet" && <BottomSheet ref={sheet} label={label} full onClose={close}>{listbox}</BottomSheet>}
    {creating && <FolderCreateDialog onCreated={(folder) => onChange(folder.id)} onClose={() => setCreating(false)} />}
  </>;
}

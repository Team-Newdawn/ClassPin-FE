"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { folderColorStyle } from "@/app/_model/core/types";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { UPLOAD_MAX_FILES, useMaterialUpload } from "@/app/_controller/workspace/use-material-upload";
import { ConfirmDialog } from "./confirm-dialog";
import { FolderCreateDialog } from "./folder-create-dialog";
import { useModalDialog } from "./use-modal-dialog";
import styles from "./material-upload-dialog.module.css";

/**
 * Upload dialog (Figma 329:62990). Chosen files upload and convert right away; "올리기" saves the converted ones to the
 * chosen folder, leaving failed files out, and reports the count through `onUploaded`. Cancelling with files in the
 * list asks first. At most `UPLOAD_MAX_FILES` files fit in the list.
 */
export function MaterialUploadDialog({ folderId = null, onClose, onUploaded }: { folderId?: string | null; onClose: () => void; onUploaded: (message: string) => void }) {
  const { t, locale } = useLanguage();
  const { folders, targetFolder, setTargetFolder, items, busy, add, retry, remove, commit } = useMaterialUpload(folderId);
  const [notice, setNotice] = useState<"selectFile" | "maxFiles" | "cancel" | null>(null);
  const [search, setSearch] = useState<string | null>(null); // null: the folder list is closed
  const [creatingFolder, setCreatingFolder] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  const closeFolders = () => { setSearch(null); trigger.current?.focus(); };
  const requestClose = () => { if (search !== null) closeFolders(); else if (items.length) setNotice("cancel"); else onClose(); };
  const dialog = useModalDialog(false, requestClose, "button");

  const unfiled = t("folders.unfiled");
  const folderName = folders.find((folder) => folder.id === targetFolder)?.name ?? unfiled;
  const keyword = search?.trim().toLowerCase() ?? "";
  const options = [{ id: null as string | null, name: unfiled, colorIndex: 2 }, ...folders].filter((folder) => folder.name.toLowerCase().includes(keyword));
  const choose = (files: File[]) => { if (files.length && !add(files)) setNotice("maxFiles"); };
  const submit = async () => {
    if (!items.some((item) => item.phase === "done")) { setNotice("selectFile"); return; }
    const count = await commit();
    if (!count) return;
    onUploaded(t("upload.uploadedToast", { name: folderName, count }));
    onClose();
  };
  const fileSize = (bytes: number) => `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bytes / (bytes >= 1e6 ? 1e6 : 1e3))}${bytes >= 1e6 ? "MB" : "KB"}`;

  return <>
    <dialog {...dialog} className={styles.root} aria-labelledby="material-upload-title">
      <header className={styles.header}>
        <span><Image src="/assets/design/upload/header.svg" alt="" width={20} height={20} /></span>
        <h2 id="material-upload-title">{t("upload.title")}</h2>
      </header>
      <div className={styles.body}>
        <input ref={input} type="file" accept=".pdf,.ppt,.pptx" multiple hidden onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ""; choose(files); }} />
        <button type="button" className={styles.dropzone} onClick={() => input.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); choose(Array.from(event.dataTransfer.files)); }}>
          <span className={styles.pickFile}>
            <picture>
              <source media="(max-width: 600px)" srcSet="/assets/design/upload/pick.svg" />
              <Image src="/assets/design/upload/header.svg" alt="" width={20} height={20} />
            </picture>
            <b><span className={styles.dropHint}>{t("upload.dropHint")} </span><span>{t("upload.select")}</span></b>
          </span>
          <small>PDF · PPT · PPTX</small>
        </button>
        {items.length > 0 && <section className={styles.list} aria-labelledby="material-upload-list">
          <h3 id="material-upload-list">{t("upload.listTitle")}<span>{items.length}</span></h3>
          <ul aria-live="polite">{items.map((item) => {
            const converting = item.phase === "uploading" || item.phase === "processing";
            const status = item.phase === "done" ? t("upload.readySlides", { count: item.slides?.length ?? 0 })
              : item.phase === "failed" ? t("upload.failedShort")
              : `${t(`upload.queue.${item.phase}`)}${converting && item.progress ? ` ${item.progress}%` : ""}`;
            return <li key={item.id} data-phase={item.phase}>
              <div className={styles.file}><b title={item.file.name}>{item.file.name}</b><span title={item.error}>{fileSize(item.file.size)} · {status}{item.error && <span className="sr-only"> {item.error}</span>}</span></div>
              {item.phase === "failed" && <button type="button" className={styles.retry} onClick={() => retry(item)}>{t("common.retry")}</button>}
              {item.phase === "done" && <span className={styles.touchReady}><Image src="/assets/design/upload/ready.svg" alt="" width={16} height={16} /></span>}
              <button type="button" className={styles.remove} onClick={() => remove(item)} aria-label={t("upload.removeFile", { name: item.file.name })}><Image src="/assets/design/upload/ready.svg" alt="" width={16} height={16} className={styles.check} /><X className={styles.cross} aria-hidden="true" /></button>
              {converting && <progress max={100} value={item.progress || undefined} aria-label={t("upload.fileProgress", { name: item.file.name })} />}
            </li>;
          })}</ul>
        </section>}
        <div className={styles.folder}>
          <span id="material-upload-folder">{t("upload.saveFolder")}</span>
          <button ref={trigger} type="button" className={styles.trigger} aria-haspopup="listbox" aria-expanded={search !== null} aria-labelledby="material-upload-folder material-upload-folder-value" onClick={() => setSearch("")}>
            <span id="material-upload-folder-value">{folderName}</span><Image src="/assets/design/dashboard/chevron-down.svg" alt="" width={16} height={16} />
          </button>
        </div>
      </div>
      <footer className={styles.footer}>
        <button type="button" onClick={requestClose}>{t("common.cancel")}</button>
        <button type="button" className={styles.submit} disabled={busy} onClick={() => void submit()}>{busy && <span className="spinner" />}{t("upload.submit")}</button>
      </footer>
      {/* tabIndex keeps focus inside when Safari, which does not focus a clicked button, handles a click here. */}
      {search !== null && <div className={styles.selector} tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]'));
          if (!buttons.length) return;
          event.preventDefault();
          const index = buttons.indexOf(event.target as HTMLButtonElement);
          const next = event.key === "ArrowDown" ? index + 1 : (index < 0 ? 0 : index) - 1;
          buttons[(next + buttons.length) % buttons.length].focus();
        }}
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setSearch(null); }}>
        <label className={styles.search}>
          <Image src="/assets/design/dashboard/search.svg" alt="" width={20} height={20} />
          <input ref={searchInput} autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("upload.searchFolders")} aria-label={t("folders.search")} />
          {search && <button type="button" onClick={() => { setSearch(""); searchInput.current?.focus(); }} aria-label={t("upload.clearSearch")}><Image src="/assets/design/upload/clear.svg" alt="" width={20} height={20} /></button>}
        </label>
        <ul role="listbox" aria-labelledby="material-upload-folder">
          {options.map((folder) => <li key={folder.id ?? "unfiled"} role="presentation">
            <button type="button" role="option" aria-selected={folder.id === targetFolder} onClick={() => { setTargetFolder(folder.id); closeFolders(); }}><span className={styles.folderGlyph} style={folderColorStyle(folder.colorIndex)} /><span>{folder.name}</span></button>
          </li>)}
          {!options.length && <li className={styles.empty}>{t("upload.noFolderMatch")}</li>}
        </ul>
        <button type="button" className={styles.newFolder} onClick={() => { closeFolders(); setCreatingFolder(true); }}><span><Image src="/assets/design/dashboard/plus-blue.svg" alt="" width={20} height={20} /></span>{t("folders.createNew")}</button>
      </div>}
    </dialog>
    {creatingFolder && <FolderCreateDialog onCreated={(folder) => setTargetFolder(folder.id)} onClose={() => setCreatingFolder(false)} />}
    {notice && <ConfirmDialog compact className={styles.notice} tone="primary" saving={false} onClose={() => setNotice(null)}
      title={notice === "cancel" ? t("upload.cancelConfirm") : notice === "maxFiles" ? t("upload.maxFilesAlert", { count: UPLOAD_MAX_FILES }) : t("upload.selectFileAlert")}
      cancelLabel={notice === "cancel" ? t("upload.cancelNo") : null}
      confirm={{ label: notice === "cancel" ? t("upload.cancelYes") : t("common.confirm"), saving: "" }}
      onConfirm={notice === "cancel" ? onClose : () => setNotice(null)} />}
  </>;
}

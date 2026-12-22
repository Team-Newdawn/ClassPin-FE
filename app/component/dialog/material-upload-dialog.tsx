"use client";

import { Button } from "@/app/component/control/button";
import { IconButton } from "@/app/component/control/icon-button";
import { useRef, useState } from "react";
import Image from "next/image";
import { IconThumbnail } from "@/app/component/indicator/icon-thumbnail";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { UPLOAD_MAX_FILES, useMaterialUpload, type UploadItem } from "@/app/_controller/workspace/use-material-upload";
import { ConfirmDialog } from "./confirm-dialog";
import { FolderPicker } from "./folder-picker";
import { Modal } from "./modal";
import { useModalDialog } from "./use-modal-dialog";
import styles from "./material-upload-dialog.module.css";

/**
 * Upload dialog (Figma 329:62990). Chosen files upload and convert right away; "올리기" saves the converted ones to the
 * chosen folder, leaving failed files out, and reports the count through `onUploaded`. Cancelling with files in the
 * list asks first. At most `UPLOAD_MAX_FILES` files fit in the list.
 */
export function MaterialUploadDialog({ folderId = null, onClose, onUploaded }: { folderId?: string | null; onClose: () => void; onUploaded: (message: string) => void }) {
  const { t } = useLanguage();
  const { folders, targetFolder, setTargetFolder, items, busy, add, retry, remove, commit } = useMaterialUpload(folderId);
  const [notice, setNotice] = useState<"selectFile" | "maxFiles" | "cancel" | null>(null);
  const requestClose = () => { if (items.length) setNotice("cancel"); else onClose(); };
  const dialog = useModalDialog(false, requestClose, "button");

  const unfiled = t("folders.unfiled");
  const folderName = folders.find((folder) => folder.id === targetFolder)?.name ?? unfiled;
  const choose = (files: File[]) => { if (files.length && !add(files)) setNotice("maxFiles"); };
  const submit = async () => {
    if (!items.some((item) => item.phase === "done")) { setNotice("selectFile"); return; }
    const count = await commit();
    if (!count) return;
    onUploaded(t("upload.uploadedToast", { name: folderName, count }));
    onClose();
  };

  return <>
    <Modal {...dialog} className={styles.root} aria-labelledby="material-upload-title">
      <header>
        <IconThumbnail src="/assets/design/upload/header.svg" />
        <h2 id="material-upload-title">{t("upload.title")}</h2>
      </header>
      <div className={styles.body}>
        <Dropzone choose={choose} />
        {items.length > 0 && <section className={styles.list} aria-labelledby="material-upload-list">
          <h3 id="material-upload-list">{t("upload.listTitle")}<span>{items.length}</span></h3>
          <ul aria-live="polite">
            {items.map((item) => <UploadRow key={item.id} item={item} retry={retry} remove={remove} />)}
          </ul>
        </section>}
        <div className={styles.folder}>
          <span>{t("upload.saveFolder")}</span>
          <FolderPicker folders={folders} value={targetFolder} onChange={setTargetFolder} label={t("upload.saveFolder")} />
        </div>
      </div>
      <footer>
        <Button variant="gray" onClick={requestClose}>{t("common.cancel")}</Button>
        <Button loading={busy} onClick={() => void submit()}>{t("upload.submit")}</Button>
      </footer>
    </Modal>
    {notice && <ConfirmDialog compact className={styles.notice} tone="primary" saving={false} onClose={() => setNotice(null)}
      title={notice === "cancel" ? t("upload.cancelConfirm") : notice === "maxFiles" ? t("upload.maxFilesAlert", { count: UPLOAD_MAX_FILES }) : t("upload.selectFileAlert")}
      cancelLabel={notice === "cancel" ? t("upload.cancelNo") : null}
      confirm={{ label: notice === "cancel" ? t("upload.cancelYes") : t("common.confirm"), saving: "" }}
      onConfirm={notice === "cancel" ? onClose : () => setNotice(null)} />}
  </>;
}

function Dropzone({ choose }: { choose: (files: File[]) => void }) {
  const { t } = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  return <>
    <input ref={input} type="file" accept=".pdf,.ppt,.pptx" multiple hidden onChange={(event) => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = "";
      choose(files);
    }} />
    <button type="button" className={styles.dropzone} onClick={() => input.current?.click()}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => { event.preventDefault(); choose(Array.from(event.dataTransfer.files)); }}>
      <span className={styles.pickFile}>
        <picture>
          <source media="(max-width: 600px)" srcSet="/assets/design/upload/pick.svg" />
          <Image src="/assets/design/upload/header.svg" alt="" width={20} height={20} />
        </picture>
        <span><span className={styles.dropHint}>{t("upload.dropHint")} </span><b>{t("upload.select")}</b></span>
      </span>
      <small>PDF · PPT · PPTX</small>
    </button>
  </>;
}

function UploadRow({ item, retry, remove }: { item: UploadItem; retry: (item: UploadItem) => void; remove: (item: UploadItem) => void }) {
  const { t, locale } = useLanguage();
  const fileSize = (bytes: number) => `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bytes / (bytes >= 1e6 ? 1e6 : 1e3))}${bytes >= 1e6 ? "MB" : "KB"}`;
  const converting = item.phase === "uploading" || item.phase === "processing";
  const status = item.phase === "done" ? t("upload.readySlides", { count: item.slides?.length ?? 0 })
    : item.phase === "failed" ? t("upload.failedShort")
    : `${t(`upload.queue.${item.phase}`)}${converting && item.progress ? ` ${item.progress}%` : ""}`;
  return <li className={styles.row} data-phase={item.phase}>
    <div className={styles.file}><b title={item.file.name}>{item.file.name}</b><span title={item.error}>{fileSize(item.file.size)} · {status}{item.error && <span className="sr-only"> {item.error}</span>}</span></div>
    {item.phase === "failed" && <IconButton size="xs" round variant="fill" className={styles.retry} onClick={() => retry(item)} aria-label={t("common.retry")}>
      <span>{t("common.retry")}</span>
      <Image src="/assets/design/upload/retry.svg" alt="" width={14} height={14} />
    </IconButton>}
    {item.phase === "done" && <span className={styles.touchReady}><Image src="/assets/design/upload/ready.svg" alt="" width={16} height={16} /></span>}
    <IconButton size="xs" round variant="fill" className={styles.remove} onClick={() => remove(item)} aria-label={t("upload.removeFile", { name: item.file.name })}>
      <Image src="/assets/design/upload/ready.svg" alt="" width={16} height={16} className={styles.check} />
      <Image src="/assets/design/upload/remove.svg" alt="" width={14} height={14} className={styles.cross} />
    </IconButton>
    {converting && <progress max={100} value={item.progress || undefined} aria-label={t("upload.fileProgress", { name: item.file.name })} />}
  </li>;
}

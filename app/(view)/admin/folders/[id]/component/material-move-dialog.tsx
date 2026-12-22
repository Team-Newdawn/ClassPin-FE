"use client";

import { Button } from "@/app/component/control/button";
import { useId, useState } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import type { ClassFolder, ClassSession } from "@/app/_model/core/types";
import { FolderPicker } from "@/app/component/dialog/folder-picker";
import { Modal } from "@/app/component/dialog/modal";
import { useModalDialog } from "@/app/component/dialog/use-modal-dialog";
import { IconThumbnail } from "@/app/component/indicator/icon-thumbnail";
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
  const current = session.folderId ?? null;
  const [folderId, setFolderId] = useState(current);
  const dialog = useModalDialog(saving, onClose, "button");

  return (
    <Modal {...dialog} compact className={styles.root} aria-labelledby={`${id}-title`}>
      <header><IconThumbnail src="/assets/design/folder/folder-move-blue.svg" />
        <h2 id={`${id}-title`}>{t("folders.moveTo")}</h2></header>
      <FolderPicker move folders={folders} value={folderId} disabled={saving} onChange={setFolderId}
        label={t("folders.moveMaterial", { title: session.title })} />
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <footer><Button variant="gray" disabled={saving} onClick={onClose}>{t("common.cancel")}</Button>
        <Button disabled={saving || folderId === current} onClick={() => onMove(folderId ?? "")}>{saving ? t("folders.moving") : t("folders.move")}</Button></footer>
    </Modal>
  );
}

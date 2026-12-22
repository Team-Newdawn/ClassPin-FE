"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/app/component/dialog/confirm-dialog";
import { useLanguage } from "@/app/_controller/provider/language-context";
import type { FolderSummary } from "@/app/_model/material/stats";
import { Radio } from "@/app/component/control/radio";
import styles from "./folder-delete-dialog.module.css";

export function FolderDeleteDialog({ folder, saving, error, onClose, onDelete }: {
  folder: FolderSummary;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onDelete: (contents: boolean) => void;
}) {
  const { t } = useLanguage();
  const [contents, setContents] = useState(false);

  return <ConfirmDialog title={t("folders.deleteTitle", { name: folder.name })} saving={saving} error={error} onClose={onClose} onConfirm={() => onDelete(contents)}
    description={t("folders.deleteSummary", { materials: folder.materialCount, questions: folder.questionCount })}
    confirm={{ label: t("common.delete"), saving: t("folders.deleting") }}>
    <fieldset disabled={saving} className={styles.options}><legend className="sr-only">{t("folders.delete")}</legend>
      {[false, true].map((all) => <label key={String(all)} className={`${styles.option} ${all ? styles.danger : ""}`}>
        <Radio name="delete-folder-contents" checked={contents === all} onChange={() => setContents(all)} />
        <span><b>{t(all ? "folders.deleteAll" : "folders.deleteOnly")}</b><small>{all ? t("folders.deleteAllHint") : t("folders.deleteOnlyHint", { count: folder.materialCount })}</small></span>
      </label>)}
    </fieldset>
  </ConfirmDialog>;
}

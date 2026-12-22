"use client";

import { Button } from "@/app/component/control/button";
import { FolderSwatch } from "@/app/component/icon/folder-icon";
import { useState, type FormEvent } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useSessions } from "@/app/_controller/provider/session-store";
import type { TranslationKey } from "@/app/_model/core/i18n";
import {
  CLASS_FOLDER_COLOR_OPTIONS, CLASS_FOLDER_DEFAULT_COLOR_INDEX, CLASS_FOLDER_DEFAULT_PURPOSE, CLASS_FOLDER_PURPOSE_LABEL_MAX,
  type ClassFolder, type ClassFolderPurpose
} from "@/app/_model/core/types";
import { Modal } from "./modal";
import { useModalDialog } from "./use-modal-dialog";
import { Input } from "@/app/component/control/input";
import { Radio } from "@/app/component/control/radio";
import { IconThumbnail } from "@/app/component/indicator/icon-thumbnail";
import styles from "./folder-create-dialog.module.css";

export const FOLDER_PURPOSE_OPTIONS: Array<{ value: ClassFolderPurpose; label: TranslationKey; description: TranslationKey }> = [
  { value: "none", label: "folders.purposeNone", description: "folders.purposeNoneDescription" },
  { value: "qa", label: "folders.purposeQa", description: "folders.purposeQaDescription" },
  { value: "feedback", label: "folders.purposeFeedback", description: "folders.purposeFeedbackDescription" },
  { value: "education", label: "folders.purposeEducation", description: "folders.purposeEducationDescription" },
  { value: "brainstorming", label: "folders.purposeBrainstorming", description: "folders.purposeBrainstormingDescription" },
  { value: "other", label: "folders.purposeOther", description: "folders.purposeOtherDescription" },
];

/** New-folder modal shared by the dashboard and the material move dialog. It creates the folder, then reports it and closes. */
export function FolderCreateDialog({ onCreated, onClose }: { onCreated: (folder: ClassFolder) => void; onClose: () => void }) {
  const { t } = useLanguage();
  const { createFolder } = useSessions();
  const [name, setName] = useState("");
  const [showPurpose, setShowPurpose] = useState(false);
  const [colorIndex, setColorIndex] = useState(CLASS_FOLDER_DEFAULT_COLOR_INDEX);
  const [purpose, setPurpose] = useState<ClassFolderPurpose>(CLASS_FOLDER_DEFAULT_PURPOSE);
  const [purposeLabel, setPurposeLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dialog = useModalDialog(saving, onClose, "input");
  const selectedPurpose = FOLDER_PURPOSE_OPTIONS.find((option) => option.value === purpose) ?? FOLDER_PURPOSE_OPTIONS[0];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      onCreated(await createFolder({ name, colorIndex, purpose, purposeLabel }));
      onClose();
    } catch {
      setError(t("folders.createError"));
      setSaving(false);
    }
  };

  return <Modal {...dialog} compact aria-labelledby="folder-editor-title" aria-describedby="folder-editor-description">
    <header>
      <IconThumbnail />
      <h2 id="folder-editor-title">{t("folders.newFolderTitle")}</h2>
      <p id="folder-editor-description" className="sr-only">{t("folders.newFolderDescription")}</p>
    </header>
    <form className={styles.form} onSubmit={submit}>
      <Input label={t("folders.folderName")} value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder={t("folders.folderNamePlaceholder")} disabled={saving} />
      <fieldset className={styles.group}>
        <legend>{t("folders.folderColor")}</legend>
        <div className={styles.colors}>
          {CLASS_FOLDER_COLOR_OPTIONS.map((value) => (
            <label className={styles.color} key={value}>
              <Radio indicator={false} name="folder-color" value={value} checked={colorIndex === value} onChange={() => setColorIndex(value)} disabled={saving} aria-label={t(`folders.color${value}`)} />
              <FolderSwatch colorIndex={value} selected={colorIndex === value} size={28} />
            </label>
          ))}
        </div>
      </fieldset>
      <button className={styles.purposeToggle} type="button" aria-expanded={showPurpose} aria-controls="folder-purpose-settings" onClick={() => setShowPurpose(!showPurpose)}>{t("folders.folderPurpose")}</button>
      <div id="folder-purpose-settings" className={styles.purposeSettings} data-expanded={showPurpose}>
      <fieldset className={styles.group} aria-describedby={purpose === "other" ? undefined : "folder-purpose-description"}>
        <legend>{t("folders.folderPurpose")}</legend>
        <div className={styles.purposes}>
          {FOLDER_PURPOSE_OPTIONS.map((option) => (
            <label className={styles.purpose} key={option.value}>
              <Radio indicator={false} name="folder-purpose" value={option.value} checked={purpose === option.value} onChange={() => setPurpose(option.value)} disabled={saving} />
              <span>{t(option.label)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {purpose === "other" ? (
        <Input value={purposeLabel} onChange={(event) => setPurposeLabel(event.target.value)} maxLength={CLASS_FOLDER_PURPOSE_LABEL_MAX} placeholder={t("folders.purposeOtherLabelPlaceholder")} aria-label={t("folders.purposeOtherLabel")} disabled={saving} />
      ) : (
        <p id="folder-purpose-description" className={styles.purposeHint} aria-live="polite">{t(selectedPurpose.description)}</p>
      )}
      </div>
      {error && <div className={styles.error} role="alert">{error}</div>}
      <footer>
        <Button variant="gray" onClick={onClose} disabled={saving}>{t("folders.cancel")}</Button>
        <Button loading={saving} type="submit" disabled={!name.trim()}>{t(saving ? "folders.creating" : "folders.create")}</Button>
      </footer>
    </form>
  </Modal>;
}

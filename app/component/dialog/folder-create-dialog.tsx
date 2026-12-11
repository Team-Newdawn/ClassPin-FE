"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useSessions } from "@/app/_controller/provider/session-store";
import type { TranslationKey } from "@/app/_model/core/i18n";
import {
  CLASS_FOLDER_COLOR_OPTIONS, CLASS_FOLDER_DEFAULT_COLOR_INDEX, CLASS_FOLDER_DEFAULT_PURPOSE, CLASS_FOLDER_PURPOSE_LABEL_MAX,
  folderColorStyle, type ClassFolder, type ClassFolderPurpose
} from "@/app/_model/core/types";
import { useModalDialog } from "./use-modal-dialog";
import styles from "./folder-create-dialog.module.css";

export const FOLDER_PURPOSE_OPTIONS: Array<{ value: ClassFolderPurpose; label: TranslationKey; description: TranslationKey }> = [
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

  return <dialog {...dialog} className={styles.root} aria-labelledby="folder-editor-title" aria-describedby="folder-editor-description">
    <header className={styles.header}>
      <span className={styles.icon}><Image src="/assets/design/dashboard/folder-plus-blue.svg" alt="" width={24} height={24} /></span>
      <h2 id="folder-editor-title">{t("folders.newFolderTitle")}</h2>
      <p id="folder-editor-description" className="sr-only">{t("folders.newFolderDescription")}</p>
    </header>
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field}>
        <span>{t("folders.folderName")}</span>
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder={t("folders.folderNamePlaceholder")} disabled={saving} />
      </label>
      <fieldset className={styles.group}>
        <legend>{t("folders.folderColor")}</legend>
        <div className={styles.colors}>
          {CLASS_FOLDER_COLOR_OPTIONS.map((value) => (
            <label className={styles.color} key={value}>
              <input className="sr-only" type="radio" name="folder-color" value={value} checked={colorIndex === value} onChange={() => setColorIndex(value)} disabled={saving} aria-label={t(`folders.color${value}`)} />
              <span className={styles.swatch} style={folderColorStyle(value)} aria-hidden="true"><Image src="/assets/design/dashboard/check-white.svg" alt="" width={16} height={16} /></span>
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
              <input className="sr-only" type="radio" name="folder-purpose" value={option.value} checked={purpose === option.value} onChange={() => setPurpose(option.value)} disabled={saving} />
              <span>{t(option.label)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {purpose === "other" ? (
        <input className={styles.purposeInput} value={purposeLabel} onChange={(event) => setPurposeLabel(event.target.value)} maxLength={CLASS_FOLDER_PURPOSE_LABEL_MAX} placeholder={t("folders.purposeOtherLabelPlaceholder")} aria-label={t("folders.purposeOtherLabel")} disabled={saving} />
      ) : (
        <p id="folder-purpose-description" className={styles.purposeHint} aria-live="polite">{t(selectedPurpose.description)}</p>
      )}
      </div>
      {error && <div className={styles.error} role="alert">{error}</div>}
      <div className={styles.actions}>
        <button type="button" onClick={onClose} disabled={saving}>{t("folders.cancel")}</button>
        <button type="submit" className={styles.primary} disabled={saving || !name.trim()}>{saving && <span className="spinner" />}{t(saving ? "folders.creating" : "folders.create")}</button>
      </div>
    </form>
  </dialog>;
}

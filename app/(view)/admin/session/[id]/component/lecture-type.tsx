"use client";

import { useState } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useSessions } from "@/app/_controller/provider/session-store";
import { CLASS_FOLDER_PURPOSE_LABEL_MAX, type ClassFolder, type ClassFolderPurpose } from "@/app/_model/core/types";
import { FOLDER_PURPOSE_OPTIONS } from "@/app/component/dialog/folder-create-dialog";
import { Input } from "@/app/component/control/input";
import { Radio } from "@/app/component/control/radio";
import styles from "./lecture-type.module.css";

/**
 * "강의 유형" in lecture preparation (decided 2026-12-10, option A): it edits the material's folder purpose, the only
 * lecture-type field the backend stores and the AI report reads. One choice per folder, shared by its materials.
 */
export function LectureType({ folder }: { folder: ClassFolder | undefined }) {
  const { t, locale } = useLanguage();
  const { updateFolder } = useSessions();
  const [label, setLabel] = useState(folder?.purposeLabel ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const copy = (ko: string, en: string) => locale === "ko" ? ko : en;

  const save = async (purpose: ClassFolderPurpose, purposeLabel: string) => {
    if (!folder || saving) return;
    setSaving(true);
    setError(false);
    try {
      await updateFolder(folder.id, { name: folder.name, colorIndex: folder.colorIndex, purpose, purposeLabel });
      if (purpose === "none") setLabel("");
    }
    catch (cause) { console.error("Folder purpose update failed", cause); setError(true); }
    finally { setSaving(false); }
  };

  return <section aria-labelledby="lecture-type-title">
    <div className={styles.heading}>
      <h2 id="lecture-type-title">{copy("강의 유형", "Lecture type")}</h2>
      <p>{folder
        ? copy("AI 리포트 생성을 위한 추가 정보입니다. 이 폴더의 모든 자료에 함께 적용돼요.", "Extra context for AI reports. It applies to every material in this folder.")
        : copy("미분류 자료는 폴더로 옮긴 뒤 강의 유형을 고를 수 있어요.", "Move this material into a folder to choose a lecture type.")}</p>
    </div>
    {folder && <>
      <fieldset className={styles.chips} disabled={saving} aria-labelledby="lecture-type-title">
        {FOLDER_PURPOSE_OPTIONS.map((option) => <label key={option.value} className={styles.chip}>
          <Radio indicator={false} name="lecture-type" checked={folder.purpose === option.value} onChange={() => void save(option.value, label)} />
          {t(option.label)}
        </label>)}
      </fieldset>
      {folder.purpose === "other" && <Input value={label} maxLength={CLASS_FOLDER_PURPOSE_LABEL_MAX} disabled={saving}
        placeholder={t("folders.purposeOtherLabelPlaceholder")} aria-label={t("folders.purposeOtherLabelPlaceholder")}
        onChange={(event) => setLabel(event.target.value)} onBlur={() => { if (label.trim() !== (folder.purposeLabel ?? "")) void save("other", label); }} />}
      {error && <p role="alert" className={styles.error}>{copy("강의 유형을 저장하지 못했어요. 다시 시도해 주세요.", "Could not save the lecture type. Please try again.")}</p>}
    </>}
  </section>;
}

"use client";

import { Button } from "@/app/component/control/button";
import Image from "next/image";
import { useState } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useOpenReport } from "@/app/_controller/workspace/use-report";
import { REPORT_PARTS, REPORT_REQUEST_MAX, type ReportPart } from "@/app/_model/report/report";
import { useModalDialog } from "@/app/component/dialog/use-modal-dialog";
import { Checkbox } from "@/app/component/control/checkbox";
import { TextArea } from "@/app/component/control/text-area";
import styles from "./create-report-dialog.module.css";

export function CreateReportDialog({ materialId, onClose }: { materialId: string; onClose: () => void }) {
  const { t } = useLanguage();
  const report = useOpenReport();
  const dialog = useModalDialog(report.busy, onClose, "input");
  const [parts, setParts] = useState<readonly ReportPart[]>(REPORT_PARTS);
  const [request, setRequest] = useState("");
  const all = parts.length === REPORT_PARTS.length;
  return <dialog {...dialog} className={styles.root} aria-labelledby="create-report-title">
    <form onSubmit={(event) => { event.preventDefault(); if (parts.length && !report.busy) void report.open(materialId, { parts, request: request.trim() }); }}>
      <h2 id="create-report-title"><span><Image src="/assets/design/report-sparkle.svg" alt="" width={20} height={20} /></span>{t("insight.createReport")}</h2>
      <fieldset disabled={report.busy}>
        <legend>{t("insight.reportParts")} <b aria-hidden="true">*</b></legend>
        <Checkbox checked={all} indeterminate={!all && parts.length > 0} onChange={() => setParts(all ? [] : REPORT_PARTS)}>
          {t("insight.reportSelectAll")}
        </Checkbox>
        {REPORT_PARTS.map((part) => <Checkbox key={part} checked={parts.includes(part)}
          onChange={(event) => setParts(event.target.checked ? [...parts, part] : parts.filter((item) => item !== part))}>
          {t(part === "questions" ? "insight.part.questions" : `insight.detail.${part}`)}
        </Checkbox>)}
      </fieldset>
      <label className={styles.prompt}>{t("insight.reportRequest")}<TextArea maxLength={REPORT_REQUEST_MAX} value={request}
        placeholder={t("insight.reportPlaceholder")} disabled={report.busy} onChange={(event) => setRequest(event.target.value)} /></label>
      {report.error && <p role="alert">{report.error}</p>}
      <footer><Button variant="gray" disabled={report.busy} onClick={onClose}>{t("common.cancel")}</Button>
        <Button type="submit" disabled={report.busy || !parts.length}>{t(report.busy ? "insight.reportCreating" : "insight.createReport")}</Button></footer>
    </form>
  </dialog>;
}

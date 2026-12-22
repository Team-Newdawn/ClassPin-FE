"use client";

import { Button } from "@/app/component/control/button";
import { QRCodeSVG } from "qrcode.react";
import { Check } from "@/app/component/icon/icons";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { trapDialogFocus } from "@/app/component/dialog/dialog-focus";
import styles from "./share-dialog.module.css";

type ShareDialogProps = {
  code: string;
  joinUrl: string;
  copied: boolean;
  onCopy: () => void;
  onClose: () => void;
  onShowOnPresentation?: () => void;
};

/** Figma 329:65844. 청중 참여 QR 모달. */
export function ShareDialog({ code, joinUrl, copied, onCopy, onClose, onShowOnPresentation }: ShareDialogProps) {
  const { t } = useLanguage();
  const bareUrl = joinUrl.replace(/^https?:\/\//, "");
  return <div className={styles.backdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className={styles.root} role="dialog" aria-modal="true" aria-labelledby="share-title" aria-describedby="share-description" onKeyDown={(event) => { trapDialogFocus(event); if (event.key === "Escape") onClose(); }}>
      <header className={styles.head}>
        <h2 id="share-title">{t("session.joinQrTitle")}</h2>
        <p id="share-description">{t("session.joinQrDescription")}</p>
      </header>
      <div className={styles.qr}>
        <QRCodeSVG value={joinUrl} size={183} bgColor="transparent" fgColor="currentColor" />
        <div className={styles.code}><span>{bareUrl.split("/")[0]}</span><b aria-label={`${t("session.joinCode")} ${code}`}>{code}</b></div>
      </div>
      <div className={styles.link}>
        <span>{bareUrl}</span>
        <button type="button" className={styles.copy} onClick={onCopy}>{copied ? <><Check aria-hidden="true" />{t("session.copied")}</> : t("session.copyLink")}</button>
      </div>
      <div className={styles.actions}>
        {onShowOnPresentation && <Button variant="gray" className={styles.show} onClick={onShowOnPresentation}>{t("session.showQrOnPresentation")}</Button>}
        <Button variant="gray" className={styles.close} autoFocus onClick={onClose}>{t("common.close")}</Button>
      </div>
    </section>
  </div>;
}

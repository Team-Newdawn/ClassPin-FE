"use client";

import { Button, buttonClass } from "@/app/component/control/button";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { PinLogo } from "@/app/component/icon/pin-logo";
import { qrJoinPath } from "@/app/_model/lecture/qr-join-path";
import styles from "./participation-status.module.css";

export function ParticipationHeader() {
  const { locale, setLocale, t } = useLanguage();
  return <header className={styles.header}>
    <PinLogo href="/" />
    <button className={styles.language} type="button"
      aria-label={locale === "ko" ? t("language.en") : t("language.ko")}
      onClick={() => setLocale(locale === "ko" ? "en" : "ko")}>
      <Image src="/assets/design/join/status-language.svg" alt="" width={24} height={24} />
    </button>
  </header>;
}

export function ParticipationStatus({ missing, finalHref }: { missing?: boolean; finalHref?: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function scan(photo: File) {
    setReading(true);
    setFailed(false);
    const source = URL.createObjectURL(photo);
    try {
      const image = new window.Image();
      image.src = source;
      await image.decode();
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error();
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      const { default: decode } = await import("jsqr");
      const result = decode(pixels.data, canvas.width, canvas.height);
      const path = result && qrJoinPath(result.data, location.origin);
      if (!path) throw new Error();
      if (path === location.pathname) location.reload();
      else router.push(path);
    } catch {
      setFailed(true);
    } finally {
      URL.revokeObjectURL(source);
      setReading(false);
    }
  }

  return <main className={styles.notice}>
    <ParticipationHeader />
    <section>
      <h1>{t(missing ? "student.sessionNotFound" : "student.sessionEndedTitle")}</h1>
      <p>{t(missing ? "student.checkLink" : "student.sessionEndedDescription")}</p>
      <div className={styles.actions}>
        <Link className={buttonClass({ variant: "white" })} href="/">{t("experience.home")}</Link>
        <Button loading={reading} onClick={() => fileInput.current?.click()}>{t("student.rescan")}</Button>
      </div>
      <input ref={fileInput} type="file" hidden accept="image/*" capture="environment" onChange={event => {
        const photo = event.target.files?.[0];
        event.target.value = "";
        if (photo) void scan(photo);
      }} />
      {failed && <p role="alert">{t("student.rescanFailed")}</p>}
      {finalHref && <Link className={styles.survey} href={finalHref}>{t("experience.title")}</Link>}
    </section>
  </main>;
}

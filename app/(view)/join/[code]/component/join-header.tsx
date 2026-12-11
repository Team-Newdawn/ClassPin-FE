"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check } from "@/app/component/icon/icons";
import { ShareDialog } from "@/app/component/dialog/share-dialog";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useLiveElapsed } from "@/app/_controller/live/use-live-audience";
import type { ClassSession } from "@/app/_model/core/types";
import styles from "./join-header.module.css";

const ICON = "/assets/design/join";

/** 참여자 화면 상단 헤더 (Figma 329:70419, 메뉴 329:70468): LIVE·경과 시간·참여 인원, 강의 제목, 공유와 더보기 메뉴.
 * `code` 는 참여자가 들어온 접속 코드다. 폴더 코드로 들어왔으면 공유 링크도 폴더 코드를 쓴다(LRR-030). */
export function JoinHeader({ session, code, finalHref, audienceCount }: { session: Pick<ClassSession, "title" | "startedAt">; code: string; finalHref: string; audienceCount?: number }) {
  const { locale, setLocale, t } = useLanguage();
  const menu = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const elapsed = useLiveElapsed(session.startedAt, true);
  const joinUrl = () => `${location.origin}/join/${encodeURIComponent(code)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl());
    } catch (error) {
      console.error("Join link copy failed", error);
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };
  const share = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: session.title, url: joinUrl() });
    } catch (error) {
      if ((error as Error).name !== "AbortError") console.error("Join link share failed", error);
    }
  };
  const pickLanguage = (next: "ko" | "en") => {
    setLocale(next);
    menu.current?.hidePopover();
  };
  const openQr = () => {
    menu.current?.hidePopover();
    setQrOpen(true);
  };
  const shareLabel = t(copied ? "student.linkCopied" : "student.shareLecture");
  const menuId = "join-header-menu";

  return <header className={styles.header}>
    <div className={styles.info}>
      <span className={styles.pill}><i aria-hidden="true" />{t("session.liveLabel")}
        {elapsed && <time aria-label={t("session.liveElapsed", { time: elapsed })}>{elapsed}</time>}
        {typeof audienceCount === "number" && <span>| {t("student.audienceJoined", { count: audienceCount })}</span>}
      </span>
      <h1 title={session.title}>{session.title}</h1>
    </div>
    <div className={styles.actions}>
      <button type="button" className={styles.tool} aria-label={shareLabel} title={shareLabel} onClick={share}><Image src={`${ICON}/header-share.svg`} width={24} height={24} alt="" /></button>
      <span className="sr-only" role="status">{copied ? t("student.linkCopied") : ""}</span>
      <button
        type="button"
        ref={more}
        className={styles.tool}
        popoverTarget={menuId}
        aria-haspopup="menu"
        aria-label={t("student.moreMenu")}
        title={t("student.moreMenu")}
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const el = menu.current;
          if (el) Object.assign(el.style, { left: `${Math.max(12, Math.min(innerWidth - 188, box.right - 176))}px`, top: `${box.bottom + 4}px` });
        }}
      ><Image src={`${ICON}/header-more.svg`} width={24} height={24} alt="" /></button>
    </div>
    <div id={menuId} ref={menu} popover="auto" role="menu" aria-label={t("student.moreMenu")} className={styles.menu} onToggle={(event) => { if (event.newState === "closed") setLanguageOpen(false); }}>
      {languageOpen ? <>
        <button type="button" role="menuitem" className={styles.row} onClick={() => setLanguageOpen(false)}><Image src={`${ICON}/menu-next.svg`} width={20} height={20} alt="" className={styles.back} />Language</button>
        {(["ko", "en"] as const).map((code) => <button key={code} type="button" role="menuitemradio" aria-checked={locale === code} className={styles.row} onClick={() => pickLanguage(code)}>
          <span>{code === "ko" ? "한국어" : "English"}</span>{locale === code && <Check aria-hidden="true" />}
        </button>)}
      </> : <>
        <button type="button" role="menuitem" className={styles.row} onClick={openQr}><Image src="/assets/design/player/header-qr.svg" width={20} height={20} alt="" /><span>{t("student.showQr")}</span></button>
        <Link role="menuitem" className={styles.row} href={finalHref}><Image src={`${ICON}/menu-leave.svg`} width={20} height={20} alt="" /><span>{t("student.leaveLecture")}</span></Link>
        <button type="button" role="menuitem" aria-haspopup="menu" className={styles.row} onClick={() => setLanguageOpen(true)}><Image src={`${ICON}/menu-language.svg`} width={20} height={20} alt="" /><span>Language</span><Image src={`${ICON}/menu-next.svg`} width={20} height={20} alt="" /></button>
      </>}
    </div>
    {qrOpen && <ShareDialog code={code.toUpperCase()} joinUrl={joinUrl()} copied={copied} onCopy={copy} onClose={() => { setQrOpen(false); more.current?.focus(); }} />}
  </header>;
}

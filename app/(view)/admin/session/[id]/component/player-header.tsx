"use client";

import Image from "next/image";
import Link from "next/link";
import { useId } from "react";
import { lectureRemoteAvailable } from "@/app/_controller/live/use-lecture-remote";
import { useLanguage } from "@/app/_controller/provider/language-context";
import type { TranslationKey } from "@/app/_model/core/i18n";
import { QR_POSITION_LABELS, QR_POSITIONS, QR_SIZES, type QuestionDisplayMode } from "@/app/_model/presentation/presentation-options";
import type { useSessionAdminController } from "../controller";
import { FileSwitcher } from "./file-switcher";
import styles from "./player-header.module.css";
import { uiZoom } from "@/app/component/layout/ui-zoom";

const DISPLAY_MODES: { modes: QuestionDisplayMode[]; label: TranslationKey }[] = [
  { modes: ["off"], label: "session.displayOff" },
  { modes: ["pins"], label: "session.displayPins" },
  { modes: ["questions", "bubbles"], label: "session.displayQuestions" },
];

function Switch({ checked, label, icon, disabled, onClick }: { checked: boolean; label: string; icon?: string; disabled?: boolean; onClick: () => void }) {
  return <button type="button" role="switch" aria-checked={checked} className={styles.row} disabled={disabled} onClick={onClick}>
    {icon && <Image src={icon} width={20} height={20} alt="" />}<span>{label}</span><i className={styles.track} aria-hidden="true" />
  </button>;
}

/** 라이브 플레이어 상단 바: 자료 전환, LIVE 상태, 도구(QR·리모컨·설정), 청중 화면, 강의 시작/종료. */
export function PlayerHeader({ controller: c, onOpenRemote }: { controller: ReturnType<typeof useSessionAdminController>; onOpenRemote: () => void }) {
  const { locale, t } = useLanguage();
  const menuId = useId();
  const { session, presentationOptions: options } = c;
  if (!session) return null;
  const copy = (ko: string, en: string) => locale === "ko" ? ko : en;
  const live = session.status === "live";
  const busy = c.lectureSaving;
  const settings = copy("설정", "Settings");
  const withQuestions = options.questionMode === "questions" || options.questionMode === "bubbles";

  return <header className={styles.header}>
    <div className={styles.left}>
      <Link href={c.folderHref} className={styles.back} aria-label={t("session.backToFolder")} title={t("session.backToFolder")}><Image src="/assets/design/prepare/back.svg" width={24} height={24} alt="" /></Link>
      <div className={styles.switcher}><FileSwitcher session={session} prepare={false} /></div>
      <span className={styles.pill} data-live={live}><i aria-hidden="true" />{t(live ? "session.liveLabel" : "session.notStartedLabel")}{live && c.liveElapsed && <time aria-label={t("session.liveElapsed", { time: c.liveElapsed })}>{c.liveElapsed}</time>}</span>
      {live && <span className={styles.audience}><Image src="/assets/design/participants.svg" width={14} height={14} alt="" />{t("session.audienceCount", { count: c.audienceCount })}</span>}
    </div>
    <div className={styles.right}>
      <div className={styles.tools}>
        <button type="button" className={styles.tool} aria-label={t("session.joinQr")} title={t("session.joinQr")} onClick={c.openShare}><Image src="/assets/design/player/header-qr.svg" width={20} height={20} alt="" /></button>
        {lectureRemoteAvailable && <button type="button" className={styles.tool} aria-haspopup="dialog" aria-label={t("session.remote")} title={t("session.remote")} onClick={onOpenRemote}><Image src="/assets/design/player/header-remote.svg" width={20} height={20} alt="" /></button>}
        <button type="button" className={styles.tool} popoverTarget={menuId} aria-haspopup="dialog" aria-label={settings} title={settings} onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const menu = document.getElementById(menuId), zoom = uiZoom();
          if (menu) Object.assign(menu.style, { left: `${Math.max(12, Math.min(innerWidth / zoom - 268, box.right / zoom - 256))}px`, top: `${box.bottom / zoom + 8}px` });
        }}><Image src="/assets/design/player/header-settings.svg" width={20} height={20} alt="" /></button>
      </div>
      {!live && session.questions.length > 0 && <Link className={styles.button} href={`/admin/session/${session.id}/report`}>{t("report.title")}</Link>}
      <button type="button" className={styles.button} onClick={c.openPresentation} title={t("session.openSlideshow")}>{t("session.openPresentation")}</button>
      {live
        ? <button type="button" className={`${styles.button} ${styles.stop}`} disabled={busy} onClick={c.toggleStatus}>{t("session.endLecture")}</button>
        : <button type="button" className={`${styles.button} ${styles.start}`} disabled={busy} onClick={c.toggleStatus}><Image src="/assets/design/prepare/play.svg" width={20} height={20} alt="" />{t(busy ? "folders.startingLive" : "session.startLecture")}</button>}
    </div>
    <div id={menuId} popover="auto" role="dialog" aria-label={settings} className={styles.menu}>
      <Switch disabled={busy} checked={session.showPresentationQr} label={copy("QR 표출", "Show QR")} icon="/assets/design/player/menu-qr.svg" onClick={() => c.changePresentationQrPlacement(session.showPresentationQr ? "hidden" : options.qrPosition)} />
      <div role="radiogroup" aria-label={t("session.qrSize")} className={styles.group}>
        {QR_SIZES.map(({ size, label }) => <label key={size} className={styles.row}>
          <input type="radio" name={`${menuId}-qr-size`} checked={options.qrSize === size} disabled={busy} onChange={() => c.changePresentationOptions({ qrSize: size })} /><span>{copy(`QR 사이즈 ${label}`, `QR size ${label}`)}</span>
        </label>)}
      </div>
      <div className={styles.choice} role="group" aria-label={t("session.qrPosition")}>
        <b>{t("session.qrPosition")}</b>
        <div data-cols="3">{QR_POSITIONS.map((position) => <button key={position} type="button" disabled={busy} aria-pressed={session.showPresentationQr && options.qrPosition === position} onClick={() => c.changePresentationQrPlacement(position)}>{t(QR_POSITION_LABELS[position])}</button>)}</div>
      </div>
      <Switch disabled={busy} checked={options.qrEditable} label={t("session.qrEditable")} onClick={() => c.changePresentationOptions({ qrEditable: !options.qrEditable })} />
      <hr />
      <div className={styles.choice} role="group" aria-label={t("session.questionDisplay")}>
        <b>{t("session.questionDisplay")}</b>
        <div>{DISPLAY_MODES.map(({ modes, label }) => <button key={label} type="button" disabled={busy} aria-pressed={modes.includes(options.questionMode)} onClick={() => c.changeQuestionDisplayMode(modes[0])}>{t(label)}</button>)}</div>
      </div>
      <Switch checked={options.questionMode === "bubbles"} disabled={busy || !withQuestions} label={copy("버블 애니메이션", "Bubble animation")} onClick={() => c.changeQuestionDisplayMode(options.questionMode === "bubbles" ? "questions" : "bubbles")} />
      <Switch disabled={busy} checked={session.showQuestionPins} label={copy("질문 핀 공개", "Show question PINs")} onClick={c.toggleQuestionPins} />
      <hr />
      <div className={styles.group}>
        <Switch disabled={busy} checked={session.allowQuestionReactions} label={copy("공감 허용", "Allow empathy")} onClick={() => c.toggleReactionAllowed("allowQuestionReactions")} />
        <Switch disabled={busy} checked={session.allowEmojiReactions} label={copy("이모지 반응", "Emoji reactions")} onClick={() => c.toggleReactionAllowed("allowEmojiReactions")} />
      </div>
    </div>
  </header>;
}

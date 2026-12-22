"use client";

import { Button, buttonClass } from "@/app/component/control/button";
import { IconButton } from "@/app/component/control/icon-button";
import Image from "next/image";
import { DesignIcon } from "@/app/component/icon/design-icon";
import Link from "next/link";
import { useId } from "react";
import { lectureRemoteAvailable } from "@/app/_controller/live/use-lecture-remote";
import { useLanguage } from "@/app/_controller/provider/language-context";
import type { TranslationKey } from "@/app/_model/core/i18n";
import { QR_POSITION_LABELS, QR_POSITIONS, QR_SIZES, type QuestionDisplayMode } from "@/app/_model/presentation/presentation-options";
import type { useSessionAdminController } from "../controller";
import { FileSwitcher } from "./file-switcher";
import { Switch } from "@/app/component/control/switch";
import { Radio } from "@/app/component/control/radio";
import { Tag } from "@/app/component/indicator/tag";
import { LiveBadge } from "@/app/component/indicator/live-badge";
import styles from "./player-header.module.css";
import { uiZoom } from "@/app/component/layout/ui-zoom";

const DISPLAY_MODES: { modes: QuestionDisplayMode[]; label: TranslationKey }[] = [
  { modes: ["off"], label: "session.displayOff" },
  { modes: ["pins"], label: "session.displayPins" },
  { modes: ["questions", "bubbles"], label: "session.displayQuestions" },
];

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
      <Link href={c.folderHref} className={styles.back} aria-label={t("session.backToFolder")} title={t("session.backToFolder")}><DesignIcon name="back" /></Link>
      <div className={styles.switcher}><FileSwitcher session={session} prepare={false} /></div>
      {live ? <LiveBadge elapsed={c.liveElapsed} audienceCount={c.audienceCount} /> : <Tag tone="neutral" dot>{t("session.notStartedLabel")}</Tag>}
    </div>
    <div className={styles.right}>
      <div className={styles.tools}>
        <IconButton round size="s" variant="fill" aria-label={t("session.joinQr")} title={t("session.joinQr")} onClick={c.openShare}><DesignIcon name="qr" size={20} /></IconButton>
        {lectureRemoteAvailable && <IconButton round size="s" variant="fill" aria-haspopup="dialog" aria-label={t("session.remote")} title={t("session.remote")} onClick={onOpenRemote}><DesignIcon name="remote" size={20} /></IconButton>}
        <IconButton round size="s" variant="fill" popoverTarget={menuId} aria-haspopup="dialog" aria-label={settings} title={settings} onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const menu = document.getElementById(menuId), zoom = uiZoom();
          if (menu) Object.assign(menu.style, { left: `${Math.max(12, Math.min(innerWidth / zoom - 268, box.right / zoom - 256))}px`, top: `${box.bottom / zoom + 8}px` });
        }}><DesignIcon name="settings" size={20} /></IconButton>
      </div>
      {!live && session.questions.length > 0 && <Link className={buttonClass({ variant: "gray" })} href={`/admin/session/${session.id}/report`}>{t("report.title")}</Link>}
      <Button variant="gray" onClick={c.openPresentation} title={t("session.openSlideshow")}>{t("session.openPresentation")}</Button>
      {live
        ? <Button variant="red" disabled={busy} onClick={c.toggleStatus}>{t("session.endLecture")}</Button>
        : <Button disabled={busy} onClick={c.toggleStatus}><Image src="/assets/design/prepare/play.svg" width={20} height={20} alt="" />{t(busy ? "folders.startingLive" : "session.startLecture")}</Button>}
    </div>
    <div id={menuId} popover="auto" role="dialog" aria-label={settings} className={styles.menu}>
      <Switch className={styles.row} disabled={busy} checked={session.showPresentationQr} onChange={(enabled) => c.changePresentationQrPlacement(enabled ? options.qrPosition : "hidden")}><DesignIcon name="qr" size={20} /><span>{copy("QR 표출", "Show QR")}</span></Switch>
      <div role="radiogroup" aria-label={t("session.qrSize")} className={styles.group}>
        {QR_SIZES.map(({ size, label }) => <label key={size} className={styles.row}>
          <Radio name={`${menuId}-qr-size`} checked={options.qrSize === size} disabled={busy} onChange={() => c.changePresentationOptions({ qrSize: size })} /><span>{copy(`QR 사이즈 ${label}`, `QR size ${label}`)}</span>
        </label>)}
      </div>
      <div className={styles.choice} role="group" aria-label={t("session.qrPosition")}>
        <b>{t("session.qrPosition")}</b>
        <div data-cols="3">{QR_POSITIONS.map((position) => <button key={position} type="button" disabled={busy} aria-pressed={session.showPresentationQr && options.qrPosition === position} onClick={() => c.changePresentationQrPlacement(position)}>{t(QR_POSITION_LABELS[position])}</button>)}</div>
      </div>
      <Switch className={styles.row} disabled={busy} checked={options.qrEditable} onChange={(qrEditable) => c.changePresentationOptions({ qrEditable })}><span>{t("session.qrEditable")}</span></Switch>
      <hr />
      <div className={styles.choice} role="group" aria-label={t("session.questionDisplay")}>
        <b>{t("session.questionDisplay")}</b>
        <div>{DISPLAY_MODES.map(({ modes, label }) => <button key={label} type="button" disabled={busy} aria-pressed={modes.includes(options.questionMode)} onClick={() => c.changeQuestionDisplayMode(modes[0])}>{t(label)}</button>)}</div>
      </div>
      <Switch className={styles.row} checked={options.questionMode === "bubbles"} disabled={busy || !withQuestions} onChange={(enabled) => c.changeQuestionDisplayMode(enabled ? "bubbles" : "questions")}><span>{copy("버블 애니메이션", "Bubble animation")}</span></Switch>
      <Switch className={styles.row} disabled={busy} checked={session.showQuestionPins} onChange={c.toggleQuestionPins}><span>{copy("질문 핀 공개", "Show question PINs")}</span></Switch>
      <hr />
      <div className={styles.group}>
        <Switch className={styles.row} disabled={busy} checked={session.allowQuestionReactions} onChange={() => c.toggleReactionAllowed("allowQuestionReactions")}><span>{copy("공감 허용", "Allow empathy")}</span></Switch>
        <Switch className={styles.row} disabled={busy} checked={session.allowEmojiReactions} onChange={() => c.toggleReactionAllowed("allowEmojiReactions")}><span>{copy("이모지 반응", "Emoji reactions")}</span></Switch>
      </div>
    </div>
  </header>;
}

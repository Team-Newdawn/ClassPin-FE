"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { timeAgo } from "@/app/_model/core/i18n";
import type { ClassSession } from "@/app/_model/core/types";
import { ActionMenu, closeActionMenu } from "@/app/component/control/action-menu";
import { Button, buttonClass } from "@/app/component/control/button";
import { DesignIcon } from "@/app/component/icon/design-icon";
import { FileThumbnail } from "@/app/component/slide/file-thumbnail";
import { BottomSheet } from "@/app/component/dialog/bottom-sheet";
import menuStyles from "@/app/component/navigation/menu.module.css";
import { Tag } from "@/app/component/indicator/tag";
import { PinnedIcon } from "@/app/component/indicator/pinned-icon";
import styles from "./folder-material-card.module.css";

export function FolderMaterialCard({ session, view, pinned, moving, onPin, onMove, onDelete, onStart }: {
  session: ClassSession;
  view: "grid" | "list";
  pinned: boolean;
  moving: boolean;
  onPin: () => void;
  onMove: () => void;
  onDelete: () => void;
  onStart: () => void;
}) {
  const { t, locale } = useLanguage();
  const Root = view === "list" ? "tr" : "article";
  const Cell = view === "list" ? "td" : "div";
  const prepareHref = `/admin/session/${session.id}?mode=prepare`;
  const updated = <time className={styles.updated} dateTime={session.createdAt}>{timeAgo(locale, session.createdAt)}</time>;
  const pinButton = (
    <button type="button" className={styles.pinButton} aria-pressed={pinned} aria-label={t(pinned ? "folders.unpin" : "folders.pin")} title={t(pinned ? "folders.unpin" : "folders.pin")} onClick={onPin}>
      <PinnedIcon selected={pinned} size={20} />
    </button>
  );
  const sheet = useRef<HTMLDialogElement>(null);
  function dismiss(trigger: HTMLElement) {
    sheet.current?.close();
    closeActionMenu(trigger);
  }
  const menuActions = <>
    <button type="button" onClick={(event) => { dismiss(event.currentTarget); onMove(); }}><Image src="/assets/design/folder/move.svg" alt="" width={20} height={20} />{t("folders.moveTo")}</button>
    <button type="button" aria-pressed={pinned} onClick={(event) => { dismiss(event.currentTarget); onPin(); }}><PinnedIcon selected={pinned} size={20} />{t(pinned ? "folders.unpin" : "folders.pin")}</button>
    <hr />
    <button type="button" data-danger onClick={(event) => { dismiss(event.currentTarget); onDelete(); }}><Image src="/assets/design/folder/trash.svg" alt="" width={20} height={20} />{t("materials.delete")}</button>
  </>;
  const dots = <Image src="/assets/design/folder-card/dots-gray-mobile.svg" alt="" width={20} height={20} />;
  const menu = (<>
    <ActionMenu name="material-card-actions" className={styles.menu} triggerClassName={styles.menuTrigger} panelClassName={styles.popover}
      label={t("materials.menu", { title: session.title })} trigger={view === "grid" ? <DesignIcon name="dots" /> : dots} disabled={moving} busy={moving} floating={view === "list"}>
      {menuActions}
    </ActionMenu>
    <button type="button" className={styles.sheetTrigger} aria-label={t("materials.menu", { title: session.title })} disabled={moving} aria-haspopup="dialog" onClick={() => sheet.current?.showModal()}>
      {dots}
    </button>
    <BottomSheet ref={sheet} className={menuStyles.rows} label={t("materials.menu", { title: session.title })}>
      {menuActions}
    </BottomSheet>
  </>);
  const live = session.status === "live";
  const playLabel = t(live ? "folders.openSlides" : "folders.startLive");
  const actions = (
    <div className={styles.controls}>
      <Link className={buttonClass({ variant: "white", className: styles.enter })} href={prepareHref}><span className={styles.fullRoom}>{t("materials.enterRoom")}</span>{view === "list" && <span className={styles.shortRoom}>{t("materials.room")}</span>}</Link>
      <Button className={styles.play} aria-label={playLabel} title={playLabel} onClick={onStart}><Image src="/assets/design/folder/play.svg" alt="" width={20} height={20} /></Button>
    </div>
  );

  return (
    <Root className={`${styles.root} ${styles[view]}`} data-live={live || undefined}>
      {view === "grid" && session.slides[0]?.imageUrl && (
        <div className={styles.tint} aria-hidden="true">
          <Image src={session.slides[0].imageUrl} unoptimized width={284} height={159} alt="" />
        </div>
      )}
      <Cell className={styles.material}>
        <Link className={styles.link} href={prepareHref} aria-label={t("folders.selectMaterial", { title: session.title })}>
          <FileThumbnail className={styles.thumb} slide={session.slides[0]} />
          <span className={styles.body}>
            {view === "list" && pinned && <PinnedIcon className={styles.listPin} selected size={14} alt={t("folders.pin")} />}
            <b className={styles.title} title={session.title}>{session.title}</b>
            <span className={styles.stats}><span>{t("materials.stats", { slides: session.slides.length, questions: session.questions.length })}</span>{updated}</span>
          </span>
          {live && <Tag className={styles.live} size="small" tone="danger" dot>{t("session.liveLabel")}</Tag>}
        </Link>
      </Cell>
      {view === "list" ? (
        <>
          <td>{pinButton}</td>
          <td>{session.slides.length}</td>
          <td>{session.questions.length}</td>
          <td>{updated}</td>
          <td className={styles.actions}>{actions}</td>
          <td className={styles.menuCell}>{menu}</td>
        </>
      ) : (
        <>
          <div className={styles.corner}>{pinButton}{menu}</div>
          <div className={styles.actions}>{actions}</div>
        </>
      )}
    </Root>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { timeAgo } from "@/app/_model/core/i18n";
import type { ClassSession } from "@/app/_model/core/types";
import { ActionMenu, closeActionMenu } from "@/app/component/control/action-menu";
import { SlideCanvas } from "@/app/component/slide/slide-canvas";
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
    <button type="button" className={styles.pinButton} aria-pressed={pinned} aria-label={t(pinned ? "folders.unpin" : "folders.pin")} onClick={onPin}>
      <Image src={`/assets/design/dashboard/pin-${pinned ? "filled" : "outline"}.svg`} alt="" width={20} height={20} />
    </button>
  );
  const menu = (
    <ActionMenu name="material-card-actions" className={styles.menu} triggerClassName={styles.menuTrigger} panelClassName={styles.popover}
      label={t("materials.menu", { title: session.title })} disabled={moving} busy={moving} floating={view === "list"}>
      <button type="button" onClick={(event) => { closeActionMenu(event.currentTarget); onMove(); }}><Image src="/assets/design/folder/move.svg" alt="" width={20} height={20} />{t("folders.moveTo")}</button>
      <button type="button" aria-pressed={pinned} onClick={(event) => { closeActionMenu(event.currentTarget); onPin(); }}><Image src="/assets/design/dashboard/pin-outline.svg" alt="" width={20} height={20} />{t(pinned ? "folders.unpin" : "folders.pin")}</button>
      <hr />
      <button type="button" className={styles.destructive} onClick={(event) => { closeActionMenu(event.currentTarget); onDelete(); }}><Image src="/assets/design/folder/trash.svg" alt="" width={20} height={20} />{t("materials.delete")}</button>
    </ActionMenu>
  );
  const live = session.status === "live";
  const playLabel = t(live ? "folders.openSlides" : "folders.startLive");
  const actions = (
    <div className={styles.controls}>
      <Link className={styles.enter} href={prepareHref}>{t("materials.enterRoom")}</Link>
      <button type="button" className={styles.play} aria-label={playLabel} title={playLabel} onClick={onStart}><Image src="/assets/design/folder/play.svg" alt="" width={20} height={20} /></button>
    </div>
  );

  return (
    <Root className={`${styles.root} ${styles[view]}`}>
      <Cell className={styles.material}>
        <Link className={styles.link} href={prepareHref} aria-label={t("folders.selectMaterial", { title: session.title })}>
          <span className={styles.thumb}>{session.slides[0] && <SlideCanvas slide={session.slides[0]} compact />}</span>
          <span className={styles.body}>
            <b className={styles.title} title={session.title}>{session.title}</b>
            {view === "grid" && <span className={styles.stats}><span>{t("materials.stats", { slides: session.slides.length, questions: session.questions.length })}</span>{updated}</span>}
          </span>
          {live && <span className={styles.live}><i aria-hidden="true" />{t("session.liveLabel")}</span>}
        </Link>
      </Cell>
      {view === "list" ? (
        <>
          <td className={styles.pinCell}>{pinButton}</td>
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

"use client";

import { DesignIcon } from "@/app/component/icon/design-icon";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useSessions } from "@/app/_controller/provider/session-store";
import type { ClassSession } from "@/app/_model/core/types";
import menuStyles from "@/app/component/navigation/menu.module.css";
import styles from "./file-switcher.module.css";

/**
 * 강의 준비 헤더의 자료 전환 드롭다운. 같은 폴더의 자료를 최신순으로 보여 준다.
 * 자료를 고르면 화면만 옮긴다. 강의 상태는 자료마다 따로라서 어느 강의도 시작하거나 끝내지 않는다.
 * 플레이어에서는 새로 열린 자료가 폴더의 보여 주는 강의가 되어 발표 화면과 청중이 따라온다(LRR-033).
 */
export function FileSwitcher({ session, prepare = true, mobile }: { session: ClassSession; prepare?: boolean; mobile?: "compact" | "live" }) {
  const { t } = useLanguage();
  const { sessions } = useSessions();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const items = useMemo(
    () => sessions.filter((s) => s.folderId === session.folderId).sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)),
    [sessions, session.folderId],
  );

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const close = (restoreFocus: boolean) => { setOpen(false); if (restoreFocus) triggerRef.current?.focus(); };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) { e.stopPropagation(); close(true); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    if (!open) { setOpen(true); return; }
    const links = Array.from(rootRef.current?.querySelectorAll<HTMLElement>("[data-switch-item]") ?? []);
    if (!links.length) return;
    const at = links.indexOf(document.activeElement as HTMLElement);
    const step = e.key === "ArrowDown" ? 1 : -1;
    links[at < 0 ? (step > 0 ? 0 : links.length - 1) : (at + step + links.length) % links.length].focus();
  };

  return (
    <div ref={rootRef} className={styles.root} data-mobile={mobile} onKeyDown={onKeyDown}>
      <button ref={triggerRef} type="button" className={styles.trigger} aria-haspopup="true" aria-expanded={open} aria-controls={open ? listId : undefined} aria-label={`${t("session.switchFile")}: ${session.title}`} onClick={() => setOpen((v) => !v)}>
        <span className={styles.title}>{session.title}</span>
        <DesignIcon name="chevron" size={16} className={styles.chevron} data-open={open} />
      </button>
      {open && (
        <ul id={listId} className={styles.menu} aria-label={t("session.switchFile")}>
          {items.map((s) => {
            const current = s.id === session.id;
            return (
              <li key={s.id}>
                <Link data-switch-item href={`/admin/session/${s.id}${prepare ? "?mode=prepare" : ""}`} className={menuStyles.item} aria-current={current ? "page" : undefined} onClick={() => close(false)}>
                  <DesignIcon name="file" size={20} />
                  <span className={menuStyles.label}>{s.title}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

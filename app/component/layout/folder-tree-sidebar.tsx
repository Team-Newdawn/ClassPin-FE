"use client";

import Image from "next/image";
import { DesignIcon } from "@/app/component/icon/design-icon";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { useSessions } from "@/app/_controller/provider/session-store";
import { PinLogo } from "@/app/component/icon/pin-logo";
import { ActionMenu, closeActionMenu } from "@/app/component/control/action-menu";
import { LanguageSwitcher } from "@/app/component/control/language-switcher";
import { WorkspaceAccount } from "@/app/component/layout/workspace-header";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { FolderIcon } from "@/app/component/icon/folder-icon";
import type { ClassFolder, ClassSession } from "@/app/_model/core/types";
import styles from "./folder-tree-sidebar.module.css";

const NAV = [
  { href: "/admin/dashboard", icon: "home", label: "nav.home" },
  { href: "/admin/insights", icon: "analysis", label: "nav.insights" },
] as const;

export function FolderTreeSidebar({ folders, open, activeFolderId, onToggle, mobileNav = false }: {
  folders: ClassFolder[];
  open: boolean;
  mobileNav?: boolean;
  activeFolderId?: string | null;
  onToggle: () => void;
}) {
  const { t } = useLanguage();
  const { sessions } = useSessions();
  const pathname = usePathname();
  const currentNav = /^\/admin\/(insights|reports)(\/|$)/.test(pathname) ? "/admin/insights"
    : pathname.startsWith("/admin/folders/") ? "/admin/dashboard" : pathname;
  const [expanded, setExpanded] = useState(() => new Set(activeFolderId ? [activeFolderId] : []));
  const byFolder = useMemo(() => {
    const map = new Map<string | null, ClassSession[]>();
    for (const session of sessions) {
      const list = map.get(session.folderId);
      if (list) list.push(session); else map.set(session.folderId, [session]);
    }
    return map;
  }, [sessions]);
  const toggleFolder = (id: string) => setExpanded((prev) => {
    const next = new Set(prev);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  return <aside className={`${styles.root} ${mobileNav ? styles.mobileNav : ""} ${open ? "" : styles.collapsed}`} aria-label={t("folders.myFolders")}>
    <div className={styles.brand}>
      <PinLogo href="/admin/dashboard" />
      <button type="button" onClick={onToggle} title={t(open ? "session.collapseFolders" : "session.expandFolders")} aria-expanded={open} aria-label={t(open ? "session.collapseFolders" : "session.expandFolders")}>
        {open ? <DesignIcon name="collapse" size={20} /> : <DesignIcon name="expand" size={20} />}
      </button>
    </div>
    <nav className={styles.nav}>
      {NAV.map(({ href, icon, label }) => <Link key={href} href={href} aria-label={t(label)} title={t(label)} aria-current={currentNav === href ? "page" : undefined}>
        {currentNav === href
          ? <Image src={icon === "home" ? "/assets/design/dashboard/home.svg" : "/assets/design/dashboard/mobile-analysis-active.svg"} alt="" width={20} height={20} />
          : <DesignIcon name={icon} size={20} />}<span className={styles.label}>{t(label)}</span>
      </Link>)}
    </nav>
    <section className={styles.folders} aria-label={t("folders.lectureFolders")}>
      <h2>{t("folders.lectureFolders")}</h2>
      <ul>
        {folders.map((folder) => {
          const materials = byFolder.get(folder.id) ?? [];
          const isOpen = expanded.has(folder.id);
          return <li key={folder.id}>
            <div className={styles.row}>
              <button type="button" aria-expanded={isOpen} aria-label={t("folders.toggleMaterials", { name: folder.name })} onClick={() => toggleFolder(folder.id)}>
                <DesignIcon name={isOpen ? "down" : "next"} size={14} />
              </button>
              <Link href={`/admin/folders/${folder.id}`} title={folder.name} aria-label={t("folders.openFolder", { name: folder.name })} aria-current={folder.id === activeFolderId ? "page" : undefined}>
                <FolderIcon colorIndex={folder.colorIndex} size={12} />
                <span className={styles.name}>{folder.name}</span>
                <small>{materials.length}</small>
              </Link>
            </div>
            {isOpen && materials.length > 0 && <ul className={styles.materials}>
              {materials.map((session) => <li key={session.id}><Link href={`/admin/session/${session.id}`} title={session.title}>{session.title}</Link></li>)}
            </ul>}
          </li>;
        })}
      </ul>
    </section>
    <div className={styles.footer}>
      <div className={styles.language}>
        <DesignIcon name="language" size={20} />
        <span>{t("language.label")}</span>
        <LanguageSwitcher />
      </div>
      <ActionMenu name="sidebar-language" label={t("language.label")} className={styles.compactLanguage}
        triggerClassName={styles.globe} panelClassName={styles.popup}
        trigger={<DesignIcon name="language" size={20} />}>
        <LanguageSwitcher onSelect={closeActionMenu} />
      </ActionMenu>
      <WorkspaceAccount sidebar />
    </div>
  </aside>;
}

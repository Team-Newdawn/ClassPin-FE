"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { useSessions } from "@/app/_controller/provider/session-store";
import { PanelLeftOpen } from "@/app/component/icon/icons";
import { PinLogo } from "@/app/component/icon/pin-logo";
import { LanguageSwitcher } from "@/app/component/control/language-switcher";
import { WorkspaceAccount } from "@/app/component/layout/workspace-header";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { folderColorStyle, type ClassFolder, type ClassSession } from "@/app/_model/core/types";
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
      <button type="button" onClick={onToggle} aria-expanded={open} aria-label={t(open ? "session.collapseFolders" : "session.expandFolders")}>
        {open ? <Image src="/assets/design/dashboard/collapse.svg" alt="" width={20} height={18} /> : <PanelLeftOpen />}
      </button>
    </div>
    <nav className={styles.nav}>
      {NAV.map(({ href, icon, label }) => <Link key={href} href={href} aria-current={currentNav === href ? "page" : undefined}>
        <Image src={`/assets/design/dashboard/${icon}.svg`} alt="" width={20} height={20} /><span className={styles.label}>{t(label)}</span>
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
                <Image src={`/assets/design/dashboard/tree-${isOpen ? "down" : "next"}.svg`} alt="" width={14} height={14} />
              </button>
              <Link href={`/admin/folders/${folder.id}`} title={folder.name} aria-label={t("folders.openFolder", { name: folder.name })} aria-current={folder.id === activeFolderId ? "page" : undefined}>
                <span className={styles.glyph} style={folderColorStyle(folder.colorIndex)} aria-hidden="true" />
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
        <Image src="/assets/design/dashboard/language.svg" alt="" width={20} height={20} />
        <span>{t("language.label")}</span>
        <LanguageSwitcher />
      </div>
      <WorkspaceAccount className="folder-tree-account" />
    </div>
  </aside>;
}

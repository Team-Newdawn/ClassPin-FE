"use client";

import Image from "next/image";
import { useAuth } from "@/app/_controller/provider/auth-context";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { LanguageSwitcher } from "@/app/component/control/language-switcher";
import { PinLogo } from "@/app/component/icon/pin-logo";
import styles from "./workspace-header.module.css";

export function WorkspaceAccount({ className = "" }: { className?: string }) {
  const { t } = useLanguage();
  const { configured, profile, signOut } = useAuth();
  const name = profile?.displayName ?? profile?.email ?? t("nav.myWorkspace");

  return (
    <div className={`workspace-account ${className}`}>
      <span className="avatar">{name.slice(0, 2).toUpperCase()}</span>
      <span className="workspace-account-copy"><b>{name}</b><small>{profile?.email ?? t("nav.personalWorkspace")}</small></span>
      {configured && <button type="button" className="logout-btn" title={t("common.logout")} aria-label={t("common.logout")} onClick={() => void signOut().catch((error) => console.error("Sign out failed", error))}><Image src="/assets/design/dashboard/logout.svg" alt="" width={20} height={20} /></button>}
    </div>
  );
}

export function WorkspaceHeader({ spacer = false }: { spacer?: boolean }) {
  if (spacer) return <div className={`${styles.root} workspace-header`} aria-hidden="true" />;

  return (
    <header className={`${styles.root} workspace-header`}>
      <PinLogo />
      <div className={styles.actions}>
        <LanguageSwitcher />
        <WorkspaceAccount />
      </div>
    </header>
  );
}

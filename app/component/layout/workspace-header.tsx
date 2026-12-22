"use client";

import Image from "next/image";
import { IconButton } from "@/app/component/control/icon-button";
import { Button } from "@/app/component/control/button";
import { WorkspaceAvatar } from "@/app/component/navigation/workspace-avatar";
import { Ellipsis, Settings, X } from "lucide-react";
import { useState } from "react";
import { useSessions } from "@/app/_controller/provider/session-store";
import { localWithdrawal, withdrawAccount } from "@/app/_service/auth/auth-service";
import { useModalDialog } from "@/app/component/dialog/use-modal-dialog";
import { ActionMenu, closeActionMenu } from "@/app/component/control/action-menu";
import { useAuth } from "@/app/_controller/provider/auth-context";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { LanguageSwitcher } from "@/app/component/control/language-switcher";
import { PinLogo } from "@/app/component/icon/pin-logo";
import { Checkbox } from "@/app/component/control/checkbox";
import { ProfileLabel } from "@/app/component/indicator/profile-label";
import styles from "./workspace-header.module.css";

export function WithdrawalDialog({ userId, onClose }: { userId: string; onClose: () => void }) {
  const { t } = useLanguage();
  const { user, isAdmin, withdrawalPending } = useAuth();
  const { forgetAccount } = useSessions();
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Awaited<ReturnType<typeof withdrawAccount>>>(null);
  const enabled = localWithdrawal && user?.id === userId && (isAdmin || withdrawalPending);
  const dialog = useModalDialog(busy, onClose, "footer button");

  async function submit() {
    if (!enabled || !confirmed || busy) return;
    setBusy(true);
    setError(null);
    const failure = await withdrawAccount(userId);
    if (failure) {
      setError(failure);
      setConfirmed(false);
      setBusy(false);
      return;
    }
    forgetAccount(userId);
    try { sessionStorage.setItem("ohpin-withdrawn", "1"); } catch { /* Optional completion notice. */ }
    window.location.replace("/login");
  }

  return (
    <dialog {...dialog} className={styles.withdraw} aria-labelledby="withdraw-title" aria-describedby="withdraw-warning" aria-busy={busy}>
      <header>
        <h2 id="withdraw-title">{t("account.title")}</h2>
        <IconButton round size="s" disabled={busy} onClick={onClose} aria-label={t("common.close")}><X size={20} aria-hidden /></IconButton>
      </header>
      <div className={styles.body}>
        <p className={styles.email}>{user?.email}</p>
        <p id="withdraw-warning">{t("account.warning")}</p>
        <ul>
          <li>{t("account.materials")}</li>
          <li>{t("account.questions")}</li>
          <li>{t("account.reports")}</li>
          <li>{t("account.profile")}</li>
        </ul>
        <Checkbox disabled={!enabled || busy} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)}>{t("account.acknowledge")}</Checkbox>
        {!enabled && <p className={styles.pending}>{t("account.pending")}</p>}
        {error && <p className={styles.pending} role="alert">{t(error)}</p>}
      </div>
      <footer>
        <Button variant="gray" disabled={busy} onClick={onClose}>{t("common.cancel")}</Button>
        <Button variant="red" disabled={!enabled || !confirmed || busy} onClick={submit}>{t(busy ? "account.deleting" : "account.withdraw")}</Button>
      </footer>
    </dialog>
  );
}

export function LegalLinks() {
  const { t } = useLanguage();
  return (["terms", "privacy"] as const).map((page) => (
    <a key={page} href={`https://ohpin-legal.web.app/${page}`} target="_blank" rel="noopener noreferrer">
      <span>{t(`login.${page}`)}</span>
      <small>{t("account.draft")}</small>
      <span className="sr-only">{t("login.newTab")}</span>
    </a>
  ));
}

export function WorkspaceAccount({ sidebar = false, mobile = false }: { sidebar?: boolean; mobile?: boolean }) {
  const { t } = useLanguage();
  const { configured, profile, isAdmin, signOut } = useAuth();
  const [warningOwner, setWarningOwner] = useState<string | null>(null);
  const name = profile?.displayName ?? profile?.email ?? t("nav.myWorkspace");
  const email = profile?.email ?? t("nav.personalWorkspace");

  return <>
    <ActionMenu name="workspace-account" label={t("account.menu")} className={styles.account}
      triggerClassName={`${styles.trigger} ${mobile ? styles.mobile : "workspace-account"} ${sidebar ? "folder-tree-account" : ""}`}
      trigger={mobile ? <Image src="/assets/design/mobile-lecture/settings.svg" width={24} height={24} alt="" /> : <>
        <WorkspaceAvatar name={name} />
        <ProfileLabel className="workspace-account-copy" name={name} secondary={email} />
        {sidebar ? <Settings aria-hidden /> : <Ellipsis aria-hidden />}
      </>}
      panelClassName={`${styles.panel} ${sidebar ? styles.above : ""}`}>
      {mobile && <div className={styles.identity}><ProfileLabel name={name} secondary={email} /><LanguageSwitcher /></div>}
      <LegalLinks />
      {configured && <>
        <hr />
        <button type="button" onClick={(event) => {
          closeActionMenu(event.currentTarget);
          void signOut().catch((error) => console.error("Sign out failed", error));
        }}>{t("common.logout")}</button>
        {isAdmin && profile && <button type="button" data-danger aria-haspopup="dialog" onClick={(event) => {
          closeActionMenu(event.currentTarget);
          setWarningOwner(profile.id);
        }}>{t("account.withdraw")}</button>}
      </>}
    </ActionMenu>
    {isAdmin && warningOwner && warningOwner === profile?.id && <WithdrawalDialog userId={warningOwner} onClose={() => setWarningOwner(null)} />}
  </>;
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

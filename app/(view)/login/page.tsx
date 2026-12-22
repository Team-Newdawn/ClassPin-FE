"use client";

import { Button, buttonClass } from "@/app/component/control/button";
import { Suspense, useState } from "react";
import Link from "next/link";
import { DesignIcon } from "@/app/component/icon/design-icon";
import { PinLogo } from "@/app/component/icon/pin-logo";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { LanguageSwitcher } from "@/app/component/control/language-switcher";
import { LoadingScreen } from "@/app/component/layout/loading-screen";
import { LegalLinks, WithdrawalDialog } from "@/app/component/layout/workspace-header";
import { useLoginController } from "./controller";
import styles from "./page.module.css";

function LoginContent() {
  const { t } = useLanguage();
  const [signup, setSignup] = useState(false);
  const [retryOpen, setRetryOpen] = useState(false);
  const { configured, loading, redirecting, error, startGoogle, deleted, pendingUser } = useLoginController(t("login.startError"));

  return (
    <main className={styles.root} data-desktop-ui>
      <header className={styles.nav}><PinLogo /><LanguageSwitcher /></header>
      <section className={styles.card} aria-labelledby="auth-title">
        <div className={styles.heading}>
          <h1 id="auth-title">{t(signup ? "login.signupTitle" : "login.title")}</h1>
          <p>{t(signup ? "login.signupDescription" : "login.description1")}</p>
        </div>
        <div className={styles.action}>
          {configured ? (
            <button type="button" className={styles.googleButton} onClick={() => void startGoogle()} disabled={loading || redirecting} aria-busy={redirecting}>
              {redirecting ? <span className="spinner dark" aria-hidden="true" /> : <DesignIcon name="google" size={20} />}
              {t(signup ? "login.signupGoogle" : "login.continueGoogle")}
            </button>
          ) : (
            <>
              <p className={styles.demoNote}>{t("login.demoNote")}</p>
              <Link className={buttonClass({ full: true })} href="/admin/dashboard">{t("login.continueDemo")}</Link>
            </>
          )}
          <p className={styles.help}>
            {t("login.googleHelp")} <span className={styles.contact}>{t("login.contact")}</span>
          </p>
        </div>
        {deleted && <p role="status" className={styles.demoNote}>{t("account.deleted")}</p>}
        {pendingUser && <>
          <p role="status" className={styles.demoNote}>{t("account.resume")}</p>
          <Button full variant="white" onClick={() => setRetryOpen(true)}>{t("account.resumeAction")}</Button>
          {retryOpen && <WithdrawalDialog key={pendingUser.id} userId={pendingUser.id} onClose={() => setRetryOpen(false)} />}
        </>}
        {error && <div className={styles.error} role="alert">{error}</div>}
        <div className={styles.terms}><LegalLinks /></div>
        {signup && (
          <div className={styles.onboarding}>
            <h2>{t("login.stepsTitle")}</h2>
            <ol>
              <li>{t("login.stepUpload")}</li>
              <li>{t("login.stepQr")}</li>
              <li>{t("login.stepTeach")}</li>
            </ol>
          </div>
        )}
        <div className={styles.student}>
          <div className={styles.divider}>{t("login.studentTitle")}</div>
          <div className={styles.studentNote}>
            <span className={styles.qrIcon}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/design/auth/qr.svg" alt="" width={34} height={34} />
            </span>
            <p>{t("login.studentNote")}</p>
          </div>
        </div>
        <div className={styles.switchAuth}>
          <span>{t(signup ? "login.existingAccount" : "login.noAccount")}</span>
          <button type="button" onClick={() => setSignup(!signup)}>{t(signup ? "login.backToLogin" : "login.signupGuide")}</button>
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <LoginContent />
    </Suspense>
  );
}

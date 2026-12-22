"use client";

import { Button } from "@/app/component/control/button";
import { Minus, Plus } from "lucide-react";
import { PinLogo } from "@/app/component/icon/pin-logo";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { DIFFICULTIES, SESSION_ROLES, USAGE_PURPOSES } from "@/app/_model/core/onboarding";
import { useOnboardingSurvey } from "./onboarding-controller";
import styles from "./onboarding.module.css";

const TITLES = ["onboarding.roleTitle", "onboarding.purposeTitle", "onboarding.sizeTitle", "onboarding.difficultyTitle"] as const;

/** 신규 강사 온보딩 설문 4문항. 강사 화면 가드가 대상 계정에만 보여 준다. */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const { t } = useLanguage();
  const { step, answers, count, saving, failed, toggle, chooseSize, stepCount, next, skip, startNow } = useOnboardingSurvey(onDone);
  const size = answers.sessionSize;
  // 1/4, 2/4, 4/4는 복수 선택 문항이다.
  const multi = step === 0 ? { key: "sessionRoles" as const, options: SESSION_ROLES.map((code) => [code, t(`onboarding.role.${code}`)]) }
    : step === 1 ? { key: "usagePurposes" as const, options: USAGE_PURPOSES.map((code) => [code, t(`onboarding.purpose.${code}`)]) }
    : step === 3 ? { key: "difficulties" as const, options: DIFFICULTIES.map((code) => [code, t(`onboarding.difficulty.${code}`)]) }
    : null;

  return (
    <main className={styles.root}>
      <header className={styles.logo}><PinLogo /></header>
      <div className={styles.body}>
        <section className={styles.question} data-step={step} aria-labelledby="onboarding-title">
          <div className={styles.heading} aria-live="polite">
            <h1 id="onboarding-title">{t(TITLES[step])}</h1>
            {step === 3 && <p>{t("onboarding.difficultyHint")}</p>}
          </div>
          {multi ? (
            <div className={styles.choices}>
              {multi.options.map(([code, label]) => (
                <button key={code} type="button" className={styles.choice} aria-pressed={(answers[multi.key] as string[]).includes(code)} disabled={saving} onClick={() => toggle(multi.key, code)}>{label}</button>
              ))}
            </div>
          ) : (
            <>
              <div className={styles.stepper}>
                <button type="button" className={styles.adjust} aria-label={t("onboarding.sizeDecrease")} disabled={saving || count <= 10} onClick={() => stepCount(-10)}><Minus aria-hidden="true" />{t("onboarding.sizeCount", { count: 10 })}</button>
                <button type="button" className={styles.choice} aria-pressed={size?.kind === "count"} disabled={saving} onClick={() => chooseSize({ kind: "count", count })}>{t("onboarding.sizeCount", { count })}</button>
                <button type="button" className={styles.adjust} aria-label={t("onboarding.sizeIncrease")} disabled={saving || count >= 290} onClick={() => stepCount(10)}><Plus aria-hidden="true" />{t("onboarding.sizeCount", { count: 10 })}</button>
              </div>
              <div className={styles.choices}>
                <button type="button" className={styles.choice} aria-pressed={size?.kind === "at_least_300"} disabled={saving} onClick={() => chooseSize({ kind: "at_least_300" })}>{t("onboarding.sizeAtLeast300")}</button>
                <button type="button" className={styles.choice} aria-pressed={size?.kind === "undecided"} disabled={saving} onClick={() => chooseSize({ kind: "undecided" })}>{t("onboarding.sizeUndecided")}</button>
              </div>
            </>
          )}
        </section>
        <footer className={styles.footer}>
          <label className={styles.progress}>Step {step + 1}/4<progress value={step + 1} max={4} /></label>
          {failed && <p className={styles.error} role="alert">{t("onboarding.saveError")}</p>}
          <div className={styles.actions}>
            <Button variant="white" disabled={saving} onClick={startNow}>{t("onboarding.startNow")}</Button>
            <Button variant="white" disabled={saving} onClick={skip}>{t("onboarding.skip")}</Button>
            <Button variant="white" disabled={saving} aria-busy={saving} onClick={next}>{t("onboarding.next")}</Button>
          </div>
        </footer>
      </div>
    </main>
  );
}

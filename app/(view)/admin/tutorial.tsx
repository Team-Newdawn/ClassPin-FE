"use client";

import { Button } from "@/app/component/control/button";
import { IconButton } from "@/app/component/control/icon-button";
import { useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { PinLogo } from "@/app/component/icon/pin-logo";
import { useModalDialog } from "@/app/component/dialog/use-modal-dialog";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { PageIndicator } from "@/app/component/navigation/pagination";
import styles from "./tutorial.module.css";

const STEPS = [
  ["tutorial.step1Title", "tutorial.step1Body"],
  ["tutorial.step2Title", "tutorial.step2Body"],
  ["tutorial.step3Title", "tutorial.step3Body"],
  ["tutorial.step4Title", "tutorial.step4Body"],
] as const;

/** OhPin을 소개하는 4장짜리 모달. 홈 화면에서 계정당 한 번 나온다. 어떻게 닫아도 `onClose`가 '본 것'으로 표시한다. */
export function Tutorial({ onClose }: { onClose: () => void }) {
  const { t } = useLanguage();
  const [step, setStep] = useState(0);
  const dialog = useModalDialog(false, onClose, "[data-autofocus]");
  const last = step === STEPS.length - 1;

  return (
    <dialog {...dialog} className={styles.root} aria-labelledby="tutorial-title">
      <div className={styles.slot}>
        <div className={styles.rail}>
          <div>
            <span className={styles.logo}><PinLogo /></span>
            <h2 id="tutorial-title">{t("tutorial.title")}</h2>
          </div>
          <ol>
            {STEPS.map(([title], index) => (
              <li key={title} aria-current={index === step ? "step" : undefined}><span>{`0${index + 1}`}</span>{t(title)}</li>
            ))}
          </ol>
        </div>
        <div className={styles.content}>
          <div className={styles.head}>
            <div aria-live="polite">
              <h3>{t(STEPS[step][0])}</h3>
              <p>{t(STEPS[step][1])}</p>
            </div>
            <IconButton size="s" aria-label={t("common.close")} onClick={onClose}><X aria-hidden="true" /></IconButton>
          </div>
          <div className={styles.shot}>
            {/* 지어낸 강의로 녹화한 화면이다. 누르면 멈추거나 이어진다. '동작 줄이기' 설정이면 첫 장면만 보여 준다. */}
            <video key={step} src={`/assets/design/tutorial/step-${step + 1}.mp4`} poster={`/assets/design/tutorial/step-${step + 1}.webp`}
              autoPlay={!matchMedia("(prefers-reduced-motion: reduce)").matches} muted loop playsInline aria-hidden="true"
              onClick={(event) => { const video = event.currentTarget; void (video.paused ? video.play() : video.pause()); }} />
          </div>
          <PageIndicator current={step + 1} count={STEPS.length} label={t("tutorial.title")} />
        </div>
      </div>
      <div className={styles.footer}>
        {!last && <button type="button" className={styles.skip} onClick={onClose}>{t("tutorial.skip")}<ChevronRight aria-hidden="true" /></button>}
        <Button variant="gray" className={styles.previous} disabled={step === 0} onClick={() => setStep(step - 1)}>{t("tutorial.previous")}</Button>
        <Button className={styles.next} data-autofocus onClick={last ? onClose : () => setStep(step + 1)}>{t(last ? "tutorial.start" : "onboarding.next")}</Button>
      </div>
    </dialog>
  );
}

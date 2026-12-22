"use client";

import { Button, buttonClass } from "@/app/component/control/button";
import Link from "next/link";
import { Check } from "@/app/component/icon/icons";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { ParticipationHeader } from "../../component/participation-status";
import statusStyles from "../../component/participation-status.module.css";
import { usePlatformExperienceController } from "../controller";
import { TextArea } from "@/app/component/control/text-area";
import styles from "./platform-experience-form.module.css";

const RESPONSE_MAX = 1000;

export function PlatformExperienceForm({ code }: {
  code: string;
}) {
  const { t } = useLanguage();
  const { experience, setExperience, improvement, setImprovement, submitting, submitted, error, submit } = usePlatformExperienceController(code);
  const homeHref = "/";

  return <main className={`${styles.root} experience-final-shell`}>
    <ParticipationHeader />
    <section className="experience-final-content">
      <div className="experience-final-card">
        {submitted ? <div className="experience-success" role="status">
          <span><Check /></span>
          <h1>{t("experience.successTitle")}</h1>
          <p>{t("experience.successDescription")}</p>
          <Link className={buttonClass({ full: true })} href={homeHref}>{t("experience.finish")}</Link>
        </div> : <>
          <span className="eyebrow">{t("experience.eyebrow")}</span>
          <h1>{t("experience.title")}</h1>
          <p>{t("experience.description")}</p>
          <form onSubmit={submit}>
            <label className="experience-field">
              <span>{t("experience.experienceLabel")}</span>
              <span className="textarea-wrap">
                <TextArea
                  value={experience}
                  onChange={(event) => setExperience(event.target.value)}
                  maxLength={RESPONSE_MAX}
                  placeholder={t("experience.experiencePlaceholder")}
                  required
                />
                <span>{experience.length}/{RESPONSE_MAX}</span>
              </span>
            </label>
            <label className="experience-field">
              <span>{t("experience.improvementLabel")}</span>
              <span className="textarea-wrap">
                <TextArea
                  value={improvement}
                  onChange={(event) => setImprovement(event.target.value)}
                  maxLength={RESPONSE_MAX}
                  placeholder={t("experience.improvementPlaceholder")}
                  required
                />
                <span>{improvement.length}/{RESPONSE_MAX}</span>
              </span>
            </label>
            {error && <p className="experience-error" role="alert">{error}</p>}
            <div className={statusStyles.actions}>
              <Link className={buttonClass({ variant: "white" })} href={homeHref}>{t("experience.home")}</Link>
              <Button full loading={submitting} type="submit">{t("experience.submit")}</Button>
            </div>
          </form>
        </>}
      </div>
    </section>
  </main>;
}

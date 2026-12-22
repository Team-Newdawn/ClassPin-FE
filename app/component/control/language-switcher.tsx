"use client";

import { useLanguage } from "@/app/_controller/provider/language-context";
import styles from "./language-switcher.module.css";

export function LanguageSwitcher({ className = "", onSelect }: { className?: string; onSelect?: (button: HTMLButtonElement) => void }) {
  const { locale, setLocale, t } = useLanguage();

  return (
    <div className={`${styles.switcher} language-switcher ${className}`} role="group" aria-label={t("language.label")}>
      {(["ko", "en"] as const).map((code) => (
        <button key={code} type="button" className={locale === code ? "active" : ""} aria-pressed={locale === code}
          title={t(`language.${code}`)} onClick={(event) => {
            setLocale(code);
            onSelect?.(event.currentTarget);
          }}>{code.toUpperCase()}</button>
      ))}
    </div>
  );
}

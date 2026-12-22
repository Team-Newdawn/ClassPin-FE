import { useLanguage } from "@/app/_controller/provider/language-context";
import { DesignIcon } from "@/app/component/icon/design-icon";
import styles from "./slide-pager.module.css";

type SlidePagerProps = {
  current: number;
  total: number;
  label: string;
  onChange: (index: number) => void;
  className?: string;
};

export function SlidePager({ current, total, label, onChange, className = "" }: SlidePagerProps) {
  const { t } = useLanguage();
  return (
    <div role="group" aria-label={label} className={`${styles.pager} ${className}`}>
      <button type="button" disabled={current <= 0} aria-label={t("session.previousSlide")} title={t("session.previousSlide")} onClick={() => onChange(current - 1)}>
        <DesignIcon name="back" size={20} />
      </button>
      <span aria-live="polite" aria-atomic="true">{total ? current + 1 : 0}/{total}</span>
      <button type="button" disabled={current + 1 >= total} aria-label={t("session.nextSlide")} title={t("session.nextSlide")} onClick={() => onChange(current + 1)}>
        <DesignIcon name="next" size={20} />
      </button>
    </div>
  );
}

import { DesignIcon } from "@/app/component/icon/design-icon";
import { useLanguage } from "@/app/_controller/provider/language-context";
import styles from "./view-toggle.module.css";

type View = "grid" | "list";

export function ViewToggle({ value, onChange }: { value: View; onChange: (mode: View) => void }) {
  const { t } = useLanguage();
  function option(mode: View, mobile = false) {
    const label = t(mode === "grid" ? "folders.gridView" : "folders.listView");
    return <button type="button" className={mobile ? styles.mobile : undefined}
      aria-pressed={mobile ? undefined : value === mode} title={label} onClick={() => onChange(mode)}>
      <DesignIcon name={mode} size={20} alt={label} />
    </button>;
  }
  return <div className={styles.toggle} role="group" aria-label={t("folders.viewMode")}>
    {option("grid")}
    {option("list")}
    {option(value === "grid" ? "list" : "grid", true)}
  </div>;
}

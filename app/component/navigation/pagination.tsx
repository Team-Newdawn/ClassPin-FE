import { DesignIcon } from "@/app/component/icon/design-icon";
import { useLanguage } from "@/app/_controller/provider/language-context";
import styles from "./pagination.module.css";

type PaginationProps = {
  page: number;
  pageCount: number;
  pages?: readonly number[];
  onChange: (page: number) => void;
  className?: string;
};

export function Pagination({ page, pageCount, pages, onChange, className = "" }: PaginationProps) {
  const { t } = useLanguage();
  return (
    <nav className={`${styles.pages} ${pages ? "" : styles.simple} ${className}`} aria-label={t(pages ? "analysisList.pages" : "export.pageNav")}>
      <button type="button" aria-label={t("export.previousPage")} title={t("export.previousPage")} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <span><DesignIcon name="back" size={14} /></span>
      </button>
      {pages ? pages.map((number) => (
        <button type="button" key={number} aria-label={t("analysisList.page", { number })}
          aria-current={number === page ? "page" : undefined} onClick={() => onChange(number)}>
          <span>{number}</span>
        </button>
      )) : <span className={styles.counter} aria-live="polite"><b>{page}</b> / {pageCount}</span>}
      <button type="button" aria-label={t("export.nextPage")} title={t("export.nextPage")} disabled={page >= pageCount} onClick={() => onChange(page + 1)}>
        <span><DesignIcon name="next" size={14} /></span>
      </button>
    </nav>
  );
}

export function PageIndicator({ current, count, label }: { current: number; count: number; label: string }) {
  return (
    <div className={styles.indicator} role="progressbar" aria-label={label}
      aria-valuemin={1} aria-valuemax={count} aria-valuenow={current} aria-valuetext={`${current} / ${count}`}>
      {Array.from({ length: count }, (_, i) => <span key={i} data-current={i + 1 === current || undefined} />)}
    </div>
  );
}

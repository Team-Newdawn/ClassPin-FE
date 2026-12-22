import Link from "next/link";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { Badge } from "@/app/component/indicator/badge";
import styles from "./tabs.module.css";

export function LineTabs({ label, links, current, className = "" }: {
  label: string;
  links: [href: string, title: string][];
  current: string;
  className?: string;
}) {
  return <nav aria-label={label} className={`${styles.line} ${className}`}>
    {links.map(([href, title]) => <Link key={href} href={href} aria-current={href === current ? "page" : undefined}>{title}</Link>)}
  </nav>;
}

type Selection<T extends string> = {
  label: string;
  value: T;
  onChange: (value: T) => void;
};

export function Tabs<T extends string>({ id, label, items, value, onChange }: Selection<T> & {
  id: string;
  items: [key: T, title: string][];
}) {
  return <div className={styles.segments} role="tablist" aria-label={label}>
    {items.map(([key, title], index) => <button key={key} type="button" role="tab"
      id={`${id}-tab-${key}`} aria-controls={`${id}-panel-${key}`}
      aria-selected={value === key} tabIndex={value === key ? 0 : -1}
      onClick={() => onChange(key)}
      onKeyDown={(event) => {
        const count = items.length;
        const next = {
          ArrowRight: (index + 1) % count, ArrowLeft: (index + count - 1) % count,
          Home: 0, End: count - 1
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        onChange(items[next][0]);
        event.currentTarget.parentElement?.querySelectorAll("button")[next].focus();
      }}
    >{title}</button>)}
  </div>;
}

export function SegmentedControl<T extends string>({ label, value, onChange, items, controls }: Selection<T> & {
  items: [key: T, title: string, count: number][];
  controls?: string;
}) {
  return <div className={styles.segments} role="group" aria-label={label}>
    {items.map(([key, title, count]) => <button key={key} type="button"
      aria-pressed={value === key} aria-controls={controls} onClick={() => onChange(key)}>
      {title} <Badge count={count} tone={value === key ? "lightBlue" : "neutral"} />
    </button>)}
  </div>;
}

export function QuestionScope({ slideCount, total, ...props }: Selection<"slide" | "all"> & {
  slideCount: number;
  total: number;
  controls?: string;
}) {
  const { t } = useLanguage();
  return <SegmentedControl {...props} items={[
    ["slide", t("session.thisSlide"), slideCount],
    ["all", t("common.all"), total]
  ]} />;
}

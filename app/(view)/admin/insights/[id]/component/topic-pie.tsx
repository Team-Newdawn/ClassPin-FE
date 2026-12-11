import type { CSSProperties } from "react";
import { useLanguage } from "@/app/_controller/provider/language-context";
import styles from "../page.module.css";

type Topic = { key: string; title: string; count: number; percent: number; rank: number; color: string; path: string; x: number; y: number; labelWidth: number; labelDistance: number };

export function TopicPie({ topics, selected, onSelect }: { topics: Topic[]; selected: string; onSelect: (key: string) => void }) {
  const { t } = useLanguage();
  return <div className={styles.topicChart}>
    <svg className={styles.pie} viewBox="-56 -56 112 112" role="group" aria-label={t("insight.questionTypes")}>
      <circle r="50" fill="var(--color-bg-page)" aria-hidden="true" />
      {topics.map((topic) => {
        const active = topic.key === selected;
        const { x, y } = topic;
        return <g key={topic.key} className={styles.sector} role="button" tabIndex={0}
          aria-pressed={active} aria-label={`${topic.title}, ${t("common.cases", { count: topic.count })}, ${topic.percent}%`}
          transform={active ? `translate(${x * 3.5} ${y * 3.5})` : undefined}
          onClick={() => onSelect(topic.key)} onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(topic.key); }
          }}>
          <path d={topic.path} fill={topic.color} />
          {active && topic.percent >= 13 && <foreignObject x={x * topic.labelDistance - topic.labelWidth / 2} y={y * topic.labelDistance - 10} width={topic.labelWidth} height="20" pointerEvents="none" aria-hidden="true">
            <div className={styles.sectorLabel}><span>{topic.title}</span>{topic.percent}%</div>
          </foreignObject>}
        </g>;
      })}
    </svg>
    <ul className={styles.legend}>{topics.map((topic) => <li key={topic.key}>
      <button type="button" aria-pressed={topic.key === selected} onClick={() => onSelect(topic.key)}>
        <span className={styles.swatch} style={{ "--topic-color": topic.color } as CSSProperties} />
        <strong>{t("insight.detail.rank", { number: topic.rank })} | {topic.title}</strong>
        <small>{t("common.cases", { count: topic.count })} · {topic.percent}%</small>
      </button>
    </li>)}</ul>
  </div>;
}

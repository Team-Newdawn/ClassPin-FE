"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { FolderTreeSidebar } from "@/app/component/layout/folder-tree-sidebar";
import { QuestionMeta } from "@/app/component/question/question-card";
import { CreateReportDialog } from "./component/create-report-dialog";
import { TopicPie } from "./component/topic-pie";
import { SlideCanvas } from "@/app/component/slide/slide-canvas";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useInsightsController, type Section } from "./controller";
import { lectureWhen, PinFlow, ScoreBoard } from "./component/lecture-overview";
import { Button } from "@/app/component/control/button";
import layout from "@/app/component/layout/workspace.module.css";
import shell from "../shell.module.css";
import styles from "./page.module.css";

const mobileQuery = "(max-width: 600px)";
function watchMobile(notify: () => void) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

export default function InsightsPage() {
  const mobile = useSyncExternalStore(watchMobile, () => window.matchMedia(mobileQuery).matches, () => false);
  const c = useInsightsController();
  const router = useRouter();
  const { t, locale } = useLanguage();
  const [creatingReport, setCreatingReport] = useState(false);
  const [closed, setClosed] = useState<ReadonlySet<Section>>(new Set());
  const frame = (body: ReactNode) => <main className={`${shell.shell} ${styles.detailShell} ${c.sidebarOpen ? "" : shell.collapsed}`}>
    <FolderTreeSidebar mobileNav folders={c.folders} open={c.sidebarOpen} onToggle={c.toggleSidebar} />
    <div className={`${shell.root} ${styles.content}`}>{c.error && <p className={`${shell.error}`} role="alert">{t("insight.loadError", { error: c.error })}</p>}{body}</div>
  </main>;
  if (!c.session) return frame(c.ready ? <p className={shell.empty}>{t("insight.notFound")}</p> : <p role="status" className={shell.empty}>{t("insight.loading")}</p>);
  if (c.loading && !mobile) return frame(<p role="status" className={shell.empty}>{t("insight.loading")}</p>);

  const { session } = c;
  /** DSH-046: the AI result is on its way; shimmering lines (bars for question types) under one spoken status line. */
  const waiting = (lines: number, bars = false) => <div className={styles.waiting}>
    <p role="status">{t("insight.analyzing")}</p>
    <div className={`${styles.skeleton} ${bars ? styles.skeletonBars : ""}`} aria-hidden="true">{Array.from({ length: lines }, (_, line) => <i key={line} />)}</div>
  </div>;
  const summaryLabel = (label: string) => <strong><Image src="/assets/design/analysis-detail/summary.svg" width={20} height={20} alt="" />{label}</strong>;
  const questions = (items: typeof session.questions) => <ul className={styles.slideQuestions}>
    {items.map((question) => <li key={question.id}><QuestionMeta question={question} /><p>{question.text}</p></li>)}
  </ul>;
  const card = (id: Section, title: string, sub: string, body: ReactNode) => <section className={styles.card} aria-labelledby={`${id}-title`}>
    <div className={styles.cardHead}>
      {/* DSH-045: every section folds from its title; open by default, not remembered. */}
      <div><h2 id={`${id}-title`}><button type="button" className={styles.toggle} aria-expanded={!closed.has(id)} aria-controls={`${id}-body`}
        onClick={() => setClosed((current) => { const next = new Set(current); if (!next.delete(id)) next.add(id); return next; })}>{title}<Image src="/assets/design/analysis-detail/disclosure.svg" width={24} height={24} alt="" /></button></h2><p>{sub}</p></div>
    </div>
    <div id={`${id}-body`} className={styles.cardBody} hidden={closed.has(id)}>
      {id === "flow" && <p className={styles.summary}>{summaryLabel(t("insight.summary"))}{c.summaries.flow}</p>}
      {body}
    </div>
  </section>;

  return frame(<>
    <header className={`${layout.heading} ${styles.header}`}>
      <Link href="/admin/insights" className={styles.back} aria-label={t("insight.backToList")}><Image src="/assets/design/folder/back.svg" width={32} height={32} alt="" /></Link>
      <div className={styles.titleCol}>
        <nav aria-label={t("insight.breadcrumb")} className={styles.crumbs}><Link href="/admin/insights">{t("nav.insights")}</Link>{c.folderName && <span>{c.folderName}</span>}</nav>
        <div className={styles.titleRow}>
          <h1 title={session.title}>{session.title}</h1>
          {c.siblings.length > 1 && <label className={styles.switch}><Image src="/assets/design/dashboard/chevron-down.svg" width={16} height={16} alt="" />
            <select value={session.id} onChange={(event) => router.push(`/admin/insights/${event.target.value}`)} aria-label={t("insight.switchMaterial")}>
              {c.siblings.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>}
        </div>
        <p className={styles.meta}>{[lectureWhen(c.date, locale), c.minutes !== null && t("insight.minutes", { count: c.minutes })].filter(Boolean).join(" · ")}</p>
      </div>
      <Button className={styles.report} disabled={!session.materialId} onClick={() => setCreatingReport(true)}><Image src="/assets/design/analysis-detail/report.svg" alt="" width={17} height={17} />{t("insight.createReport")}</Button>
      {creatingReport && session.materialId && <CreateReportDialog materialId={session.materialId} onClose={() => setCreatingReport(false)} />}
    </header>

    {mobile ? <section className={styles.mobileAnalysis} aria-label={t("insight.detail.overview")}>
      <dl className={styles.mobileTotals}>
        <div><dt>{t("insight.mobile.totalQuestions")}</dt><dd>{session.questions.length}</dd></div>
        <div><dt>{t("insight.mobile.mostQuestionsSlide")}</dt><dd>{c.ranked.length ? `P.${c.ranked[0].index + 1}` : t("insight.none")}</dd></div>
      </dl>
      <h2>{t("insight.mobile.questionsBySlide")}</h2>
      <div className={styles.mobileRows}>
        {c.ranked.map(({ index, items }) => <details key={session.slides[index].id} className={styles.mobileRow}>
          <summary>
            <span className={styles.mini} aria-hidden="true"><SlideCanvas slide={session.slides[index]} compact showPins={false} /></span>
            <strong>{t("common.slideNumber", { number: index + 1 })}</strong>
            <span className={styles.mobileCount}>{t("common.cases", { count: items.length })}</span>
            <Image src="/assets/design/analysis-detail/disclosure.svg" width={16} height={16} alt="" />
          </summary>
          {questions(items)}
        </details>)}
        {!c.ranked.length && <p className={styles.empty}>{t(session.questions.length ? "insight.noSlides" : "insight.noQuestions")}</p>}
      </div>
      <p className={styles.mobileHint}>{t("insight.mobile.desktopHint")}</p>
    </section> : <>
    {card("overview", t("insight.detail.overview"), t("insight.detail.overviewHelp"), <ScoreBoard board={c.board} />)}

    {card("flow", t("insight.detail.flow"), t("insight.detail.flowHelp"), <PinFlow perSlide={c.perSlide} />)}

    {card("slides", t("insight.detail.slides"), t("insight.sub.slides"), !c.slide ? <p className={styles.empty}>{t("insight.noSlides")}</p> : <div className={styles.split}>
      <div className={styles.viewer}>
        <SlideCanvas slide={c.slide} showPins={false}>
          {c.slidePins.map((question) => <span key={question.id} className={styles.pinDot} style={{ left: `${question.x! * 100}%`, top: `${question.y! * 100}%` }} aria-hidden="true"><Image src="/assets/design/analysis-detail/pin.svg" alt="" width={50} height={50} /></span>)}
        </SlideCanvas>
        <div className={styles.pager}>
          <button type="button" className={styles.pageButton} disabled={c.index === 0} onClick={() => c.select(c.index - 1)} aria-label={t("session.previousSlide")}><Image src="/assets/design/analysis-detail/back.svg" width={24} height={24} alt="" /></button>
          <span><b>{c.index + 1}</b> / {c.slideCount}</span>
          <button type="button" className={styles.pageButton} disabled={c.index >= c.slideCount - 1} onClick={() => c.select(c.index + 1)} aria-label={t("session.nextSlide")}><Image src="/assets/design/analysis-detail/next.svg" width={24} height={24} alt="" /></button>
        </div>
        <ul className={styles.thumbs}>{session.slides.map((slide, index) => <li key={slide.id}>
          <button type="button" aria-pressed={index === c.index} aria-label={t("common.slideNumber", { number: index + 1 })} onClick={() => c.select(index)}>
            <span className={styles.mini}><SlideCanvas slide={slide} compact showPins={false} /></span><small>P.{index + 1}</small>
          </button>
        </li>)}</ul>
      </div>
      <div className={styles.slideSide}>
        {/* DSH-040: counts live in the PIN flow chart below; this side is the slide's analysis and its PINs. */}
        {!c.slidePins.length ? <p className={styles.empty}>{t("insight.noPins")}</p> : <>
          <h4 className={styles.sideHead}>{t("insight.contentAnalysis")}</h4>
          {c.slideSummary ? <p className={styles.summary}>{summaryLabel(t("insight.aiSummary"))}{c.slideSummary}</p>
            : c.slidesPending ? waiting(2) : <p className={styles.hint}>{c.slideNote}</p>}
          <div className={styles.listHead}><h4>{t("insight.detail.slideQuestions", { number: c.index + 1 })} · {c.slidePins.length}</h4><small>{t("student.sortByEmpathy")}</small></div>
          {questions(c.slidePins)}
        </>}
      </div>
    </div>)}

    {card("questions", t("insight.detail.questions"), t("insight.sub.questions"), <div className={`${styles.split} ${styles.topicSplit}`}>
      <div className={styles.types}>
        <h3>{t("insight.questionTypes")}</h3>
        {c.types?.length && c.detail ? <>
          <p className={styles.summary}>{summaryLabel(t("insight.summary"))}{c.summaries.questions}</p>
          <TopicPie topics={c.types} selected={c.detail.key} onSelect={c.pick} />
        </> : c.typesPending ? waiting(5, true) : <p className={styles.empty} role="status">{c.typesNote}</p>}
      </div>
      {c.typesPending && <div className={styles.typeSide}><div className={styles.skeleton} aria-hidden="true">{[0, 1, 2, 3].map((line) => <i key={line} />)}</div></div>}
      {c.detail && <div className={styles.typeSide} style={{ "--topic-color": c.detail.color } as CSSProperties}>
        <div className={styles.topicHead} aria-live="polite">
          <h4>{t("insight.detail.rank", { number: c.detail.rank })} | {c.detail.title}</h4>
          <strong>{c.detail.percent}% / {t("common.cases", { count: c.detail.count })}</strong>
        </div>
        <div className={styles.topicBody}>
          <div className={styles.summary}>{c.detail.summary && <>{summaryLabel(t("insight.aiSummary"))}{c.detail.summary}</>}
            <div className={styles.slideChips}>{t("insight.detail.onSlides")}{c.detail.slides.map(([slide, count]) => <span key={slide}>P.{slide + 1} ({count})</span>)}</div>
          </div>
          <div className={styles.listHead}><h4>{t("insight.typeQuestions")} · {c.detail.count}</h4><small>{t("student.sortByEmpathy")}</small></div>
          {questions(c.detail.questions)}
        </div>
      </div>}
    </div>)}
    </>}
  </>);
}

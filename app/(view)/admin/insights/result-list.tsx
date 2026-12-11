"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { AdminSearch } from "@/app/component/control/admin-search";
import { ActionMenu, closeActionMenu } from "@/app/component/control/action-menu";
import { ConfirmDialog } from "@/app/component/dialog/confirm-dialog";
import { FolderTreeSidebar } from "@/app/component/layout/folder-tree-sidebar";
import { LoadingScreen } from "@/app/component/layout/loading-screen";
import { SlideCanvas } from "@/app/component/slide/slide-canvas";
import { useResultList } from "./controller";
import styles from "./page.module.css";
import shell from "./shell.module.css";

const icon = (name: string, size: number) =>
  <Image src={`/assets/design/${name}.svg`} width={size} height={size} alt="" />;

export function ResultList({ reports = false }: { reports?: boolean }) {
  const c = useResultList(reports);
  const router = useRouter();
  const { t } = useLanguage();
  if (!c.ready) return <LoadingScreen />;
  const label = t(reports ? "analysisList.reports" : "analysisList.results");
  const base = reports ? "/admin/reports" : "/admin/insights";

  return <main className={`${shell.shell} ${styles.listShell} ${c.sidebarOpen ? "" : shell.collapsed}`}>
    <FolderTreeSidebar mobileNav folders={c.folders} open={c.sidebarOpen} onToggle={c.toggleSidebar} />
    <div className={styles.root} onScrollCapture={event => {
        event.currentTarget.querySelectorAll("table details[open]").forEach(menu => menu.removeAttribute("open"));
      }}>
      <header className={styles.header}>
        <div><h1>{t("nav.insights")}</h1><p>{t("analysisList.intro")}</p></div>
        <AdminSearch className={styles.search} placeholder={t("analysisList.search")} value={c.query} onChange={(e) => c.setQuery(e.target.value)} />
      </header>
      <div className={styles.listToolbar}>
        <nav aria-label={t("analysisList.tabs")} className={styles.tabs}>
          <Link href="/admin/insights" aria-current={reports ? undefined : "page"}>{t("analysisList.results")}</Link>
          <Link href="/admin/reports" aria-current={reports ? "page" : undefined}>{t("analysisList.reports")}</Link>
        </nav>
        <div className={styles.filters}>
          <details className={styles.folder} name="analysis-list-menu"
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.removeAttribute("open"); }}
            onKeyDown={(e) => { if (e.key === "Escape") closeActionMenu(e.currentTarget); }}>
            <summary aria-label={t("analysisList.selectFolder", { name: c.selectedFolder })}><span>{c.selectedFolder}</span><b>{c.count}</b>{icon("analysis/folder-chevron", 24)}</summary>
            <div className={styles.folderMenu}>
              {c.options.map((folder) => <button type="button" key={folder.id} aria-pressed={c.folderId === folder.id}
                onClick={(e) => { c.selectFolder(folder.id); closeActionMenu(e.currentTarget); }}>
                {folder.name}{c.folderId === folder.id && icon("analysis/check", 20)}
              </button>)}
            </div>
          </details>
          <select className={styles.sort} aria-label={t("analysisList.sort")} value={c.sort} onChange={(e) => c.setSort(e.target.value)}>
            <option value="recent">{t("folders.sortRecent")}</option><option value="name">{t("folders.sortName")}</option>
          </select>
        </div>
      </div>
      {c.listError ? <p className={shell.error} role="alert">{c.listError}</p>
        : c.loading ? <p className={shell.empty} role="status">{t("insight.loading")}</p>
        : !c.count ? <p className={shell.empty}>{t(c.empty ? reports ? "analysisList.noReports" : "analysisList.noResults" : "analysisList.noMatches")}</p>
        : <>
          <div className={styles.tableWrap}>
            <table className={styles.table} aria-label={t("analysisList.list", { name: label })}>
              <thead><tr>{[t("analysisList.lectureName"), t("folders.pin"), t("folders.folderLabel"), t("common.question"), t("analysisList.created"), ""].map((heading) => <th scope="col" key={heading} aria-label={heading || t("analysisList.menu")}>{heading}</th>)}</tr></thead>
              <tbody>{c.rows.map((row) => {
                const href = `${base}/${row.id}`, pinned = !!c.pins[row.id];
                const pinLabel = t(pinned ? "folders.unpin" : "folders.pin");
                return <tr key={row.id} onClick={(e) => {
                  if (!(e.target as Element).closest("a, button, details")) router.push(href);
                }}>
                  <td><Link className={styles.rowLink} href={href}>
                    <span className={`${styles.tag} ${reports ? styles.reportTag : ""}`}>{label}</span>
                    <span className={styles.thumb} aria-hidden="true">{row.slide && <SlideCanvas slide={row.slide} compact />}</span>
                    <strong title={row.title}>{pinned && <span className={styles.mobilePin}>{icon("analysis/pin", 16)}</span>}{row.title}</strong>
                    <span className={styles.mobileMeta}>{row.questions ?? "—"} {t("common.question")}<time dateTime={row.createdAt}>{row.dateLabel}</time></span>
                  </Link></td>
                  <td><button type="button" className={styles.pin} aria-pressed={pinned} aria-label={`${row.title} ${pinLabel}`}
                    onClick={() => c.togglePin(row.id)}>{icon(`dashboard/pin-${pinned ? "filled" : "outline"}`, 24)}</button></td>
                  <td>{row.folderName}</td><td>{row.questions ?? "—"}</td>
                  <td><time dateTime={row.createdAt}>{row.dateLabel}</time></td>
                  <td><ActionMenu name="analysis-list-menu" label={t("analysisList.rowMenu", { name: row.title })} floating triggerClassName={styles.menuTrigger} panelClassName={styles.rowMenu}>
                    <Link href={href}>{icon("analysis/open",20)}{t("folders.openMenu")}</Link>
                    <button type="button" onClick={(e) => { closeActionMenu(e.currentTarget); c.togglePin(row.id); }}>{icon("analysis/pin",20)}{pinLabel}</button>
                    <hr />
                    <button type="button" className={styles.danger} onClick={(e) => { closeActionMenu(e.currentTarget); c.askDelete(row); }}>
                      {icon("folder/trash",20)}{t(reports ? "analysisList.deleteReport" : "analysisList.deleteResult")}
                    </button>
                  </ActionMenu></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <nav className={styles.pagination} aria-label={t("analysisList.pages")}>
            <button type="button" aria-label={t("export.previousPage")} disabled={c.page === 1} onClick={() => c.setPage(c.page - 1)}>{icon("analysis/prev",14)}</button>
            {c.pages.map((p) => <button type="button" key={p} aria-label={t("analysisList.page", { number: p })} aria-current={p === c.page ? "page" : undefined} onClick={() => c.setPage(p)}>{p}</button>)}
            <button type="button" aria-label={t("export.nextPage")} disabled={c.page === c.pageCount} onClick={() => c.setPage(c.page + 1)}>{icon("analysis/next",14)}</button>
          </nav>
        </>}
    </div>
    {c.deleteTarget && <ConfirmDialog title={t(reports ? "analysisList.deleteReportTitle" : "analysisList.deleteAnalysisTitle", { name: c.deleteTarget.title })}
      description={t(reports ? "analysisList.deleteReportInfo" : "analysisList.deleteResultInfo")}
      saving={c.deleting} error={c.deleteError} confirm={{ label: t("common.delete"), saving: t("folders.deleting") }} onClose={() => c.askDelete(null)} onConfirm={() => void c.confirmDelete()} />}
  </main>;
}

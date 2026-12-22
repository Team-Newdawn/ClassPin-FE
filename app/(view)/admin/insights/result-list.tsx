"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { SearchEmpty } from "@/app/component/layout/search-empty";
import { AdminSearch } from "@/app/component/control/admin-search";
import { ActionMenu, closeActionMenu } from "@/app/component/control/action-menu";
import { SortMenu } from "@/app/component/control/sort-menu";
import { ConfirmDialog } from "@/app/component/dialog/confirm-dialog";
import { FolderTreeSidebar } from "@/app/component/layout/folder-tree-sidebar";
import { LoadingScreen } from "@/app/component/layout/loading-screen";
import { FileThumbnail } from "@/app/component/slide/file-thumbnail";
import layout from "@/app/component/layout/workspace.module.css";
import { WorkspaceHeading, WorkspaceTable } from "@/app/component/layout/workspace";
import { useResultList } from "./controller";
import { Pagination } from "@/app/component/navigation/pagination";
import menuStyles from "@/app/component/navigation/menu.module.css";
import { LineTabs } from "@/app/component/navigation/tabs";
import { Tag } from "@/app/component/indicator/tag";
import { Badge } from "@/app/component/indicator/badge";
import { PinnedIcon } from "@/app/component/indicator/pinned-icon";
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
      <WorkspaceHeading title={t("nav.insights")} description={t("analysisList.intro")}>
        <AdminSearch className={styles.search} placeholder={t("analysisList.search")} value={c.query} onChange={(e) => c.setQuery(e.target.value)} />
      </WorkspaceHeading>
      <div className={styles.listToolbar}>
        <LineTabs className={styles.tabs} label={t("analysisList.tabs")}
          current={reports ? "/admin/reports" : "/admin/insights"}
          links={[["/admin/insights", t("analysisList.results")], ["/admin/reports", t("analysisList.reports")]]} />
        <div className={styles.filters}>
          <details className={styles.folder} name="analysis-list-menu"
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.removeAttribute("open"); }}
            onKeyDown={(e) => { if (e.key === "Escape") closeActionMenu(e.currentTarget); }}>
            <summary aria-label={t("analysisList.selectFolder", { name: c.selectedFolder })}><span>{c.selectedFolder}</span><Badge tone="lightBlue" count={c.count} />{icon("analysis/folder-chevron", 24)}</summary>
            <div className={`${menuStyles.rows} ${styles.folderMenu}`}>
              {c.options.map((folder) => <button type="button" key={folder.id} aria-pressed={c.folderId === folder.id}
                onClick={(e) => { c.selectFolder(folder.id); closeActionMenu(e.currentTarget); }}>
                <span className={menuStyles.label}>{folder.name}</span>{c.folderId === folder.id && icon("analysis/check", 20)}
              </button>)}
            </div>
          </details>
          <SortMenu className={`${layout.sort} ${styles.sort}`} value={c.sort} onChange={c.setSort} options={[["recent", t("folders.sortRecent")], ["name", t("folders.sortName")]]} label={t("analysisList.sort")} />
        </div>
      </div>
      {c.listError ? <p className={shell.error} role="alert">{c.listError}</p>
        : c.loading ? <p className={shell.empty} role="status">{t("insight.loading")}</p>
        : c.empty ? <p className={shell.empty}>{t(reports ? "analysisList.noReports" : "analysisList.noResults")}</p>
        : !c.count ? <SearchEmpty message={t(c.query.trim() ? "common.noMatches" : "analysisList.noMatches")} />
        : <>
          <WorkspaceTable kind="analysis" label={t("analysisList.list", { name: label })} className={styles.table}>
            {c.rows.map((row) => {
                const href = `${base}/${row.id}`, pinned = !!c.pins[row.id];
                const pinLabel = t(pinned ? "folders.unpin" : "folders.pin");
                return <tr key={row.id} onClick={(e) => {
                  if (!(e.target as Element).closest("a, button, details")) router.push(href);
                }}>
                  <td><Link className={styles.rowLink} href={href}>
                    <Tag className={styles.tag} tone={reports ? "blue" : "success"} size="small">{label}</Tag>
                    <FileThumbnail className={styles.thumb} slide={row.slide} />
                    <strong title={row.title}>{pinned && <span className={styles.mobilePin}><PinnedIcon selected size={16} alt={t("folders.pin")} /></span>}{row.title}</strong>
                    <span className={styles.mobileMeta}>{row.questions ?? "—"} {t("common.question")}<time dateTime={row.createdAt}>{row.dateLabel}</time></span>
                  </Link></td>
                  <td><button type="button" className={styles.pin} title={pinLabel} aria-pressed={pinned} aria-label={`${row.title} ${pinLabel}`}
                    onClick={() => c.togglePin(row.id)}><PinnedIcon selected={pinned} /></button></td>
                  <td>{row.folderName}</td><td>{row.questions ?? "—"}</td>
                  <td><time dateTime={row.createdAt}>{row.dateLabel}</time></td>
                  <td><ActionMenu name="analysis-list-menu" label={t("analysisList.rowMenu", { name: row.title })} floating trigger={icon("folder-card/dots-gray-mobile", 20)} triggerClassName={styles.menuTrigger} panelClassName={styles.rowMenu}>
                    <Link href={href}>{icon("analysis/open",20)}{t("folders.openMenu")}</Link>
                    <button type="button" onClick={(e) => { closeActionMenu(e.currentTarget); c.togglePin(row.id); }}><PinnedIcon selected={pinned} size={20} />{pinLabel}</button>
                    <hr />
                    <button type="button" data-danger onClick={(e) => { closeActionMenu(e.currentTarget); c.askDelete(row); }}>
                      {icon("folder/trash",20)}{t(reports ? "analysisList.deleteReport" : "analysisList.deleteResult")}
                    </button>
                  </ActionMenu></td>
                </tr>;
              })}
          </WorkspaceTable>
          <Pagination className={styles.pagination} page={c.page} pageCount={c.pageCount} pages={c.pages} onChange={c.setPage} />
        </>}
    </div>
    {c.deleteTarget && <ConfirmDialog title={t(reports ? "analysisList.deleteReportTitle" : "analysisList.deleteAnalysisTitle", { name: c.deleteTarget.title })}
      description={t(reports ? "analysisList.deleteReportInfo" : "analysisList.deleteResultInfo")}
      saving={c.deleting} error={c.deleteError} confirm={{ label: t("common.delete"), saving: t("folders.deleting") }} onClose={() => c.askDelete(null)} onConfirm={() => void c.confirmDelete()} />}
  </main>;
}

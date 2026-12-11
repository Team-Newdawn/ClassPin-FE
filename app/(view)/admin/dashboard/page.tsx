"use client";

import Image from "next/image";
import { useRef } from "react";
import { PinLogo } from "@/app/component/icon/pin-logo";
import { WorkspaceAccount } from "@/app/component/layout/workspace-header";
import { LanguageSwitcher } from "@/app/component/control/language-switcher";
import { Search } from "@/app/component/icon/icons";
import { AdminSearch } from "@/app/component/control/admin-search";
import { LoadingScreen } from "@/app/component/layout/loading-screen";
import { FolderTreeSidebar } from "@/app/component/layout/folder-tree-sidebar";
import { FolderCard } from "./component/folder-card";
import { FolderDeleteDialog } from "./component/folder-delete-dialog";
import { UNFILED_ID, useDashboardController } from "./controller";
import styles from "./page.module.css";

import { FolderCreateDialog } from "@/app/component/dialog/folder-create-dialog";
import { MaterialUploadDialog } from "@/app/component/dialog/material-upload-dialog";
import { Toast } from "@/app/component/layout/toast";

export default function DashboardPage() {
  const {
    t, displayName, view, setView, sort, setSort, folders, ready, uploadOpen, closeUpload, folderEditor, query, setQuery,
    deletingFolderId, folderActionError, sidebarOpen, toggleSidebar,
    requestUpload,
    openFolderEditor, closeFolderEditor, onFolderCreated, removeFolder, visibleSummaries,
    folderToDelete, setFolderToDelete, folderPreferences, changeFolderAppearance, renameFolder, setFolderActionError, toast, setToast
  } = useDashboardController();

  const sortDialog = useRef<HTMLDialogElement>(null);

  if (!ready) return <LoadingScreen />;

  const folderCards = visibleSummaries.map((folder) => <FolderCard key={folder.id} folder={folder} view={view} deleting={deletingFolderId === folder.id}
    pinned={folderPreferences[folder.id]?.pinned === true}
    onRename={folder.id === UNFILED_ID ? undefined : (name) => renameFolder(folder, name)}
    onDelete={folder.id === UNFILED_ID ? undefined : () => { setFolderActionError(null); setFolderToDelete(folder); }}
    onPin={() => changeFolderAppearance(folder, { pinned: folderPreferences[folder.id]?.pinned !== true })}
    onColor={(colorIndex) => changeFolderAppearance(folder, { colorIndex })} />);

  return (
    <main className={`${styles.root} folder-workspace folder-dashboard-shell ${sidebarOpen ? "" : "sidebar-collapsed"}`}>
      <FolderTreeSidebar mobileNav folders={folders} open={sidebarOpen} onToggle={toggleSidebar} />

      <div className="folder-dashboard-content">
        <header className={styles.mobileHeader}>
          <PinLogo href="/admin/dashboard" />
          <div className={styles.headerActions}>
            <button type="button" aria-label={t("folders.uploadUnfiled")} onClick={requestUpload}><Image src="/assets/design/dashboard/mobile-upload.svg" alt="" width={24} height={24} /></button>
            <button type="button" aria-label={t("folders.newFolder")} onClick={() => openFolderEditor()}><Image src="/assets/design/dashboard/mobile-plus.svg" alt="" width={24} height={24} /></button>
            <details className={styles.account} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }} onKeyDown={(event) => { if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus(); } }}>
              <summary aria-label={t("nav.myWorkspace")}><span>{displayName.slice(0, 2).toUpperCase()}</span></summary>
              <div><WorkspaceAccount /><LanguageSwitcher /></div>
            </details>
          </div>
        </header>
        <div className="admin-page folder-dashboard">


          <div className="page-head">
            <div><h1>{t("folders.greeting", { name: displayName })}</h1><p>{t("folders.dashboardDescription")}</p></div>
            <div className="folder-dashboard-actions">
              <AdminSearch className="folder-dashboard-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("folders.search")} />
              <button type="button" className={`${styles.pillButton} ${styles.upload}`} onClick={requestUpload}><Image src="/assets/design/dashboard/upload.svg" alt="" width={20} height={20} />{t("folders.uploadUnfiled")}</button>
              <button type="button" className={styles.pillButton} onClick={() => openFolderEditor()}><Image src="/assets/design/dashboard/plus.svg" alt="" width={20} height={20} />{t("folders.newFolder")}</button>
            </div>
          </div>

          {folderActionError && !folderToDelete && <div className="session-folder-error" role="alert">{folderActionError}</div>}


          <section className="folder-section" aria-labelledby="folder-list-title">
            <div className={styles.listHeader}>
              <h2 id="folder-list-title">{t("folders.lectureFolders")} <span>{visibleSummaries.length}</span></h2>
              <div className={styles.listControls}>
                <select className={styles.sort} value={sort} onChange={(event) => setSort(event.target.value as "recent" | "name")} aria-label={t("folders.sort")} title={t("folders.updatedBasis")}>
                  <option value="recent">{t("folders.sortRecent")}</option><option value="name">{t("folders.sortName")}</option>
                </select>
                <button className={styles.mobileSort} type="button" aria-haspopup="dialog" aria-label={t("folders.sort")} onClick={() => sortDialog.current?.showModal()}>{t(sort === "recent" ? "folders.sortRecent" : "folders.sortName")}<Image src="/assets/design/dashboard/chevron-down.svg" alt="" width={16} height={16} /></button>
                <dialog className={styles.sortDialog} ref={sortDialog} aria-label={t("folders.sort")} onClick={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  if (event.target === event.currentTarget && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) event.currentTarget.close();
                }}>
                  {(["recent", "name"] as const).map((order) => <button key={order} type="button" aria-pressed={sort === order} onClick={() => { setSort(order); sortDialog.current?.close(); }}>{t(order === "recent" ? "folders.sortRecent" : "folders.sortName")}{sort === order && <span aria-hidden="true">✓</span>}</button>)}
                </dialog>
                <div className={styles.viewToggle} role="group" aria-label={t("folders.viewMode")}>
                  {(["grid", "list"] as const).map((mode) => <button key={mode} type="button" aria-pressed={view === mode} onClick={() => setView(mode)} title={t(mode === "grid" ? "folders.gridView" : "folders.listView")}><Image src={`/assets/design/dashboard/${mode}.svg`} alt={t(mode === "grid" ? "folders.gridView" : "folders.listView")} width={20} height={20} /></button>)}
                </div>
              </div>
            </div>
            {visibleSummaries.length ? view === "list" ? (
              <div className={styles.folderList}>
                <div className={styles.tableScroll} onScroll={(event) => event.currentTarget.querySelectorAll("details[open]").forEach((menu) => menu.removeAttribute("open"))}>
                  <table className={styles.folderTable} aria-labelledby="folder-list-title">
                    <colgroup><col /><col style={{ width: 160 }} /><col style={{ width: 100 }} /><col style={{ width: 160 }} /><col style={{ width: 68 }} /></colgroup>
                    <thead><tr><th scope="col">{t("folders.folderLabel")}</th><th scope="col">{t("folders.pin")}</th><th scope="col">{t("folders.materials")}</th><th scope="col" title={t("folders.updatedBasis")}>{t("folders.updated")}</th><th scope="col"><span className="sr-only">{t("folders.folderActions")}</span></th></tr></thead>
                    <tbody>{folderCards}</tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="folder-grid">
                {folderCards}
                {!query && <button type="button" className={styles.newFolderTile} onClick={() => openFolderEditor()}><span><Image src="/assets/design/dashboard/plus-large.svg" alt="" width={32} height={32} /></span>{t("folders.createNew")}</button>}
              </div>
            ) : <div className="panel folder-empty"><Search /><b>{t("folders.noMatch")}</b><span>{t("folders.changeSearch")}</span></div>}
          </section>
        </div>
      </div>

      {folderEditor && <FolderCreateDialog onCreated={onFolderCreated} onClose={closeFolderEditor} />}
      {folderToDelete && <FolderDeleteDialog folder={folderToDelete} saving={Boolean(deletingFolderId)} error={folderActionError} onClose={() => { if (!deletingFolderId) { setFolderToDelete(null); setFolderActionError(null); } }} onDelete={(contents) => void removeFolder(contents)} />}
      {uploadOpen && <MaterialUploadDialog onClose={closeUpload} onUploaded={setToast} />}
      <Toast message={toast} />
    </main>
  );
}

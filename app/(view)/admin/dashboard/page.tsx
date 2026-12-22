"use client";

import { Button } from "@/app/component/control/button";
import Image from "next/image";
import { DesignIcon } from "@/app/component/icon/design-icon";
import { useRef } from "react";
import { MobileHeader } from "@/app/component/layout/mobile-header";
import { PinLogo } from "@/app/component/icon/pin-logo";
import { WorkspaceAccount } from "@/app/component/layout/workspace-header";
import { SearchEmpty } from "@/app/component/layout/search-empty";
import { AdminSearch } from "@/app/component/control/admin-search";
import { BottomSheet } from "@/app/component/dialog/bottom-sheet";
import { SortMenu } from "@/app/component/control/sort-menu";
import { LoadingScreen } from "@/app/component/layout/loading-screen";
import { FolderTreeSidebar } from "@/app/component/layout/folder-tree-sidebar";
import { AddFolderCard, FolderCard } from "./component/folder-card";
import { FolderDeleteDialog } from "./component/folder-delete-dialog";
import { UNFILED_ID, useDashboardController } from "./controller";
import { WorkspaceHeading, ListTitle, WorkspaceTable } from "@/app/component/layout/workspace";
import layout from "@/app/component/layout/workspace.module.css";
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
    <main className={`${styles.root} ${layout.shell} folder-workspace folder-dashboard-shell ${sidebarOpen ? "" : "sidebar-collapsed"}`}>
      <FolderTreeSidebar mobileNav folders={folders} open={sidebarOpen} onToggle={toggleSidebar} />

      <div className="folder-dashboard-content">
        <MobileHeader className={styles.mobileHeader}>
          <PinLogo href="/admin/dashboard" mobile />
          <div className={styles.headerActions}>
            <button type="button" aria-label={t("folders.uploadUnfiled")} onClick={requestUpload}><DesignIcon name="upload" /></button>
            <button type="button" aria-label={t("folders.newFolder")} onClick={() => openFolderEditor()}><DesignIcon name="add" /></button>
            <WorkspaceAccount mobile />
          </div>
        </MobileHeader>
        <div className={`${layout.page} admin-page folder-dashboard`}>

          <WorkspaceHeading title={t("folders.greeting", { name: displayName })} description={t("folders.dashboardDescription")}>
            <AdminSearch className="folder-dashboard-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("folders.search")} />
            <Button onClick={requestUpload}><Image src="/assets/design/analysis-detail/report.svg" alt="" width={17} height={17} />{t("folders.uploadUnfiled")}</Button>
            <Button variant="gray" onClick={() => openFolderEditor()}><DesignIcon name="plus" size={20} />{t("folders.newFolder")}</Button>
          </WorkspaceHeading>

          {folderActionError && !folderToDelete && <div className="session-folder-error" role="alert">{folderActionError}</div>}

          <section className={styles.section} aria-label={t("folders.lectureFolders")}>
            <ListTitle title={t("folders.lectureFolders")} count={visibleSummaries.length} view={view} onChange={setView}>
              <SortMenu className={`${layout.sort} ${styles.sort}`} value={sort} onChange={setSort} options={[["recent", t("folders.sortRecent")], ["name", t("folders.sortName")]]} label={t("folders.sort")} title={t("folders.updatedBasis")} />
              <button className={styles.mobileSort} type="button" aria-haspopup="dialog" aria-label={t("folders.sort")} onClick={() => sortDialog.current?.showModal()}>{t(sort === "recent" ? "folders.sortRecent" : "folders.sortName")}<DesignIcon name="chevron" size={16} /></button>
              <BottomSheet ref={sortDialog} label={t("folders.sort")} className={styles.sortDialog}>
                  {(["recent", "name"] as const).map((order) => <button key={order} type="button" aria-pressed={sort === order} onClick={() => { setSort(order); sortDialog.current?.close(); }}>{t(order === "recent" ? "folders.sortRecent" : "folders.sortName")}{sort === order && <span aria-hidden="true">✓</span>}</button>)}
                </BottomSheet>
            </ListTitle>
            {!visibleSummaries.length && query.trim() ? <SearchEmpty message={t("common.noMatches")} /> : view === "list" && visibleSummaries.length ? (
              <WorkspaceTable kind="folder" label={t("folders.lectureFolders")}>{folderCards}</WorkspaceTable>
            ) : (
              <div className={`${layout.grid} folder-grid`}>
                {folderCards}
                {!query.trim() && <AddFolderCard onClick={() => openFolderEditor()} />}
              </div>
            )}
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

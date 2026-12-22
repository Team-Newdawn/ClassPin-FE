"use client";

import { Button } from "@/app/component/control/button";
import Image from "next/image";
import { DesignIcon } from "@/app/component/icon/design-icon";
import Link from "next/link";
import { useRef } from "react";
import { Folder, MessageCircleQuestion } from "@/app/component/icon/icons";
import { SearchEmpty } from "@/app/component/layout/search-empty";
import { AdminSearch } from "@/app/component/control/admin-search";
import { SortMenu } from "@/app/component/control/sort-menu";

import { FolderMaterialCard } from "./component/folder-material-card";
import { FolderTreeSidebar } from "@/app/component/layout/folder-tree-sidebar";
import { LoadingScreen } from "@/app/component/layout/loading-screen";
import { MobileHeader } from "@/app/component/layout/mobile-header";
import { WorkspaceHeader } from "@/app/component/layout/workspace-header";
import { useFolderController } from "./controller";
import { ListTitle, WorkspaceTable } from "@/app/component/layout/workspace";
import layout from "@/app/component/layout/workspace.module.css";
import styles from "./page.module.css";

import { ConfirmDialog } from "@/app/component/dialog/confirm-dialog";
import { MaterialUploadDialog } from "@/app/component/dialog/material-upload-dialog";
import { Toast, useToast } from "@/app/component/layout/toast";
import { MaterialMoveDialog } from "./component/material-move-dialog";

export default function FolderPage() {
  const {
    t, folderId, folders, ready, uploadOpen, closeUpload, view, setView, sidebarOpen, toggleSidebar,
    sort, setSort, isPinned, togglePin, openMove, requestStart,
    query, setQuery,
    movingId, moveError, moveTarget, closeMove, startTarget, starting, startError, closeStart, confirmStart, deleteTarget, deletingSession, deleteError,
    folder, scopedSessions,
    visibleSessions, requestUpload, move, openDelete, closeDelete, confirmDelete
  } = useFolderController();
  const [toast, showToast] = useToast();
  const mobileSearch = useRef<HTMLInputElement>(null);
  const materialCards = visibleSessions.map((session) => <FolderMaterialCard key={session.id} session={session} view={view} pinned={isPinned(session.id)} moving={movingId === session.id} onPin={() => togglePin(session)} onMove={() => openMove(session)} onDelete={() => openDelete(session)} onStart={() => requestStart(session)} />);

  if (!ready) return <LoadingScreen />;

  if (!folder) {
    return (
      <main className={`${styles.root} folder-workspace`}>
        <WorkspaceHeader />
        <div className={`${layout.page} admin-page`}>
          <Link className={styles.back} href="/admin/dashboard" aria-label={t("folders.backDashboard")} title={t("folders.backDashboard")}><Image src="/assets/design/folder/back.svg" alt="" width={32} height={32} /></Link>
          <div className="panel folder-empty"><Folder /><h1>{t("folders.notFound")}</h1><p>{t("folders.notFoundHint")}</p></div>
        </div>
      </main>
    );
  }

  return (
    <main className={`${styles.root} ${layout.shell} folder-workspace folder-dashboard-shell ${sidebarOpen ? "" : "sidebar-collapsed"}`}>
      <FolderTreeSidebar mobileNav folders={folders} open={sidebarOpen} activeFolderId={folderId} onToggle={toggleSidebar} />
      <div className="folder-dashboard-content">

        <div className={`${layout.page} admin-page`}>
          <MobileHeader className={`${layout.heading} ${styles.header}`}>
            <div className={styles.title}>
              <Link className={styles.back} href="/admin/dashboard" aria-label={t("folders.backDashboard")} title={t("folders.backDashboard")}><picture>
                  <source media="(max-width: 600px)" srcSet="/assets/design/mobile-lecture/back.svg" width={24} height={24} />
                  <Image src="/assets/design/folder/back.svg" alt="" width={32} height={32} />
                </picture>
              </Link>
              <h1>{folder.name}</h1>
            </div>
            <div className={styles.mobileActions}>
              <button type="button" aria-label={t("materials.upload")} title={t("materials.upload")} onClick={requestUpload}><DesignIcon name="upload" /></button>
              <button type="button" aria-label={t("materials.search")} title={t("materials.search")} onClick={() => mobileSearch.current?.focus()}><DesignIcon name="search" /></button>
            </div>
            <div className={`${layout.actions} ${styles.actions}`}>
              <AdminSearch className="folder-detail-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("materials.search")} />
              <Button onClick={requestUpload}><Image src="/assets/design/analysis-detail/report.svg" alt="" width={17} height={17} />{t("materials.upload")}</Button>
            </div>
          </MobileHeader>

        {moveError && <div className="session-folder-error" role="alert">{moveError}</div>}

          <section id="folder-materials-panel">
            <ListTitle title={t("materials.lectureMaterials")} count={visibleSessions.length} view={view} onChange={setView}>
              <SortMenu className={layout.sort} value={sort} onChange={setSort} options={[["recent", t("folders.sortRecent")], ["name", t("folders.sortName")]]} label={t("materials.sort")} />
            </ListTitle>

            <div>
              <AdminSearch ref={mobileSearch} className={styles.mobileSearch} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("materials.search")} />
              {visibleSessions.length ? (
                view === "list" ? (
                  <WorkspaceTable kind="file" label={t("materials.lectureMaterials")}>{materialCards}</WorkspaceTable>
                ) : <div className={layout.grid}>{materialCards}</div>
              ) : scopedSessions.length ? <SearchEmpty message={t("common.noMatches")} /> : (
                <div className="panel folder-empty">
                  <MessageCircleQuestion />
                  <b>{t("materials.none")}</b>
                  <span>{t("folders.emptyFolderHint")}</span>
                  <Button onClick={requestUpload}><Image src="/assets/design/analysis-detail/report.svg" alt="" width={17} height={17} />{t("materials.upload")}</Button>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {deleteTarget && <ConfirmDialog className={styles.mobileConfirm} title={t("materials.deleteTitle", { title: deleteTarget.title })} confirm={{ label: t("common.delete"), saving: t("materials.deleting") }}
        saving={deletingSession} error={deleteError} onClose={closeDelete} onConfirm={() => void confirmDelete()} />}
      {moveTarget && <MaterialMoveDialog session={moveTarget} folders={folders} saving={movingId === moveTarget.id} error={moveError} onClose={closeMove} onMove={(nextFolderId) => void move(moveTarget.id, nextFolderId)} />}
      {startTarget && <ConfirmDialog className={styles.mobileConfirm} tone="primary" title={t("folders.startTitle")} description={t("folders.startDescription")} confirm={{ label: t("folders.startConfirm"), saving: t("folders.startingLive") }}
        saving={starting} error={startError} onClose={closeStart} onConfirm={() => void confirmStart()} />}
      {uploadOpen && <MaterialUploadDialog folderId={folderId} onClose={closeUpload} onUploaded={showToast} />}
      <Toast message={toast} />
    </main>
  );
}

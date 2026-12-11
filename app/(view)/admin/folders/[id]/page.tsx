"use client";

import Image from "next/image";
import Link from "next/link";
import { Folder, MessageCircleQuestion } from "@/app/component/icon/icons";
import { AdminSearch } from "@/app/component/control/admin-search";

import { FolderMaterialCard } from "./component/folder-material-card";
import { FolderTreeSidebar } from "@/app/component/layout/folder-tree-sidebar";
import { LoadingScreen } from "@/app/component/layout/loading-screen";
import { WorkspaceHeader } from "@/app/component/layout/workspace-header";
import { useFolderController } from "./controller";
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
  const materialCards = visibleSessions.map((session) => <FolderMaterialCard key={session.id} session={session} view={view} pinned={isPinned(session.id)} moving={movingId === session.id} onPin={() => togglePin(session)} onMove={() => openMove(session)} onDelete={() => openDelete(session)} onStart={() => requestStart(session)} />);

  if (!ready) return <LoadingScreen />;

  if (!folder) {
    return (
      <main className={`${styles.root} folder-workspace`}>
        <WorkspaceHeader />
        <div className="admin-page">
          <Link className={styles.back} href="/admin/dashboard" aria-label={t("folders.backDashboard")} title={t("folders.backDashboard")}><Image src="/assets/design/folder/back.svg" alt="" width={32} height={32} /></Link>
          <div className="panel folder-empty"><Folder /><h1>{t("folders.notFound")}</h1><p>{t("folders.notFoundHint")}</p></div>
        </div>
      </main>
    );
  }

  return (
    <main data-view={view} className={`${styles.root} folder-workspace folder-dashboard-shell ${sidebarOpen ? "" : "sidebar-collapsed"}`}>
      <FolderTreeSidebar mobileNav={view === "list"} folders={folders} open={sidebarOpen} activeFolderId={folderId} onToggle={toggleSidebar} />
      <div className="folder-dashboard-content">

        <div className="admin-page">


        <header className="page-head">
          <div className={styles.title}>
            <Link className={styles.back} href="/admin/dashboard" aria-label={t("folders.backDashboard")} title={t("folders.backDashboard")}><Image src="/assets/design/folder/back.svg" alt="" width={32} height={32} /></Link>
            <h1>{folder.name}</h1>
          </div>
          <button className={styles.mobileUpload} type="button" aria-label={t("materials.upload")} onClick={requestUpload}>
              <Image src="/assets/design/dashboard/mobile-upload.svg" alt="" width={24} height={24} />
            </button>
            <div className={styles.actions}>
            <AdminSearch className="folder-detail-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("materials.search")} />
            <button type="button" className={`${styles.pillButton} ${styles.upload}`} onClick={requestUpload}><Image src="/assets/design/dashboard/upload.svg" alt="" width={20} height={20} />{t("materials.upload")}</button>
          </div>
        </header>

        {moveError && <div className="session-folder-error" role="alert">{moveError}</div>}

          <section id="folder-materials-panel">
            <div className={styles.listHeader}>
              <h2>{t("materials.lectureMaterials")} <span>{visibleSessions.length}</span></h2>
              <div className={styles.listControls}>
                <select className={styles.sort} value={sort} onChange={(event) => setSort(event.target.value as "recent" | "name")} aria-label={t("materials.sort")}>
                  <option value="recent">{t("folders.sortRecent")}</option><option value="name">{t("folders.sortName")}</option>
                </select>
                <div className={styles.viewToggle} role="group" aria-label={t("folders.viewMode")}>
                  {(["grid", "list"] as const).map((mode) => <button key={mode} type="button" aria-pressed={view === mode} onClick={() => setView(mode)} title={t(mode === "grid" ? "folders.gridView" : "folders.listView")}><Image src={`/assets/design/dashboard/${mode}.svg`} alt={t(mode === "grid" ? "folders.gridView" : "folders.listView")} width={20} height={20} /></button>)}
                </div>
              </div>
            </div>

            <div>
              <AdminSearch className={styles.mobileSearch} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("materials.search")} />
              {visibleSessions.length ? (
                view === "list" ? (
                  <div className={styles.materialList}>
                    <div className={styles.tableScroll} onScroll={(event) => event.currentTarget.querySelectorAll("details[open]").forEach((menu) => menu.removeAttribute("open"))}>
                      <table className={styles.materialTable} aria-label={t("materials.lectureMaterials")}>
                        <colgroup><col /><col style={{ width: 160 }} /><col style={{ width: 100 }} /><col style={{ width: 100 }} /><col style={{ width: 160 }} /><col style={{ width: 240 }} /><col style={{ width: 56 }} /></colgroup>
                        <thead><tr><th scope="col">{t("folders.materialTab")}</th><th scope="col">{t("folders.pin")}</th><th scope="col">{t("common.slide")}</th><th scope="col">{t("common.question")}</th><th scope="col">{t("folders.updated")}</th><th scope="col"><span className="sr-only">{t("folders.startLive")}</span></th><th scope="col"><span className="sr-only">{t("folders.folderActions")}</span></th></tr></thead>
                        <tbody>{materialCards}</tbody>
                      </table>
                    </div>
                  </div>
                ) : <div className={styles.materialGrid}>{materialCards}</div>
              ) : (
                <div className="panel folder-empty">
                  <MessageCircleQuestion />
                  <b>{scopedSessions.length ? t("materials.noMatch") : t("materials.none")}</b>
                  <span>{scopedSessions.length ? t("materials.changeSearch") : t("folders.emptyFolderHint")}</span>
                  {!scopedSessions.length && <button type="button" className={`${styles.pillButton} ${styles.upload}`} onClick={requestUpload}><Image src="/assets/design/dashboard/upload.svg" alt="" width={20} height={20} />{t("materials.upload")}</button>}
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

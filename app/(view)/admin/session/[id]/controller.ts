"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { questionsByEmpathy, questionsByNewest } from "@/app/_model/lecture/question-reactions";
import { usePinLabelMode } from "@/app/_controller/presentation/use-pin-label-mode";
import { usePresentationOptions } from "@/app/_controller/presentation/use-presentation-options";
import { QR_POSITIONS, type PresentationOptions, type QrPosition, type QuestionDisplayMode } from "@/app/_model/presentation/presentation-options";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useHorizontalSlideWheel } from "@/app/_controller/presentation/use-horizontal-slide-wheel";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useLectureReactions } from "@/app/_controller/live/use-lecture-reactions";
import { useLiveAudienceCount, useLiveElapsed, useLiveTimeline, type LiveTimeline } from "@/app/_controller/live/use-live-audience";
import { useLiveAutoEnd } from "@/app/_controller/live/use-live-auto-end";
import { useJoinCode } from "@/app/_controller/live/use-join-code";
import { useSessions } from "@/app/_controller/provider/session-store";
import { fetchShownLecture } from "@/app/_service/lecture/class-session-service";
import { recordAudience } from "@/app/_service/report/report-api";
import { findNewestIncomingPin } from "@/app/_model/presentation/presentation-rotation";
import { groupQuestionsBySlide } from "@/app/_model/material/stats";
import { type PresentationQrPosition, type QuestionStatus } from "@/app/_model/core/types";
import { usePrefetchNeighborSlides } from "@/app/_controller/presentation/use-prefetch-neighbor-slides";
import { uiZoom } from "@/app/component/layout/ui-zoom";

type Tab = "live" | "questions";
const PRESENTATION_QR_POSITIONS: readonly PresentationQrPosition[] = ["top-left", "top-right", "bottom-left", "bottom-right"];
const MOBILE_REMOTE_MEDIA = "(max-width: 600px), (max-width: 960px) and (max-height: 600px) and (pointer: coarse)";

export const MIN_QUESTION_PANEL = 300;
export const MAX_QUESTION_PANEL = 560;
const MIN_STAGE_WIDTH = 400;
const NOTE_AUTOSAVE_DELAY = 10_000;

const clampQuestionPanel = (width: number, workspaceWidth = MIN_STAGE_WIDTH + MAX_QUESTION_PANEL) =>
  Math.min(MAX_QUESTION_PANEL, Math.max(MIN_QUESTION_PANEL, Math.min(width, workspaceWidth - MIN_STAGE_WIDTH)));

const errorDetail = (error: unknown) => error && typeof error === "object" && "message" in error
  ? String(error.message)
  : String(error);

type AudienceRecord = LiveTimeline & { audience: number; peakAudience: number; startedAt: string | null; endedAt: string | null };
const saveAudience = (lectureId: string, record: AudienceRecord) =>
  recordAudience(lectureId, record).catch((error) => console.error(`Audience record failed: ${errorDetail(error)}`, error));

export function useSessionAdminController() {
  const { t } = useLanguage();
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const prepare = search.get("mode") === "prepare";
  const [questionScope, setQuestionScope] = useState<"slide" | "all">("slide");
  const [questionSort, setQuestionSort] = useState<"empathy" | "latest">("empathy");
  const [showQuestionLabels, saveShowQuestionLabels] = usePinLabelMode(params.id);
  const router = useRouter();
  const [endConfirmOpen, setEndConfirmOpen] = useState(false);
  const [startedToast, setStartedToast] = useState(false);
  useEffect(() => {
    if (!startedToast) return;
    const timer = setTimeout(() => setStartedToast(false), 3000);
    return () => clearTimeout(timer);
  }, [startedToast]);
  const {
    folders,
    sessions,
    ready,
    deleteSlide,
    setCurrentSlide,
    setStatus,
    showLecture,
    setPresentationAutoplay,
    setShowQuestionPins,
    setQuestionDisplay,
    setReactionAllowed,
    setPresentationQrPlacement,
    setActiveSession,
    updateSlideNote
  } = useSessions();
  const session = useMemo(() => sessions.find((item) => item.id === params.id), [params.id, sessions]);
  const [presentationOptions, savePresentationOptions] = usePresentationOptions(session);
  const [liveQuestionId, setLiveQuestionId] = useState<string | null>(null);
  const previousPins = useRef<{ sessionId?: string; ids: string[] }>({ ids: [] });
  useEffect(() => {
    const questions = (session?.questions ?? []).filter((question) => question.x !== null && question.y !== null);
    const previous = previousPins.current;
    previousPins.current = { sessionId: session?.id, ids: questions.map((question) => question.id) };
    if (previous.sessionId !== session?.id || !session?.showQuestionPins) return;
    const incoming = findNewestIncomingPin(questions, previous.ids);
    if (incoming) queueMicrotask(() => setLiveQuestionId(incoming.id));
  }, [session?.id, session?.questions, session?.showQuestionPins]);
  useEffect(() => {
    if (!liveQuestionId) return;
    const timer = setTimeout(() => setLiveQuestionId(null), 5000);
    return () => clearTimeout(timer);
  }, [liveQuestionId]);
  // LRR-033: 플레이어를 연 자료가 그 폴더의 "보여 주는 강의"가 된다(파일 메뉴, 폴더의 ▶, 주소 직접 열기 모두). 강의 준비 화면은 아니다.
  const lectureId = session?.id ?? null, folderId = session?.folderId ?? null;
  useEffect(() => {
    if (!prepare && lectureId) void showLecture(lectureId).catch((error) => console.error("Shown lecture save failed", error));
  }, [lectureId, prepare, showLecture]);
  // 발표 화면이나 다른 창이 자료를 바꾸면 이 창도 따라간다. 신호는 다시 읽으라는 뜻뿐이고, 갈 곳은 DB 값이다.
  // handler 는 바뀌지 않아야 한다(바뀌면 같은 토픽을 다시 구독한다). 최신 값은 ref 로 읽는다.
  const followRef = useRef(() => {});
  useEffect(() => {
    followRef.current = () => {
      if (prepare || !folderId) return;
      void fetchShownLecture(folderId)
        .then((shown) => { if (shown && shown !== lectureId) router.replace(`/admin/session/${shown}`); })
        .catch((error) => console.error("Shown lecture lookup failed", error));
    };
  }, [folderId, lectureId, prepare, router]);
  const followFolder = useCallback(() => followRef.current(), []);
  const { reactions: lectureReactions } = useLectureReactions(lectureId, undefined, followFolder);
  const liveReactions = session?.allowEmojiReactions ? lectureReactions : [];
  // 종료 저장 중에도 상태가 먼저 ended 로 바뀌므로, 팝업이 열려 있는 동안은 요약 값을 유지한다.
  // 경과 시간은 강의 종료를 누른 순간 멈추고, 계속 진행하면 다시 흐른다.
  const counting = session?.status === "live" || endConfirmOpen;
  const liveElapsed = useLiveElapsed(session?.startedAt, counting, endConfirmOpen);
  const audience = useLiveAudienceCount(session?.id ?? null, counting);
  const timeline = useLiveTimeline(counting, session?.startedAt, (session?.currentSlide ?? 0) + 1, audience.count, (record) => {
    if (session) void saveAudience(session.id, { audience: audience.total, peakAudience: audience.peak, startedAt: session.startedAt, endedAt: null, ...record });
  }, endConfirmOpen);
  const [tab, setTab] = useState<Tab>(search.get("tab") === "questions" ? "questions" : "live");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<QuestionStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [mobileViewport, setMobileViewport] = useState(false);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);


  const [lectureSaving, setLectureSaving] = useState(false);
  const lectureSavingRef = useRef(false);
  const [presentationError, setPresentationError] = useState<string | null>(null);
  const [questionPanelWidth, setQuestionPanelWidth] = useState(340);
  const playerWorkspaceRef = useRef<HTMLDivElement | null>(null);
  const resizeStart = useRef<{ x: number; width: number } | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [noteSavingSlideId, setNoteSavingSlideId] = useState<string | null>(null);
  const [noteSavedSlideId, setNoteSavedSlideId] = useState<string | null>(null);
  const pendingNotesRef = useRef(new Map<string, { sessionId: string; body: string }>());
  const noteSaveTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const noteSavingBodiesRef = useRef(new Map<string, string>());
  const noteSaveQueueRef = useRef(Promise.resolve());
  const activeNoteSlideIdRef = useRef<string | null>(null);
  const presentationWindowRef = useRef<Window | null>(null);
  const [deleteSlideId, setDeleteSlideId] = useState<string | null>(null);
  const [deletingSlide, setDeletingSlide] = useState(false);
  const [deleteSlideError, setDeleteSlideError] = useState<string | null>(null);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_REMOTE_MEDIA);
    const showMobileRemote = () => {
      setMobileViewport(media.matches);
      if (media.matches) setTab("live");
    };
    showMobileRemote();
    media.addEventListener("change", showMobileRemote);
    return () => media.removeEventListener("change", showMobileRemote);
  }, []);

  useEffect(() => {
    setActiveSession(params.id);
    return () => setActiveSession(null);
  }, [params.id, setActiveSession]);
  useLiveAutoEnd(params.id, session?.status === "live", setStatus);

  useEffect(() => () => {
    noteSaveTimersRef.current.forEach((timer) => clearTimeout(timer));
    noteSaveTimersRef.current.clear();
  }, []);

  const visibleQuestions = useMemo(() => {
    const needle = query.toLowerCase();
    return session?.questions.filter((question) => (filter === "all" || question.status === filter) && question.text.toLowerCase().includes(needle)) ?? [];
  }, [filter, query, session?.questions]);

  const runAction = (action: Promise<void>, message: string) => {
    setActionError(null);
    void action.catch((error) => {
      console.error(`${message}: ${errorDetail(error)}`, error);
      setActionError(message);
    });
  };

  const runLectureAction = (action: () => Promise<void>, message: string) => {
    if (lectureSavingRef.current) return;
    lectureSavingRef.current = true;
    setActionError(null);
    setLectureSaving(true);
    void action()
      .catch((error) => {
        console.error(`${message}: ${errorDetail(error)}`, error);
        setActionError(message);
      })
      .finally(() => {
        lectureSavingRef.current = false;
        setLectureSaving(false);
      });
  };

  // Materials uploaded before page images existed (or whose upload tab closed early) get the missing ones from the
  // owner's player, a few seconds after it opens (docs/frontend-performance-audit.md, 2026-11-07).
  const sourcePdfUrl = session?.slides.find((slide) => slide.pdfUrl?.startsWith("/api/pdf?"))?.pdfUrl;
  const sourcePages = session?.slides.flatMap((slide) => slide.pdfUrl === sourcePdfUrl && slide.sourcePageIndex !== undefined ? [slide.sourcePageIndex + 1] : []).join(",");
  useEffect(() => {
    const sourcePath = sourcePdfUrl && new URL(sourcePdfUrl, location.origin).searchParams.get("path");
    if (!sourcePdfUrl || !sourcePath || !sourcePages) return;
    const pages = sourcePages.split(",").map(Number);
    const timer = window.setTimeout(() => void import("@/app/_infrastructure/browser/pdf-page-images").then(({ storePdfPageImages }) => storePdfPageImages(sourcePdfUrl, sourcePath, pages)), 5_000);
    return () => window.clearTimeout(timer);
  }, [sourcePdfUrl, sourcePages]);

  const filmstripRef = useRef<HTMLDivElement>(null);
  const currentSlide = session?.currentSlide;
  useEffect(() => {
    const strip = filmstripRef.current;
    if (!strip || currentSlide == null) return;
    const active = strip.children[currentSlide] as HTMLElement | undefined;
    if (!active) return;
    const stripBox = strip.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    const offset = (activeBox.left - stripBox.left) - (stripBox.width - activeBox.width) / 2;
    strip.scrollTo({ left: strip.scrollLeft + offset / uiZoom(), behavior: "smooth" });
  }, [currentSlide]);

  const saveSlideNote = useCallback((slideId: string) => {
    const timer = noteSaveTimersRef.current.get(slideId);
    if (timer) clearTimeout(timer);
    noteSaveTimersRef.current.delete(slideId);
    const pending = pendingNotesRef.current.get(slideId);
    if (!pending || noteSavingBodiesRef.current.get(slideId) === pending.body) return;

    noteSavingBodiesRef.current.set(slideId, pending.body);
    const write = noteSaveQueueRef.current.then(async () => {
      setActionError(null);
      setNoteSavingSlideId(slideId);
      setNoteSavedSlideId(null);
      try {
        await updateSlideNote(pending.sessionId, slideId, pending.body);
        if (pendingNotesRef.current.get(slideId)?.body === pending.body) pendingNotesRef.current.delete(slideId);
        setNoteSavedSlideId(slideId);
      } catch (error) {
        console.error(`Speaker note save failed: ${errorDetail(error)}`, error);
        setActionError(t("session.saveSpeakerNotesError"));
      } finally {
        if (noteSavingBodiesRef.current.get(slideId) === pending.body) noteSavingBodiesRef.current.delete(slideId);
        setNoteSavingSlideId((current) => current === slideId ? null : current);
      }
    });
    noteSaveQueueRef.current = write;
  }, [t, updateSlideNote]);

  const changeSlide = (index: number) => {
    if (!session) return;
    const currentSlideId = session.slides[session.currentSlide]?.id;
    if (currentSlideId) saveSlideNote(currentSlideId);
    if (index !== session.currentSlide) setSelectedId(null);
    runAction(setCurrentSlide(session.id, index), t("session.saveSlideError"));
  };
  const handleSlideWheel = useHorizontalSlideWheel({
    currentIndex: session?.currentSlide ?? 0,
    slideCount: session?.slides.length ?? 0,
    onIndexChange: changeSlide
  });

  const slideParamApplied = useRef(false);
  useEffect(() => {
    if (slideParamApplied.current || !session) return;
    slideParamApplied.current = true;
    const param = search.get("slide");
    if (param === null) return;
    const index = Number(param);
    if (Number.isInteger(index) && index >= 0 && index < session.slides.length) void setCurrentSlide(session.id, index);
  }, [search, session, setCurrentSlide]);

  useEffect(() => {
    if (!session || tab !== "live" || shareOpen || deleteSlideId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (event.key === "Escape") { setSelectedId(null); return; }
      // PageDown/PageUp은 발표용 클리커가 보내는 키다.
      const step = event.key === "ArrowRight" || event.key === "PageDown" ? 1 : event.key === "ArrowLeft" || event.key === "PageUp" ? -1 : 0;
      if (!step) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable]:not([contenteditable='false']), dialog, [role='dialog'], [role='alertdialog'], [role='separator']")) return;
      const next = session.currentSlide + step;
      if (next < 0 || next >= session.slides.length) return;
      event.preventDefault();
      setSelectedId(null);
      void setCurrentSlide(session.id, next).catch((error) => {
        console.error("Keyboard slide navigation failed", error);
        setActionError(t("session.saveSlideError"));
      });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteSlideId, session, setCurrentSlide, shareOpen, t, tab]);

  useEffect(() => {
    if (tab !== "live") return;
    const fitQuestionPanel = () => {
      if (window.innerWidth <= 900 || !playerWorkspaceRef.current) return;
      setQuestionPanelWidth((width) => clampQuestionPanel(width, playerWorkspaceRef.current?.clientWidth));
    };
    fitQuestionPanel();
    window.addEventListener("resize", fitQuestionPanel);
    return () => window.removeEventListener("resize", fitQuestionPanel);
  }, [tab]);

  const slide = session?.slides[session.currentSlide];
  usePrefetchNeighborSlides(session?.slides, session?.currentSlide ?? 0);
  const folder = folders.find((item) => item.id === session?.folderId);
  const folderHref = `/admin/folders/${folder?.id ?? "unfiled"}`;
  const folderSessions = useMemo(() => sessions.filter((item) => item.folderId === (session?.folderId ?? null)), [session?.folderId, sessions]);
  const questionsBySlide = useMemo(() => groupQuestionsBySlide(session?.questions ?? []), [session?.questions]);
  const questionCounts = useMemo(() => (session?.questions ?? []).reduce((counts, question) => {
    if (question.status === "unanswered") counts.unanswered += 1;
    if (question.status === "resolved") counts.resolved += 1;
    return counts;
  }, { total: session?.questions.length ?? 0, unanswered: 0, resolved: 0 }), [session?.questions]);
  const slideQuestions = useMemo(() => questionsBySlide.get(session?.currentSlide ?? -1) ?? [], [questionsBySlide, session?.currentSlide]);
  const questionsById = useMemo(() => new Map(session?.questions.map((question) => [question.id, question])), [session?.questions]);
  const selected = questionsById.get(selectedId ?? "");
  const panelQuestions = useMemo(() => {
    const questions = questionScope === "slide" ? slideQuestions : session?.questions ?? [];
    return questionSort === "empathy" ? questionsByEmpathy(questions) : questionsByNewest(questions);
  }, [questionScope, questionSort, session?.questions, slideQuestions]);
  const noteDraft = slide ? noteDrafts[slide.id] ?? slide.speakerNote ?? "" : "";
  const noteDirty = Boolean(slide && noteDraft !== (slide.speakerNote ?? ""));
  const deleteIndex = deleteSlideId ? session?.slides.findIndex((item) => item.id === deleteSlideId) ?? -1 : -1;
  const deleteTarget = session?.slides[deleteIndex];
  const deleteTargetQuestionCount = questionsBySlide.get(deleteIndex)?.length ?? 0;
  const joinCode = useJoinCode(session);
  const joinUrl = typeof window === "undefined" || !session ? "" : `${window.location.origin}/join/${joinCode}`;

  const selectQuestionFromList = (questionId: string, slideIndex: number) => {
    if (!session) return;
    changeSlide(slideIndex);
    setSelectedId(questionId);
    setTab("live");
  };
  const copyJoinLink = async () => {
    await navigator.clipboard.writeText(joinUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };
  const changeNoteDraft = (value: string) => {
    if (!session || !slide) return;
    setNoteDrafts((current) => ({ ...current, [slide.id]: value }));
    setNoteSavedSlideId(null);
    pendingNotesRef.current.set(slide.id, { sessionId: session.id, body: value });
    const timer = noteSaveTimersRef.current.get(slide.id);
    if (timer) clearTimeout(timer);
    noteSaveTimersRef.current.set(slide.id, setTimeout(() => saveSlideNote(slide.id), NOTE_AUTOSAVE_DELAY));
  };

  useEffect(() => {
    const previousSlideId = activeNoteSlideIdRef.current;
    activeNoteSlideIdRef.current = slide?.id ?? null;
    if (previousSlideId && previousSlideId !== slide?.id) saveSlideNote(previousSlideId);
  }, [saveSlideNote, slide?.id]);
  const closeDeleteSlide = () => {
    if (deletingSlide) return;
    setDeleteSlideId(null);
    setDeleteSlideError(null);
  };
  const confirmDeleteSlide = async () => {
    if (!session || !deleteTarget || deletingSlide) return;
    setDeleteSlideError(null);
    setDeletingSlide(true);
    try {
      await deleteSlide(session.id, deleteTarget.id);
      setDeleteSlideId(null);
    } catch (error) {
      console.error(`Slide deletion failed: ${errorDetail(error)}`, error);
      setDeleteSlideError(error instanceof Error ? error.message : t("session.deleteSlideError"));
    } finally {
      setDeletingSlide(false);
    }
  };
  const startQuestionPanelResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    resizeStart.current = { x: event.clientX, width: event.currentTarget.parentElement?.clientWidth ?? questionPanelWidth };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const resizeQuestionPanel = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!resizeStart.current) return;
    setQuestionPanelWidth(clampQuestionPanel(resizeStart.current.width + (resizeStart.current.x - event.clientX) / uiZoom(), playerWorkspaceRef.current?.clientWidth));
  };
  const finishQuestionPanelResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    resizeStart.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
  };
  const resizeQuestionPanelByKeyboard = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const renderedWidth = event.currentTarget.parentElement?.clientWidth ?? questionPanelWidth;
    setQuestionPanelWidth(clampQuestionPanel(renderedWidth + (event.key === "ArrowLeft" ? 20 : -20), playerWorkspaceRef.current?.clientWidth));
  };
  const openPresentation = () => {
    if (!session) return;
    setActionError(null);
    setPresentationError(null);
    const existing = presentationWindowRef.current;
    if (existing && !existing.closed) {
      existing.focus();
      return;
    }
    const popup = window.open(
      `/admin/session/${session.id}/present`,
      // A fixed name would keep reusing a tab Chrome created while the player was fullscreen.
      "_blank",
      `popup=yes,width=${window.screen.availWidth},height=${window.screen.availHeight}`
    );
    if (!popup) {
      setPresentationError(t("session.popupBlocked"));
      return;
    }
    presentationWindowRef.current = popup;
    popup.focus();
  };

  return {
    prepare, questionScope, setQuestionScope, questionSort, setQuestionSort, showQuestionLabels, setShowQuestionLabels: (visible: boolean) => runAction(saveShowQuestionLabels(visible), t("session.savePinSettingError")),
    panelQuestions,
    ready,
    session,
    liveReactions,
    liveElapsed,
    audienceCount: audience.count,
    slide,
    folder,
    folderHref,
    folderSessions,
    questionsBySlide,
    questionCounts,
    slideQuestions,
    selected,
    visibleQuestions,
    tab,
    filter,
    query,
    shareOpen,
    mobileViewport,
    copied,
    actionError,
    lectureSaving,
    presentationError,
    questionPanelWidth,
    noteDraft,
    noteDirty,
    noteSavingSlideId,
    noteSavedSlideId,
    deleteTarget,
    deletingSlide,
    deleteSlideError,
    deleteTargetQuestionCount,
    joinUrl,
    joinCode,
    playerWorkspaceRef,
    filmstripRef,
    handleSlideWheel,
    showLive: () => setTab("live"),
    showQuestions: () => setTab("questions"),
    openShare: () => setShareOpen(true),
    closeShare: () => setShareOpen(false),
    changeQuery: setQuery,
    changeFilter: setFilter,
    selectQuestion: setSelectedId,
    selectQuestionFromList,
    changeSlide,
    endConfirmOpen,
    closeEndConfirm: () => setEndConfirmOpen(false),
    confirmEnd: () => session && runLectureAction(async () => {
      await setStatus(session.id, "ended");
      // 종료를 누른 순간의 값(이 렌더의 클로저)을 보낸다. 기록 실패는 종료를 막거나 되돌리지 않는다.
      void saveAudience(session.id, { audience: audience.total, peakAudience: audience.peak, startedAt: session.startedAt, endedAt: new Date().toISOString(), ...timeline.current });
      setEndConfirmOpen(false);
      router.push(`/admin/session/${session.id}/report`);
    }, t("session.saveLectureError")),
    startPreparedLecture: () => session && runLectureAction(async () => {
      for (const slideId of pendingNotesRef.current.keys()) saveSlideNote(slideId);
      await noteSaveQueueRef.current;
      if (pendingNotesRef.current.size) throw new Error(t("session.saveSpeakerNotesError"));
      await setStatus(session.id, "live");
      router.replace(`/admin/session/${session.id}`);
    }, t("session.saveLectureError")),
    startedToast,
    toggleStatus: () => session && (session.status === "live" ? setEndConfirmOpen(true) : runLectureAction(async () => {
      await setStatus(session.id, "live");
      setStartedToast(true);
    }, t("session.saveLectureError"))),
    togglePresentationAutoplay: () => session && runLectureAction(() => setPresentationAutoplay(session.id, !session.presentationAutoplay), t("session.saveAutoplayError")),
    toggleQuestionPins: () => session && runLectureAction(() => setShowQuestionPins(session.id, !session.showQuestionPins), t("session.savePinSettingError")),
    toggleReactionAllowed: (setting: "allowQuestionReactions" | "allowEmojiReactions") => session && runLectureAction(() => setReactionAllowed(session.id, setting, !session[setting]), t("session.saveReactionSettingError")),
    presentationOptions, liveQuestionId,
    changePresentationOptions: async (patch: Partial<PresentationOptions>) => {
      setActionError(null);
      try { await savePresentationOptions(patch); }
      catch { setActionError(t("session.qrEditError")); }
    },
    changeQuestionDisplayMode: (mode: QuestionDisplayMode) => session && runLectureAction(async () => {
      await setQuestionDisplay(session.id, mode !== "off", mode === "questions" || mode === "bubbles");
      await savePresentationOptions({ questionBubbles: mode === "bubbles" });
    }, t("session.savePinSettingError")),
    changePresentationQrPlacement: (value: string) => {
      if (!session || (value !== "hidden" && !QR_POSITIONS.includes(value as QrPosition))) return;
      runLectureAction(async () => {
        if (value === "hidden") { await setPresentationQrPlacement(session.id, null); return; }
        const corner = PRESENTATION_QR_POSITIONS.find((candidate) => candidate === value);
        await setPresentationQrPlacement(session.id, corner ?? session.presentationQrPosition);
        await savePresentationOptions({ qrPosition: value as QrPosition, qrBasePosition: corner ?? session.presentationQrPosition, qrOffset: null });
      }, t("session.saveQrPositionError"));
    },
    changeNoteDraft,
    saveNoteOnBlur: () => slide && saveSlideNote(slide.id),
    openDeleteSlide: (slideId: string) => {
      setDeleteSlideError(null);
      setDeleteSlideId(slideId);
    },
    closeDeleteSlide,
    confirmDeleteSlide,
    startQuestionPanelResize,
    resizeQuestionPanel,
    finishQuestionPanelResize,
    cancelQuestionPanelResize: () => { resizeStart.current = null; },
    resizeQuestionPanelByKeyboard,
    openPresentation,
    copyJoinLink,
    goHome: () => router.push("/")
  };
}

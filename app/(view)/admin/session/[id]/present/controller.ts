"use client";


import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/app/_controller/provider/auth-context";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useSessions } from "@/app/_controller/provider/session-store";
import { useLectureReactions } from "@/app/_controller/live/use-lecture-reactions";
import { useJoinCode } from "@/app/_controller/live/use-join-code";
import { advancePinPlayback, canRotatePinPlayback, crossedPinMilestone, findIncomingPins, nextPresentationSlide, presentationAutoplayDelay } from "@/app/_model/presentation/presentation-rotation";
import { groupQuestionsBySlide } from "@/app/_model/material/stats";
import type { Question } from "@/app/_model/core/types";
import { classSessionPersistenceEnabled, fetchShownLecture } from "@/app/_service/lecture/class-session-service";
import { usePinCluster } from "../component/pin-cluster-controller";
import { usePinLabelMode } from "@/app/_controller/presentation/use-pin-label-mode";
import { usePresentationOptions } from "@/app/_controller/presentation/use-presentation-options";
import { usePrefetchNeighborSlides } from "@/app/_controller/presentation/use-prefetch-neighbor-slides";
import { useLivePresence } from "@/app/_controller/live/use-live-presence";

const CONTROLS_HIDE_DELAY = 2600;
const PIN_REVEAL_DELAY = 1000;
const LIVE_PIN_HIGHLIGHT_DELAY = 3200;
const PIN_MILESTONE_DISPLAY_DELAY = 3000;
const EMPTY_PLAYBACK = { shownPinIds: [] as string[], activePinId: null as string | null };
type PositionedQuestion = Question & { x: number; y: number };
const EMPTY_POSITIONED_QUESTIONS: PositionedQuestion[] = [];

export function useSessionPresentationController() {
  const { t, locale } = useLanguage();
  const { isAdmin } = useAuth();
  const { id: routeId } = useParams<{ id: string }>();
  const router = useRouter();
  const { sessions, folders, ready: storeReady, loadSessionById, setActiveSession, setCurrentSlide, showLecture, notifyQuestionsChanged } = useSessions();
  const [view, setView] = useState<{ id: string; detachedFrom: string | null }>({ id: routeId, detachedFrom: null });
  const lectureId = view.id;
  const session = sessions.find((item) => item.id === lectureId);
  const [lookedUpId, setLookedUpId] = useState<string | null>(null);
  const ready = storeReady && (Boolean(session) || lookedUpId === lectureId);
  const instructor = !classSessionPersistenceEnabled || (isAdmin && session?.instructorView === true);
  // 같은 브라우저에서 처음 연 발표 창만 슬라이드를 서버에 쓴다. 나머지 창은 이동해도 참여자·진행 창에 영향이 없고, 첫 창이 닫히면 다음 창이 이어받는다.
  // ponytail: Web Locks는 브라우저 단위라 다른 기기에서 연 창은 각자 진행자가 된다. 기기 간 진행자가 필요해지면 DB 진행자 lease로 바꾼다.
  const sessionId = session?.id ?? null;
  // Folder leadership stays with the first window while LIVE continues on another material.
  const presenterScope = session?.folderId ? `presentation-folder:${session.folderId}` : sessionId ? `presentation:${sessionId}` : null;
  const [lockedScope, setLockedScope] = useState<string | null>(null);
  const canControl = Boolean(instructor && !view.detachedFrom && presenterScope && lockedScope === presenterScope);
  const [switchingFile, setSwitchingFile] = useState(false);
  const syncedSlide = session?.currentSlide;
  // 진행 창이 아닌 창은 참여자 화면처럼 발표자 슬라이드를 따라가다가, 직접 넘기면 이 창에서만 바뀐다. 발표자 슬라이드와 다시 만나면 따라가기로 돌아간다.
  const [localSlide, setLocalSlide] = useState<number | null>(null);
  if (localSlide !== null && (canControl || localSlide === syncedSlide)) setLocalSlide(null);
  const showQuestionPins = session?.showQuestionPins ?? false;
  const presentationAutoplay = session?.presentationAutoplay ?? false;
  // LRR-033: 진행 화면이나 다른 창이 자료를 바꾸면 따라간다. 갈 곳은 DB의 "보여 주는 강의"다. 아래 effect 가 최신 동작을 넣는다.
  const followFolderRef = useRef(() => {});
  const followFolder = useCallback(() => followFolderRef.current(), []);
  const { reactions: lectureReactions } = useLectureReactions(sessionId, notifyQuestionsChanged, followFolder);
  const liveReactions = session?.allowEmojiReactions ? lectureReactions : [];
  const sessionTitle = session?.title;
  const currentSlide = localSlide ?? syncedSlide ?? 0;
  const slideCount = session?.slides.length ?? 0;
  const [panel, setPanel] = useState<"files" | "questions" | null>(null);
  const canListQuestions = Boolean(session && (instructor || (!session.instructorView && session.status === "live" && showQuestionPins)));
  const fileItems = useMemo(() => !instructor || !session ? [] : sessions
    .filter((item) => item.folderId === session.folderId && (!classSessionPersistenceEnabled || item.instructorView))
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)), [instructor, session, sessions]);
  const slideListQuestions = useMemo(() => canListQuestions
    ? (session?.questions ?? []).filter((question) => question.slideIndex === currentSlide) : [], [canListQuestions, currentSlide, session?.questions]);
  if ((panel === "files" && !fileItems.length) || (panel === "questions" && !canListQuestions)) setPanel(null);
  const { positionedQuestions, questionsBySlide } = useMemo(() => {
    const questions = (session?.questions ?? []).filter((question): question is PositionedQuestion => question.x !== null && question.y !== null);
    return { positionedQuestions: questions, questionsBySlide: groupQuestionsBySlide(questions) };
  }, [session?.questions]);
  const positionedQuestionIds = useMemo(() => positionedQuestions.map((question) => question.id), [positionedQuestions]);
  const positionedQuestionKey = useMemo(() => positionedQuestionIds.join("|"), [positionedQuestionIds]);
  const pageQuestions = useMemo(
    () => questionsBySlide.get(currentSlide ?? -1) ?? EMPTY_POSITIONED_QUESTIONS,
    [currentSlide, questionsBySlide]
  );
  const currentIndexRef = useRef(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pageQuestionsRef = useRef<PositionedQuestion[]>([]);
  const previousQuestionIdsRef = useRef<string[]>([]);
  const questionSessionIdRef = useRef<string | null>(null);
  const milestoneSessionIdRef = useRef<string | null>(null);
  const highestQuestionCountRef = useRef<number | null>(null);
  const milestoneTimerRef = useRef<number | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(() => typeof document !== "undefined" && Boolean(document.fullscreenElement));
  const [actionError, setActionError] = useState<string | null>(null);

  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [incomingPinIds, setIncomingPinIds] = useState<string[]>([]);
  const liveQuestionId = incomingPinIds[0] ?? null;
  const incomingSlide = positionedQuestions.find((question) => question.id === liveQuestionId)?.slideIndex;
  if (liveQuestionId && incomingSlide !== currentSlide) setIncomingPinIds((ids) => ids.slice(1));
  const arrivalTimer = useRef({ id: null as string | null, remaining: LIVE_PIN_HIGHLIGHT_DELAY });
  const [showQuestionLabels] = usePinLabelMode(lectureId);
  const [presentationOptions, savePresentationOptions] = usePresentationOptions(session);
  const showQuestionBubbles = presentationOptions.questionMode === "bubbles";
  const { expandedIds, highlightedId, highlightPin, clusterQuestions, openCluster, closeCluster } = usePinCluster(session?.slides[currentSlide]?.id, pageQuestions);
  // PIN 선택이나 묶음 팝오버가 열려 있으면 PIN 공개·자동 넘김을 멈춘다.
  const pinFocusId = selectedPinId ?? expandedIds?.[0] ?? null;
  const [pinPlayback, setPinPlayback] = useState({ sessionId, currentSlide, showQuestionPins, presentationAutoplay, showQuestionBubbles, shownPinIds: [] as string[] });
  if (pinPlayback.sessionId !== sessionId || pinPlayback.currentSlide !== currentSlide || pinPlayback.showQuestionPins !== showQuestionPins || pinPlayback.presentationAutoplay !== presentationAutoplay || pinPlayback.showQuestionBubbles !== showQuestionBubbles || (!pinPlayback.shownPinIds.length && pageQuestions.length > 0)) {
    if (pinPlayback.sessionId !== sessionId || pinPlayback.currentSlide !== currentSlide) setPanel(null);
    setPinPlayback({ sessionId, currentSlide, showQuestionPins, presentationAutoplay, showQuestionBubbles, shownPinIds: pageQuestions[0] ? [pageQuestions[0].id] : [] });
    setSelectedPinId(null);
  }
  // LRR-040: 리모컨이 고른 질문. 저장된 값이 바뀔 때만 따라서 가장 나중의 조작이 이긴다(창을 열 때 이미 있던 값은 따르지 않는다).
  const remoteFocusId = session?.presentationOptions?.focusedQuestionId ?? null;
  const [remoteFocus, setRemoteFocus] = useState({ sessionId, id: remoteFocusId });
  if (remoteFocus.sessionId !== sessionId || remoteFocus.id !== remoteFocusId) {
    setRemoteFocus({ sessionId, id: remoteFocusId });
    if (remoteFocus.sessionId === sessionId) {
      if (!remoteFocusId) setSelectedPinId((current) => current === remoteFocus.id ? null : current);
      else if (pageQuestions.some((question) => question.id === remoteFocusId)) setSelectedPinId(remoteFocusId);
    }
  }
  const [pinMilestone, setPinMilestone] = useState<number | null>(null);

  useEffect(() => {
    if (!storeReady || lookedUpId === lectureId || session) return;
    let current = true;
    const finish = () => { if (current) setLookedUpId(lectureId); };
    void loadSessionById(lectureId).then(finish, finish);
    return () => { current = false; };
  }, [loadSessionById, lookedUpId, lectureId, session, storeReady]);

  useEffect(() => {
    setActiveSession(lectureId);
    return () => setActiveSession(null);
  }, [lectureId, setActiveSession]);

  const showFile = useCallback((id: string, detachedFrom: string | null) => {
    setLocalSlide(null);
    setPanel(null);
    setActionError(null);
    setView({ id, detachedFrom });
    window.history.replaceState(null, "", `/admin/session/${encodeURIComponent(id)}/present`);
  }, []);

  const switchFile = async (id: string) => {
    if (switchingFile || id === lectureId || !fileItems.some((item) => item.id === id)) return;
    setSwitchingFile(true);
    setActionError(null);
    try {
      // 진행자 창이 고르면 진행 화면과 청중도 그 자료로 옮긴다. 강의를 시작하거나 끝내지는 않는다.
      if (canControl && session?.folderId) await showLecture(id);
      const following = view.detachedFrom ?? lectureId;
      showFile(id, canControl || id === following ? null : following);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t("presentation.syncDelay"));
    } finally {
      setSwitchingFile(false);
    }
  };

  const shownFolderId = session?.folderId ?? null;
  useEffect(() => {
    // ponytail: 직접 다른 자료를 고른 보조 창은 그 자료의 토픽만 듣는다. 진행자가 그 자료를 지나갈 때만 따라가기로 돌아온다.
    followFolderRef.current = () => {
      if (!shownFolderId) return;
      void fetchShownLecture(shownFolderId).then((shown) => {
        if (!shown || (shown === lectureId && !view.detachedFrom)) return;
        if (!view.detachedFrom || shown === lectureId) showFile(shown, null);
        else setView({ id: lectureId, detachedFrom: shown });
      }).catch((error) => console.error("Shown lecture lookup failed", error));
    };
  }, [lectureId, showFile, shownFolderId, view.detachedFrom]);

  useEffect(() => {
    if (!presenterScope || !instructor || view.detachedFrom) return;
    const release = new AbortController();
    navigator.locks.request(presenterScope, { signal: release.signal }, () => {
      setLockedScope(presenterScope);
      return new Promise<void>((resolve) => release.signal.addEventListener("abort", () => resolve()));
    }).catch(() => { /* 기다리던 중 창을 닫으면 AbortError로 끝난다. */ });
    return () => {
      release.abort();
      setLockedScope(null);
    };
  }, [presenterScope, instructor, view.detachedFrom]);

  useLivePresence(instructor ? sessionId : null, session?.status === "live");

  const playback = useMemo(() => {
    if (!showQuestionPins) return EMPTY_PLAYBACK;
    if (!presentationAutoplay && !showQuestionBubbles) return { shownPinIds: pageQuestions.map((pin) => pin.id), activePinId: null };
    const validIds = new Set(pageQuestions.map((question) => question.id));
    const shownPinIds = pinPlayback.shownPinIds.filter((id) => validIds.has(id));
    if (shownPinIds.length) return { shownPinIds, activePinId: shownPinIds.at(-1) ?? null };
    const firstPinId = pageQuestions[0]?.id ?? null;
    return { shownPinIds: firstPinId ? [firstPinId] : [], activePinId: firstPinId };
  }, [pageQuestions, presentationAutoplay, showQuestionPins, showQuestionBubbles, pinPlayback.shownPinIds]);
  const activeQuestionId = pageQuestions.some((question) => question.id === selectedPinId) ? selectedPinId
    : pageQuestions.some((question) => question.id === liveQuestionId) ? liveQuestionId
    : showQuestionBubbles ? playback.activePinId : null;
  const visibleQuestionIds = showQuestionBubbles ? (activeQuestionId ? [activeQuestionId] : [])
    : incomingPinIds.length > 1 ? pageQuestions.filter((question) => !incomingPinIds.slice(1).includes(question.id)).map((question) => question.id) : undefined;
  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => setControlsVisible(false), CONTROLS_HIDE_DELAY);
  }, []);

  const goToSlide = useCallback((requestedIndex: number) => {
    if (!sessionId || slideCount === 0) return;
    setIncomingPinIds([]);
    const nextIndex = Math.min(Math.max(0, requestedIndex), slideCount - 1);
    if (nextIndex === currentIndexRef.current) return;
    currentIndexRef.current = nextIndex;
    setActionError(null);
    revealControls();
    if (!canControl) {
      setLocalSlide(nextIndex);
      return;
    }
    void setCurrentSlide(sessionId, nextIndex).catch((error) => {
      const detail = error && typeof error === "object" && "message" in error ? String(error.message) : String(error);
      console.error(`Slide state save failed: ${detail}`, error);
      setActionError(t("presentation.syncDelay"));
      revealControls();
    });
  }, [canControl, revealControls, sessionId, setCurrentSlide, slideCount, t]);

  // 따라가는 창이 자동 넘김을 직접 돌리면 매번 따라가기가 풀린다. 진행 창이 넘긴 슬라이드를 받기만 한다.
  const autoplayDelay = presentationAutoplayDelay(
    (canControl || localSlide !== null) && presentationAutoplay,
    showQuestionPins,
    pageQuestions.length,
    playback.shownPinIds.length,
    slideCount,
    panel !== null || pinFocusId !== null || liveQuestionId !== null
  );
  useEffect(() => {
    if (autoplayDelay === null) return;
    const timeout = window.setTimeout(() => goToSlide(nextPresentationSlide(currentSlide, slideCount)), autoplayDelay);
    return () => window.clearTimeout(timeout);
  }, [autoplayDelay, currentSlide, goToSlide, slideCount]);

  useEffect(() => {
    hideTimerRef.current = setTimeout(() => setControlsVisible(false), CONTROLS_HIDE_DELAY);
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (currentSlide == null) return;
    currentIndexRef.current = currentSlide;
  }, [currentSlide]);

  useEffect(() => {
    pageQuestionsRef.current = pageQuestions;
  }, [pageQuestions]);

  // 첫 스냅샷은 새 PIN으로 보지 않는다. 현재 슬라이드에 새로 들어온 PIN만 강조한다.
  useEffect(() => {
    if (!sessionId || pinFocusId || panel) return;
    const previousIds = previousQuestionIdsRef.current;
    previousQuestionIdsRef.current = positionedQuestionIds;
    const firstSnapshot = questionSessionIdRef.current !== sessionId;
    questionSessionIdRef.current = sessionId;
    if (firstSnapshot || !showQuestionPins) { setIncomingPinIds([]); return; }
    const incoming = findIncomingPins(pageQuestions, previousIds);
    if (incoming.length) setIncomingPinIds((current) => [...current, ...incoming.map((pin) => pin.id)]);
    // id 집합이 같으면 질문 본문·답변·공감 변경만으로 강조를 재생하지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [positionedQuestionKey, sessionId, showQuestionPins, pinFocusId, panel]);

  useEffect(() => {
    if (!liveQuestionId || panel || pinFocusId || !showQuestionPins) return;
    if (arrivalTimer.current.id !== liveQuestionId) arrivalTimer.current = { id: liveQuestionId, remaining: LIVE_PIN_HIGHLIGHT_DELAY };
    const started = performance.now();
    const timeout = window.setTimeout(() => setIncomingPinIds((ids) => ids.slice(1)), arrivalTimer.current.remaining);
    return () => {
      window.clearTimeout(timeout);
      arrivalTimer.current.remaining = Math.max(0, arrivalTimer.current.remaining - (performance.now() - started));
    };
  }, [liveQuestionId, panel, pinFocusId, showQuestionPins]);

  const rotateQuestions = useCallback(() => {
    const next = advancePinPlayback(pageQuestionsRef.current, playback.shownPinIds);
    setPinPlayback((current) => ({ ...current, shownPinIds: next.shownPinIds }));
  }, [playback.shownPinIds]);

  useEffect(() => {
    if ((!presentationAutoplay && !showQuestionBubbles) || !showQuestionPins || pageQuestions.length < 2 || panel || pinFocusId || liveQuestionId) return;
    if (presentationAutoplay && !canRotatePinPlayback(showQuestionPins, pageQuestions.length, playback.shownPinIds.length, pinFocusId)) return;
    const interval = window.setInterval(rotateQuestions, showQuestionBubbles ? 3000 : PIN_REVEAL_DELAY);
    return () => window.clearInterval(interval);
  }, [liveQuestionId, panel, pinFocusId, pageQuestions.length, playback.shownPinIds.length, presentationAutoplay, rotateQuestions, showQuestionPins, showQuestionBubbles]);

  useEffect(() => {
    if (!sessionId) return;
    if (!showQuestionPins) {
      highestQuestionCountRef.current = positionedQuestions.length;
      return;
    }
    if (milestoneSessionIdRef.current !== sessionId) {
      milestoneSessionIdRef.current = sessionId;
      highestQuestionCountRef.current = positionedQuestions.length;
      return;
    }
    const highestCount = highestQuestionCountRef.current;
    if (highestCount === null) return;
    highestQuestionCountRef.current = Math.max(highestCount, positionedQuestions.length);
    const milestone = crossedPinMilestone(highestCount, positionedQuestions.length);
    if (milestone === null) return;
    setPinMilestone(milestone);
    if (milestoneTimerRef.current) window.clearTimeout(milestoneTimerRef.current);
    milestoneTimerRef.current = window.setTimeout(() => {
      setPinMilestone((current) => current === milestone ? null : current);
      milestoneTimerRef.current = null;
    }, PIN_MILESTONE_DISPLAY_DELAY);
  }, [positionedQuestions.length, sessionId, showQuestionPins]);

  useEffect(() => () => {
    if (milestoneTimerRef.current) window.clearTimeout(milestoneTimerRef.current);
  }, []);

  useEffect(() => {
    if (!sessionTitle) return;
    const previousTitle = document.title;
    document.title = `${sessionTitle} — ${t("presentation.title")}`;
    return () => { document.title = previousTitle; };
  }, [locale, sessionTitle, t]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      revealControls();
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [revealControls]);

  const toggleFullscreen = useCallback(async () => {
    setActionError(null);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.error(`Fullscreen start failed: ${detail}`, error);
      setActionError(t("presentation.fullscreenError"));
      revealControls();
    }
  }, [revealControls, t]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // 클리커(PageDown/PageUp)는 목록이나 PIN 묶음이 열려 있어도 슬라이드를 넘긴다. 넘어가면 둘 다 닫힌다.
      const clicker = event.key === "PageDown" || event.key === "PageUp";
      if (!session || (panel && !clicker)) return;
      if (event.key === "Escape") {
        setSelectedPinId(null);
        if (expandedIds) closeCluster();
        return;
      }
      if (expandedIds && !clicker) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest("button") && (event.key === " " || event.key === "Enter")) return;
      const isNavigationKey = ["ArrowRight", "PageDown", " ", "ArrowLeft", "PageUp", "Home", "End"].includes(event.key);
      if (event.repeat && isNavigationKey) {
        event.preventDefault();
        return;
      }
      const current = currentIndexRef.current;
      if (event.key === "ArrowRight" || event.key === "PageDown" || event.key === " ") {
        event.preventDefault();
        goToSlide(current + 1);
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        goToSlide(current - 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        goToSlide(0);
      } else if (event.key === "End") {
        event.preventDefault();
        goToSlide(session.slides.length - 1);
      } else if (event.key.toLowerCase() === "f") {
        if (event.repeat) return;
        event.preventDefault();
        revealControls();
        void toggleFullscreen();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expandedIds, closeCluster, goToSlide, panel, revealControls, session, toggleFullscreen]);

  const slide = session?.slides[currentSlide];
  usePrefetchNeighborSlides(session?.slides, currentSlide);
  const joinCode = useJoinCode(session);
  const joinUrl = typeof window === "undefined" || !session ? "" : `${window.location.origin}/join/${joinCode}`;
  const selectPin = (questionId: string) => {
    if (expandedIds?.includes(questionId)) highlightPin(questionId);
    else setSelectedPinId((current) => current === questionId ? null : questionId);
    revealControls();
  };
  const closePresentation = () => {
    if (window.opener) window.close();
    else if (session) router.push(`/admin/session/${session.id}`);
  };

  return {
    t,
    ready,
    panel, setPanel, fileItems, slideListQuestions, canListQuestions, switchFile, switchingFile,
    canControl,
    presenterSlide: localSlide === null ? null : syncedSlide ?? 0,
    returnToPresenter: () => setLocalSlide(null),
    session,
    slide,
    currentSlide,
    selectedPinId,
    joinUrl,
    joinCode,
    pageQuestions,
    visibleQuestionIds,
    activeQuestionId,
    liveQuestionId,
    liveReactions,
    pinMilestone,
    positionedQuestionCount: positionedQuestions.length,
    controlsVisible,
    isFullscreen,
    actionError,
    revealControls,
    selectPin,
    clearPinSelection: () => setSelectedPinId(null),
    showQuestionLabels, presentationOptions, savePresentationOptions,
    folder: folders.find((item) => item.id === session?.folderId) ?? null,
    expandedIds,
    highlightedId,
    highlightPin,
    clusterQuestions,
    openCluster: (ids: string[]) => { setSelectedPinId(null); openCluster(ids); revealControls(); },
    closeCluster,
    toggleFullscreen,
    previousSlide: () => goToSlide(currentIndexRef.current - 1),
    nextSlide: () => goToSlide(currentIndexRef.current + 1),
    goHome: () => router.push("/"),
    goBackToAdmin: () => session && router.push(`/admin/session/${session.id}`),
    closePresentation
  };
}

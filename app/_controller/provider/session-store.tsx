"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/app/_controller/provider/auth-context";
import { useBrowserPreferences } from "@/app/_controller/workspace/use-browser-preferences";
import { defaultQuestionCategorySettings, isParticipantPointAnchor, normalizeClassFolderColorIndex, normalizeClassFolderName, normalizeClassFolderPurpose, normalizeClassFolderPurposeLabel, normalizeQuestionCategorySettings, type ClassFolder, type ClassSession, type CreateClassFolderInput, type ParticipantQuestionInput, type PresentationQrPosition, type Question, type Slide } from "@/app/_model/core/types";
import { withQuestionReaction } from "@/app/_model/lecture/question-reactions";
import { normalizeSessions, patchSession, serializeSessionsForFailureCache } from "@/app/_model/lecture/session";
import { classSessionPersistenceEnabled, showFolderLecture, createClassFolder as persistClassFolder, deleteClassFolder as persistClassFolderDeletion, deleteClassSession as persistSessionDeletion, deleteSessionSlide, fetchLectureSnapshot, fetchLiveSession, fetchLiveSessionById, fetchOwnedClassFolders, fetchOwnedSessions, fetchSessionSlides, markQuestionResolved, moveSessionToFolder as persistSessionFolder, persistSession, postAnswer, updateClassFolder as persistClassFolderUpdate, saveSlideInstructorNote, setQuestionReaction as persistQuestionReaction, submitQuestion, subscribeToLecture, updateLecture, updateQuestion as persistQuestionUpdate, type LectureRealtimeRow } from "@/app/_service/lecture/class-session-service";
import { coalesceRefresh } from "@/app/_model/lecture/live-refresh";
import { LECTURE_MOVED_EVENT, LECTURE_QUESTIONS_CHANGED_EVENT, lectureReactionTopic } from "@/app/_model/lecture/lecture-reactions";
import { publishRealtimeReaction } from "@/app/_service/lecture/realtime-reaction-service";

const STORAGE_KEY = "pin-class-sessions-v1";
const FOLDER_STORAGE_KEY = "pin-class-folders-v1";
const SUPABASE_CACHE_PREFIX = "pin-class-sessions-cache-v2";
const SUPABASE_FOLDER_CACHE_PREFIX = "pin-class-folders-cache-v1";
// 예전 빌드가 시드로 심어 둔 데모 세션. 저장본에 남아 있으면 첫 로드에서 걷어낸다.
const DEMO_SESSION_ID = "demo-session";

type Store = {
  ready: boolean;
  forgetAccount: (userId: string) => void;
  sessions: ClassSession[];
  folders: ClassFolder[];
  createFolder: (input: CreateClassFolderInput) => Promise<ClassFolder>;
  updateFolder: (folderId: string, input: CreateClassFolderInput) => Promise<void>;
  deleteFolder: (folderId: string) => Promise<void>;
  moveSessionToFolder: (sessionId: string, folderId: string | null) => Promise<void>;
  createSession: (input: { folderId: string | null; title: string; fileName: string; slides: Slide[]; sourcePath?: string }) => Promise<ClassSession>;
  deleteSession: (sessionId: string) => Promise<void>;
  deleteSlide: (sessionId: string, slideId: string) => Promise<void>;
  addQuestion: (sessionId: string, question: ParticipantQuestionInput) => Promise<void>;
  updateQuestion: (sessionId: string, questionId: string, values: Pick<Question, "category" | "marker" | "text">) => Promise<void>;
  reactToQuestion: (sessionId: string, questionId: string, reacted: boolean) => Promise<void>;
  answerQuestion: (sessionId: string, questionId: string, answer: string) => Promise<void>;
  resolveQuestion: (sessionId: string, questionId: string) => Promise<void>;
  setCurrentSlide: (sessionId: string, slide: number) => Promise<void>;
  setStatus: (sessionId: string, status: ClassSession["status"]) => Promise<void>;
  setPresentationAutoplay: (sessionId: string, enabled: boolean) => Promise<void>;
  setShowQuestionPins: (sessionId: string, visible: boolean) => Promise<void>;
  setShowQuestionLabels: (sessionId: string, visible: boolean) => Promise<void>;
  setPresentationOptions: (sessionId: string, options: NonNullable<ClassSession["presentationOptions"]>) => Promise<void>;
  setQuestionDisplay: (sessionId: string, pins: boolean, labels: boolean) => Promise<void>;
  setReactionAllowed: (sessionId: string, setting: "allowQuestionReactions" | "allowEmojiReactions", allowed: boolean) => Promise<void>;
  setPresentationQrPlacement: (sessionId: string, position: PresentationQrPosition | null) => Promise<void>;
  updateSlideNote: (sessionId: string, slideId: string, body: string) => Promise<void>;
  loadSessionByCode: (code: string) => Promise<ClassSession | null>;
  loadSessionById: (sessionId: string) => Promise<ClassSession | null>;
  setActiveSession: (sessionId: string | null) => void;
  /**
   * LRR-033: 이 강의를 그 폴더가 "지금 보여 주는 강의"로 저장하고, 진행 화면·발표 화면·청중에게 다시 확인하라고 알린다.
   * 강의 상태(LIVE 여부, 시간)는 바꾸지 않는다. 미분류 자료는 아무것도 하지 않는다. announce: 값이 그대로여도 알린다(강의 시작).
   */
  showLecture: (sessionId: string, announce?: boolean) => Promise<void>;
  /** 다른 참여자의 질문 변경 broadcast 를 받았을 때 활성 세션의 질문 목록 재조회를 예약한다. */
  notifyQuestionsChanged: (sessionId: string) => void;
};

const SessionContext = createContext<Store | null>(null);

const makeCode = () => `PIN${crypto.randomUUID().replaceAll("-", "").slice(0, 6).toUpperCase()}`;
const cacheKey = (userId: string) => `${SUPABASE_CACHE_PREFIX}:${userId}`;
const folderCacheKey = (userId: string) => `${SUPABASE_FOLDER_CACHE_PREFIX}:${userId}`;
const normalizeFolderInput = (input: CreateClassFolderInput) => {
  const purpose = normalizeClassFolderPurpose(input.purpose);
  return {
    name: normalizeClassFolderName(input.name),
    colorIndex: normalizeClassFolderColorIndex(input.colorIndex),
    purpose,
    purposeLabel: normalizeClassFolderPurposeLabel(purpose, input.purposeLabel)
  };
};
const PARTICIPANT_STATUS_POLL_MS = 30_000;
const REALTIME_FALLBACK_POLL_MS = 5_000;
// Realtime 장애는 참여자 전원에게 동시에 오므로 창마다 15~20초 사이 다른 주기로 흩어 백엔드로 한꺼번에 몰리지 않게 한다.
const PARTICIPANT_FALLBACK_POLL_MS = 15_000;
const PARTICIPANT_FALLBACK_SPREAD_MS = 5_000;
const BROADCAST_REFRESH_SPREAD_MS = 10_000;
type LectureSettingPatch = Partial<Pick<ClassSession,
  "status" | "presentationAutoplay" | "showQuestionPins" | "showQuestionLabels" | "presentationOptions" | "showPresentationQr" | "presentationQrPosition" | "allowQuestionReactions" | "allowEmojiReactions" | "startedAt"
>>;

const errorDetail = (error: unknown) => {
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
  return error instanceof Error ? error.message : String(error);
};

const loadOwnedData = () => Promise.all([fetchOwnedSessions(), fetchOwnedClassFolders()]);
const readCachedSessions = (userId: string) => {
  try {
    const cached = window.localStorage.getItem(cacheKey(userId));
    return cached ? normalizeSessions(JSON.parse(cached) as ClassSession[]) : [];
  } catch {
    return [];
  }
};

const readFolders = (key: string) => {
  try {
    const stored = window.localStorage.getItem(key);
    const folders = stored ? JSON.parse(stored) : [];
    return Array.isArray(folders) ? (folders as ClassFolder[]).map((folder, index) => {
      const purpose = normalizeClassFolderPurpose(folder.purpose);
      return {
        ...folder,
        colorIndex: normalizeClassFolderColorIndex(folder.colorIndex, index),
        purpose,
        purposeLabel: normalizeClassFolderPurposeLabel(purpose, folder.purposeLabel)
      };
    }) : [];
  } catch {
    return [];
  }
};

export function SessionStore({ children }: { children: React.ReactNode }) {
  const { loading: authLoading, user, isAdmin } = useAuth();
  const participantRoute = usePathname().startsWith("/join/");
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [folders, setFolders] = useState<ClassFolder[]>([]);
  const [ready, setReady] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const lookups = useRef(new Map<string, Promise<ClassSession | null>>());
  const slideWrites = useRef(new Map<string, Promise<void>>());
  const slideTargets = useRef(new Map<string, number>());
  const lectureSettingTargets = useRef(new Map<string, LectureSettingPatch>());
  const refreshSequences = useRef(new Map<string, number>());
  const refreshTriggers = useRef(new Map<string, () => void>());
  const slideRefreshSequences = useRef(new Map<string, number>());
  const ownerId = useRef<string | null>(null);
  const demoChannelRef = useRef<BroadcastChannel | null>(null);
  const sessionsByIdRef = useRef<ReadonlyMap<string, ClassSession>>(new Map());
  // Started while the profile check runs; taken (and cleared) by the first load after it, so a later load always refetches.
  const earlyOwnedLoad = useRef<{ userId: string; request: ReturnType<typeof loadOwnedData> } | null>(null);
  const authUserId = user?.id ?? null;
  const authIsAnonymous = user?.is_anonymous ?? false;
  const sessionsById = useMemo(() => new Map(sessions.map((session) => [session.id, session])), [sessions]);
  const sessionsByCode = useMemo(() => new Map(sessions.map((session) => [session.code.toLowerCase(), session])), [sessions]);
  const foldersById = useMemo(() => new Map(folders.map((folder) => [folder.id, folder])), [folders]);

  // 화면(자식)의 effect가 같은 커밋에서 이 ref를 읽는다. 자식 effect가 먼저 돌기 때문에 layout 단계에서 맞춰 둔다.
  // (useEffect였을 때는 주소를 직접 연 화면의 showLecture가 옛 목록을 읽어 조용히 건너뛰었다.)
  useLayoutEffect(() => { sessionsByIdRef.current = sessionsById; }, [sessionsById]);

  // demo 모드에서만 localStorage가 기준 데이터다.
  useEffect(() => {
    if (classSessionPersistenceEnabled) return;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    queueMicrotask(() => {
      const restored: ClassSession[] = stored ? JSON.parse(stored) : [];
      setSessions(normalizeSessions(restored).filter((session) => session.id !== DEMO_SESSION_ID));
      setFolders(readFolders(FOLDER_STORAGE_KEY));
      setReady(true);
    });
  }, []);

  // Supabase 모드에서는 현재 강사가 소유한 DB 데이터가 유일한 기준이다.
  // 계정별 localStorage는 DB 조회가 실패했을 때만 쓰는 임시 캐시다.
  useEffect(() => {
    if (!classSessionPersistenceEnabled) return;
    let active = true;
    const signedInInstructor = authUserId && !authIsAnonymous && !participantRoute;
    if (authLoading) {
      // The profile check (/me) and the course graph each cross the network; start the graph beside the check, not after it.
      // The backend still refuses it to a non-instructor, and the result is used only once isAdmin is known.
      if (signedInInstructor && earlyOwnedLoad.current?.userId !== authUserId) {
        const request = loadOwnedData();
        request.catch(() => {});
        earlyOwnedLoad.current = { userId: authUserId, request };
      }
      queueMicrotask(() => { if (active) setReady(false); });
      return () => { active = false; };
    }
    const early = earlyOwnedLoad.current;
    earlyOwnedLoad.current = null;
    if (signedInInstructor && isAdmin) {
      ownerId.current = authUserId;
      queueMicrotask(() => { if (active) setReady(false); });
      void (early?.userId === authUserId ? early.request : loadOwnedData())
        .then(([remote, remoteFolders]) => {
          if (!active) return;
          setSessions(normalizeSessions(remote));
          setFolders(remoteFolders);
          setReady(true);
        })
        .catch((error) => {
          if (!active) return;
          console.error(`Supabase session load failed: ${errorDetail(error)}`, error);
          // The failure cache holds the whole account; parse it only when it is actually needed.
          setSessions(readCachedSessions(authUserId));
          setFolders(readFolders(folderCacheKey(authUserId)));
          setReady(true);
        });
      return () => { active = false; };
    }

    // 로그아웃하거나 익명 수강생으로 바뀌면 이전 강사의 메모리 상태를 노출하지 않는다.
    const hadOwner = Boolean(ownerId.current);
    ownerId.current = null;
    queueMicrotask(() => {
      if (!active) return;
      if (hadOwner) {
        setSessions([]);
        setFolders([]);
      }
      setReady(true);
    });
    return () => { active = false; };
  }, [authIsAnonymous, authLoading, authUserId, isAdmin, participantRoute]);

  const subscriptionKey = activeSessionId && sessionsById.get(activeSessionId)?.courseId ? activeSessionId : "";
  useEffect(() => {
    if (!ready || !classSessionPersistenceEnabled || !subscriptionKey) return;
    const tracked = sessionsById.get(subscriptionKey);
    if (!tracked) return;
    const asAudience = !ownerId.current;
    let active = true;
    let statusPoll: ReturnType<typeof setInterval> | null = null;
    const unsubscribe: Array<() => void> = [];
    const triggers = refreshTriggers.current;
    const refresh = async (session: ClassSession, full = true) => {
      const refreshSequence = (refreshSequences.current.get(session.id) ?? 0) + 1;
      refreshSequences.current.set(session.id, refreshSequence);
      try {
        const latestSession = sessionsByIdRef.current.get(session.id) ?? session;
        const snapshot = await fetchLectureSnapshot(latestSession, asAudience, !full);
        if (!active || !snapshot || refreshSequences.current.get(session.id) !== refreshSequence) return;
        setSessions((current) => patchSession(current, session.id, (item) => {
          const localTarget = slideTargets.current.get(session.id);
          const localSettings = lectureSettingTargets.current.get(session.id);
          return {
            ...item,
            ...snapshot,
            ...localSettings,
            // 발표자가 빠르게 넘기는 동안에는 DB의 중간 페이지가 낙관적 화면을
            // 되돌리지 못하게 한다. 청중은 계속 서버 페이지를 그대로 따른다.
            currentSlide: !asAudience && localTarget !== undefined
              ? item.currentSlide
              : snapshot.currentSlide ?? item.currentSlide
          };
        }));
      } catch (error) { console.error("Supabase realtime refresh failed", error); }
    };
    // 응답이 늦어도 요청이 쌓이지 않도록 재조회는 하나만 실행하고, 그동안 온 요청은 한 번으로 합친다.
    const requestRefresh = coalesceRefresh((full) => active ? refresh(tracked, full) : Promise.resolve());
    const applyLectureUpdate = (session: ClassSession, lecture: LectureRealtimeRow) => {
      if (!active) return;
      setSessions((current) => patchSession(current, session.id, (item) => ({
        ...item,
        currentSlide: !asAudience && slideTargets.current.has(session.id) ? item.currentSlide : lecture.current_page,
        status: lecture.status,
        presentationInteractions: lecture.presentation_interactions,
        presentationAutoplay: lecture.presentation_autoplay,
        showQuestionPins: lecture.show_question_pins,
        showQuestionLabels: lecture.show_question_labels,
        presentationOptions: lecture.presentation_options ?? undefined,
        showPresentationQr: lecture.show_presentation_qr,
        presentationQrPosition: lecture.presentation_qr_position,
        questionCategories: normalizeQuestionCategorySettings(lecture.question_categories),
        allowQuestionReactions: lecture.allow_question_reactions,
        allowEmojiReactions: lecture.allow_emoji_reactions,
        startedAt: lecture.started_at,
        ...lectureSettingTargets.current.get(session.id)
      })));
    };
    const refreshSlides = async (session: ClassSession) => {
      const refreshSequence = (slideRefreshSequences.current.get(session.id) ?? 0) + 1;
      slideRefreshSequences.current.set(session.id, refreshSequence);
      try {
        const latestSession = sessionsByIdRef.current.get(session.id) ?? session;
        const slides = await fetchSessionSlides(latestSession, asAudience);
        if (!active || slideRefreshSequences.current.get(session.id) !== refreshSequence) return;
        setSessions((current) => patchSession(current, session.id, (item) => ({ ...item, slides })));
      } catch (error) { console.error("Supabase slide refresh failed", error); }
    };
    const startPoll = (ms: number) => {
      if (statusPoll) clearInterval(statusPoll);
      // 화면이 꺼진 폰은 쉬고, 다시 켜질 때 한 번에 따라잡는다.
      statusPoll = setInterval(() => { if (document.visibilityState !== "hidden") requestRefresh(true); }, ms);
    };
    const onVisibilityChange = () => { if (document.visibilityState === "visible") requestRefresh(true); };
    const connect = () => {
      try {
        const stop = subscribeToLecture(
          tracked.id,
          tracked.materialVersionId,
          () => requestRefresh(true),
          (lecture) => applyLectureUpdate(tracked, lecture),
          () => void refreshSlides(tracked),
          asAudience,
          // Realtime 연결 한도에 걸리거나 끊기면 폴링으로 따라가고, 다시 붙으면 평소대로 돌아간다.
          (connected) => {
            if (!active) return;
            if (!connected) startPoll(asAudience ? PARTICIPANT_FALLBACK_POLL_MS + Math.random() * PARTICIPANT_FALLBACK_SPREAD_MS : REALTIME_FALLBACK_POLL_MS);
            // Realtime can stay connected while an UPDATE is missed.
            else startPoll(asAudience ? PARTICIPANT_STATUS_POLL_MS : REALTIME_FALLBACK_POLL_MS);
          }
        );
        if (stop) unsubscribe.push(stop);
      } catch (error) { console.error("Supabase authentication failed", error); }
    };
    // fetchOwnedSessions/fetchLiveSession already returned an authoritative snapshot.
    // Re-fetching every lecture here caused O(lecture count) duplicate REST traffic.
    connect();
    document.addEventListener("visibilitychange", onVisibilityChange);
    let broadcastRefresh: ReturnType<typeof setTimeout> | null = null;
    if (asAudience) {
      // 다른 작성자의 questions 행은 RLS 때문에 Postgres Changes 이벤트가 오지 않는다.
      // 제출자가 보낸 broadcast 를 받으면 모두가 같은 순간 몰리지 않도록 0~10초 안에 질문만 다시 읽고,
      // 느린 폴링이 공감 순서·종료 상태·놓친 신호를 보정한다. 창당 예약은 하나라 신호 스팸이 요청을 늘리지 못한다.
      startPoll(PARTICIPANT_STATUS_POLL_MS);
      triggers.set(tracked.id, () => {
        if (broadcastRefresh) return;
        broadcastRefresh = setTimeout(() => { broadcastRefresh = null; requestRefresh(false); }, Math.random() * BROADCAST_REFRESH_SPREAD_MS);
      });
    }
    return () => {
      active = false;
      triggers.delete(tracked.id);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (broadcastRefresh) clearTimeout(broadcastRefresh);
      if (statusPoll) clearInterval(statusPoll);
      unsubscribe.forEach((stop) => stop());
    };
    // Session question changes do not recreate subscriptions; only the stable id set does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, subscriptionKey, participantRoute]);

  // Demo mode: localStorage is the data itself, so every change is written at once.
  useEffect(() => {
    if (!ready || classSessionPersistenceEnabled) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    demoChannelRef.current?.postMessage(sessions);
  }, [sessions, ready]);

  useEffect(() => {
    if (!ready || classSessionPersistenceEnabled) return;
    window.localStorage.setItem(FOLDER_STORAGE_KEY, JSON.stringify(folders));
  }, [folders, ready]);

  // Supabase mode: the failure cache only needs the last state, so it is written when the tab is hidden or closed instead of
  // on every change (2026-11-16: rewriting the whole account on each 5 s poll blocked slow laptops; the largest is 1.19 MB).
  const failureCache = useRef({ ready, sessions, folders });
  useEffect(() => { failureCache.current = { ready, sessions, folders }; }, [ready, sessions, folders]);
  useEffect(() => {
    if (!classSessionPersistenceEnabled) return;
    const save = () => {
      const { ready: loaded, sessions: latest, folders: latestFolders } = failureCache.current;
      // While another account loads, `ready` is false and the previous account's data must not land under the new id.
      if (!loaded || !ownerId.current) return;
      try {
        window.localStorage.setItem(cacheKey(ownerId.current), serializeSessionsForFailureCache(latest));
        window.localStorage.setItem(folderCacheKey(ownerId.current), JSON.stringify(latestFolders));
      } catch (error) { console.error("Session failure cache write failed", error); }
    };
    const onVisibility = () => { if (document.visibilityState === "hidden") save(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", save);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", save);
    };
  }, []);

  useEffect(() => {
    if (classSessionPersistenceEnabled) return;
    const channel = new BroadcastChannel("pin-class-live");
    // 같은 연결로 보내야 이 탭의 이전 상태를 스스로 수신하지 않는다.
    demoChannelRef.current = channel;
    channel.onmessage = (event) => setSessions((current) => {
      const next = normalizeSessions(event.data as ClassSession[]);
      return JSON.stringify(current) === JSON.stringify(next) ? current : next;
    });
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) setSessions(normalizeSessions(JSON.parse(event.newValue)));
      if (event.key === FOLDER_STORAGE_KEY) setFolders(readFolders(FOLDER_STORAGE_KEY));
    };
    window.addEventListener("storage", onStorage);
    return () => { demoChannelRef.current = null; channel.close(); window.removeEventListener("storage", onStorage); };
  }, []);

  const createFolder = useCallback(async (input: CreateClassFolderInput) => {
    const folderInput = normalizeFolderInput(input);
    const folder = classSessionPersistenceEnabled
      ? await persistClassFolder(folderInput)
      : { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...folderInput };
    setFolders((current) => [...current, folder]);
    return folder;
  }, []);

  const createSession = useCallback(async (input: { folderId: string | null; title: string; fileName: string; slides: Slide[]; sourcePath?: string }) => {
    if (input.folderId !== null && !foldersById.has(input.folderId)) {
      throw new Error("강의 자료를 추가할 폴더를 찾지 못했습니다.");
    }
    const materialVersionId = crypto.randomUUID();
    const session: ClassSession = {
      instructorView: true,
      id: crypto.randomUUID(), courseId: crypto.randomUUID(), materialId: crypto.randomUUID(), materialVersionId,
      folderId: input.folderId,
      code: makeCode(), title: input.title, fileName: input.fileName,
      status: "before", currentSlide: 0, presentationInteractions: true, presentationAutoplay: false, showQuestionPins: false, showPresentationQr: false, presentationQrPosition: "bottom-right",
      allowQuestionReactions: false, allowEmojiReactions: false, startedAt: null,
      questionCategories: defaultQuestionCategorySettings(),
      createdAt: new Date().toISOString(), slides: input.slides, questions: []
    };
    if (classSessionPersistenceEnabled) await persistSession(session, input.sourcePath);
    setSessions((current) => [session, ...current]);
    return session;
  }, [foldersById]);

  const updateSession = useCallback((id: string, fn: (session: ClassSession) => ClassSession) => {
    setSessions((current) => current.map((session) => session.id === id ? fn(session) : session));
  }, []);

  const saveLectureSettings = useCallback(async (
    sessionId: string,
    target: LectureSettingPatch,
    rollback: LectureSettingPatch,
    values: Parameters<typeof updateLecture>[1]
  ) => {
    lectureSettingTargets.current.set(sessionId, { ...lectureSettingTargets.current.get(sessionId), ...target });
    updateSession(sessionId, (session) => ({ ...session, ...target }));
    try {
      if (classSessionPersistenceEnabled) await updateLecture(sessionId, values);
    } catch (error) {
      updateSession(sessionId, (session) => ({ ...session, ...rollback }));
      throw error;
    } finally {
      // 이미 시작된 Realtime 조회가 낙관적으로 반영한 값을 되돌리지 못하게 한다.
      refreshSequences.current.set(sessionId, (refreshSequences.current.get(sessionId) ?? 0) + 1);
      const remaining = { ...lectureSettingTargets.current.get(sessionId) };
      (Object.keys(target) as Array<keyof LectureSettingPatch>).forEach((key) => {
        if (remaining[key] === target[key]) delete remaining[key];
      });
      if (Object.keys(remaining).length) lectureSettingTargets.current.set(sessionId, remaining);
      else lectureSettingTargets.current.delete(sessionId);
    }
  }, [updateSession]);

  const notifyQuestionsChanged = useCallback((sessionId: string) => refreshTriggers.current.get(sessionId)?.(), []);

  const loadLiveSession = useCallback((
    key: string,
    existing: ClassSession | undefined,
    fetcher: () => Promise<ClassSession | null>
  ) => {
    if (existing) return Promise.resolve(existing);
    const inflight = lookups.current.get(key);
    if (inflight) return inflight;
    const lookup = fetcher()
      .then((remote) => {
        if (remote) setSessions((current) => current.some((session) => session.id === remote.id) ? current : [remote, ...current]);
        return remote;
      })
      .finally(() => lookups.current.delete(key));
    lookups.current.set(key, lookup);
    return lookup;
  }, []);

  const showLecture = useCallback<Store["showLecture"]>(async (sessionId, announce = false) => {
    const folderId = sessionsByIdRef.current.get(sessionId)?.folderId;
    if (!folderId || !classSessionPersistenceEnabled) return;
    const previous = await showFolderLecture(folderId, sessionId);
    // 이전 강의의 토픽: 그 강의를 보던 창과 청중이 옮겨 온다. 새 강의의 토픽: 그 강의를 기다리던 청중이 들어온다.
    const moved = previous === sessionId ? (announce ? [sessionId] : []) : [previous, sessionId];
    for (const id of moved) {
      if (id) void publishRealtimeReaction(lectureReactionTopic(id), LECTURE_MOVED_EVENT, {}).catch((error) => console.error("Lecture moved signal failed", error));
    }
  }, []);

  // 폴더 색 변경은 백엔드가 받지 않아 이 브라우저에 저장한다(대시보드 폴더 메뉴). 저장소가 그 색을 입혀서 내보내야
  // 사이드바, 폴더 이동·업로드 대화상자 같은 모든 화면이 같은 색을 본다. 서버에서 온 값(folders)은 그대로 둔다.
  const [folderPreferences] = useBrowserPreferences<Record<string, { colorIndex?: number }>>("folders");
  const shownFolders = useMemo(() => folders.map((folder) => {
    const colorIndex = folderPreferences[folder.id]?.colorIndex;
    return colorIndex === undefined || colorIndex === folder.colorIndex ? folder : { ...folder, colorIndex: normalizeClassFolderColorIndex(colorIndex) };
  }), [folderPreferences, folders]);

  const value = useMemo<Store>(() => ({
    ready,
    sessions,
    folders: shownFolders,
    forgetAccount(userId) {
      // pagehide must not write the just-deleted instructor's cache back on redirect.
      if (ownerId.current === userId) ownerId.current = null;
      try {
        localStorage.removeItem(cacheKey(userId));
        localStorage.removeItem(folderCacheKey(userId));
        localStorage.removeItem(`ohpin-onboarding-finished:${userId}`);
        for (const key of Object.keys(localStorage)) {
          if (key.startsWith(`ohpin-preferences:${userId}:`)) localStorage.removeItem(key);
        }
      } catch { /* Browser storage may be blocked. */ }
    },
    createFolder,
    updateFolder: async (folderId, input) => {
      if (!foldersById.has(folderId)) throw new Error("수정할 폴더를 찾지 못했습니다.");
      const folderInput = normalizeFolderInput(input);
      if (classSessionPersistenceEnabled) await persistClassFolderUpdate(folderId, folderInput);
      setFolders((current) => current.map((folder) => folder.id === folderId ? { ...folder, ...folderInput } : folder));
    },
    deleteFolder: async (folderId) => {
      if (!foldersById.has(folderId)) throw new Error("삭제할 폴더를 찾지 못했습니다.");
      if (classSessionPersistenceEnabled) await persistClassFolderDeletion(folderId);
      setFolders((current) => current.filter((folder) => folder.id !== folderId));
      setSessions((current) => current.map((session) => session.folderId === folderId ? { ...session, folderId: null } : session));
    },
    moveSessionToFolder: async (sessionId, folderId) => {
      const session = sessionsById.get(sessionId);
      if (!session) throw new Error("이동할 강의 자료를 찾지 못했습니다.");
      if (folderId !== null && !foldersById.has(folderId)) throw new Error("이동할 폴더를 찾지 못했습니다.");
      if (session.folderId === folderId) return;
      if (classSessionPersistenceEnabled) {
        if (!session.courseId) throw new Error("강의 자료의 저장 정보를 찾지 못했습니다.");
        await persistSessionFolder(session.courseId, folderId);
      }
      updateSession(sessionId, (current) => ({ ...current, folderId }));
    },
    createSession,
    deleteSession: async (sessionId) => {
      const session = sessionsById.get(sessionId);
      if (!session) throw new Error("삭제할 강의 자료를 찾지 못했습니다.");
      let cleanupPending = false;
      if (classSessionPersistenceEnabled) {
        if (!session.courseId) throw new Error("강의 자료의 저장 정보를 찾지 못했습니다.");
        ({ cleanupPending } = await persistSessionDeletion(session.courseId));
      }
      setSessions((current) => current.filter((item) => item.id !== sessionId));
      if (cleanupPending) throw new Error("강의 자료는 삭제됐지만 파일 정리가 대기 중입니다.");
    },
    deleteSlide: async (sessionId, slideId) => {
      const session = sessionsById.get(sessionId);
      if (!session) throw new Error("슬라이드를 삭제할 강의를 찾지 못했습니다.");
      const deletedIndex = session.slides.findIndex((slide) => slide.id === slideId);
      if (deletedIndex < 0) throw new Error("삭제할 슬라이드를 찾지 못했습니다.");
      if (session.slides.length <= 1) throw new Error("마지막 슬라이드는 삭제할 수 없습니다.");

      if (classSessionPersistenceEnabled) {
        const { cleanupPending } = await deleteSessionSlide(slideId);
        const slides = await fetchSessionSlides(session);
        const snapshot = await fetchLectureSnapshot({ ...session, slides });
        updateSession(sessionId, (current) => ({ ...current, slides, ...(snapshot ?? {}) }));
        if (cleanupPending) throw new Error("슬라이드는 삭제됐지만 파일 정리가 대기 중입니다.");
        return;
      }

      updateSession(sessionId, (current) => {
        const slides = current.slides
          .filter((slide) => slide.id !== slideId)
          .map((slide, pageIndex) => ({ ...slide, pageIndex, title: `Slide ${pageIndex + 1}` }));
        const questions = current.questions
          .filter((question) => question.slideIndex !== deletedIndex)
          .map((question) => question.slideIndex > deletedIndex ? { ...question, slideIndex: question.slideIndex - 1 } : question);
        const currentSlide = current.currentSlide > deletedIndex
          ? current.currentSlide - 1
          : current.currentSlide === deletedIndex
            ? Math.min(deletedIndex, slides.length - 1)
            : current.currentSlide;
        return { ...current, slides, questions, currentSlide };
      });
    },
    addQuestion: async (sessionId, input) => {
      const session = sessionsById.get(sessionId);
      if (!session) throw new Error("질문을 남길 강의를 찾지 못했습니다.");
      if (session.status !== "live") throw new Error("종료된 강의에는 질문을 남길 수 없습니다.");
      if (!isParticipantPointAnchor(input)) throw new Error("참여자 질문은 PIN 위치에만 남길 수 있습니다.");
      const question: Question = {
        ...input,
        id: crypto.randomUUID(),
        sessionId,
        status: "unanswered",
        isMine: true,
        reactionCount: 0,
        reactedByMe: false,
        createdAt: new Date().toISOString()
      };
      if (classSessionPersistenceEnabled) {
        await submitQuestion(session, question);
        // 다른 참여자는 RLS 때문에 이 질문의 DB 이벤트를 받지 못하므로 목록을 다시 읽으라고 알린다. 실패해도 보정 폴링이 따라잡는다.
        void publishRealtimeReaction(lectureReactionTopic(sessionId), LECTURE_QUESTIONS_CHANGED_EVENT, {})
          .catch((error) => console.error("Question change broadcast failed", error));
      }
      updateSession(sessionId, (current) => ({
        ...current,
        questions: current.questions.some((item) => item.id === question.id)
          ? current.questions.map((item) => item.id === question.id ? question : item)
          : [question, ...current.questions]
      }));
    },
    updateQuestion: async (sessionId, questionId, values) => {
      if (classSessionPersistenceEnabled) await persistQuestionUpdate(questionId, values);
      updateSession(sessionId, (session) => ({
        ...session,
        questions: session.questions.map((question) => question.id === questionId ? { ...question, ...values } : question)
      }));
    },
    reactToQuestion: async (sessionId, questionId, reacted) => {
      const question = sessionsById.get(sessionId)?.questions.find((item) => item.id === questionId);
      if (!question || question.isMine || question.reactedByMe === reacted) return;
      updateSession(sessionId, (session) => ({
        ...session,
        questions: session.questions.map((item) => item.id === questionId ? withQuestionReaction(item, reacted) : item)
      }));
      try {
        if (classSessionPersistenceEnabled) await persistQuestionReaction(questionId, reacted);
      } catch (error) {
        updateSession(sessionId, (session) => ({
          ...session,
          questions: session.questions.map((item) => item.id === questionId && item.reactedByMe === reacted
            ? withQuestionReaction(item, !reacted)
            : item)
        }));
        throw error;
      }
    },
    answerQuestion: async (sessionId, questionId, answer) => {
      if (classSessionPersistenceEnabled) await postAnswer(questionId, answer);
      updateSession(sessionId, (session) => ({ ...session, questions: session.questions.map((q) => q.id === questionId ? { ...q, answer, status: "answered" } : q) }));
    },
    resolveQuestion: async (sessionId, questionId) => {
      if (classSessionPersistenceEnabled) await markQuestionResolved(questionId);
      updateSession(sessionId, (session) => ({ ...session, questions: session.questions.map((q) => q.id === questionId ? { ...q, status: "resolved" } : q) }));
    },
    setCurrentSlide: async (sessionId, currentSlide) => {
      const session = sessionsById.get(sessionId);
      if (!session) throw new Error("슬라이드를 변경할 강의를 찾지 못했습니다.");
      const nextSlide = Math.min(Math.max(0, currentSlide), Math.max(0, session.slides.length - 1));
      const previousSlide = session.currentSlide;

      // 화면은 즉시 마지막 입력을 반영하고, DB에는 현재 처리 중인 값과 마지막 목표만
      // 저장한다. 빠른 입력 사이의 모든 중간 페이지를 순서대로 쓰지 않는다.
      slideTargets.current.set(sessionId, nextSlide);
      updateSession(sessionId, (current) => ({ ...current, currentSlide: nextSlide }));
      if (!classSessionPersistenceEnabled) {
        slideTargets.current.delete(sessionId);
        return;
      }

      let write = slideWrites.current.get(sessionId);
      if (!write) {
        write = (async () => {
          let savedSlide = previousSlide;
          try {
            while (true) {
              const target = slideTargets.current.get(sessionId);
              if (target === undefined) return;
              await updateLecture(sessionId, { current_page: target });
              savedSlide = target;
              if (slideTargets.current.get(sessionId) === target) return;
            }
          } catch (error) {
            updateSession(sessionId, (current) => ({ ...current, currentSlide: savedSlide }));
            throw error;
          } finally {
            // 이미 시작된 Realtime 조회가 마지막 DB 응답 뒤에 도착해도 폐기한다.
            refreshSequences.current.set(sessionId, (refreshSequences.current.get(sessionId) ?? 0) + 1);
            slideTargets.current.delete(sessionId);
          }
        })();
        slideWrites.current.set(sessionId, write);
        const clearWrite = () => {
          if (slideWrites.current.get(sessionId) === write) slideWrites.current.delete(sessionId);
        };
        void write.then(clearWrite, clearWrite);
      }
      await write;
    },
    setStatus: async (sessionId, status) => {
      const previous = sessionsById.get(sessionId);
      if (!previous) throw new Error("상태를 변경할 강의를 찾지 못했습니다.");
      // BE가 LIVE 시작마다 started_at 을 다시 찍는다. 응답이 오기 전에도 경과 시간이 0부터 가도록 같은 값을 미리 둔다.
      const startedAt = status === "live" ? new Date().toISOString() : previous.startedAt;
      await saveLectureSettings(sessionId, { status, startedAt }, { status: previous.status, startedAt: previous.startedAt }, { status });
      // 시작한 강의가 폴더의 보여 주는 강의가 된다. 저장이 실패해도 강의는 이미 시작됐으므로 시작을 실패로 만들지 않는다.
      if (status === "live") await showLecture(sessionId, true).catch((error) => console.error("Shown lecture save failed", error));
    },
    setPresentationAutoplay: async (sessionId, enabled) => {
      const previous = sessionsById.get(sessionId)?.presentationAutoplay;
      if (previous === undefined) throw new Error("설정을 변경할 강의를 찾지 못했습니다.");
      await saveLectureSettings(sessionId, { presentationAutoplay: enabled }, { presentationAutoplay: previous }, { presentation_autoplay: enabled });
    },
    setShowQuestionPins: async (sessionId, visible) => {
      const previous = sessionsById.get(sessionId)?.showQuestionPins;
      if (previous === undefined) throw new Error("설정을 변경할 강의를 찾지 못했습니다.");
      await saveLectureSettings(sessionId, { showQuestionPins: visible }, { showQuestionPins: previous }, { show_question_pins: visible });
    },
    setPresentationOptions: async (sessionId, options) => {
      const session = sessionsById.get(sessionId);
      if (!session) throw new Error("설정을 변경할 강의를 찾지 못했습니다.");
      await saveLectureSettings(sessionId, { presentationOptions: options }, { presentationOptions: session.presentationOptions }, { presentation_options: options });
    },
    setShowQuestionLabels: async (sessionId, visible) => {
      const session = sessionsById.get(sessionId);
      if (!session) throw new Error("설정을 변경할 강의를 찾지 못했습니다.");
      await saveLectureSettings(sessionId, { showQuestionLabels: visible }, { showQuestionLabels: session.showQuestionLabels ?? false }, { show_question_labels: visible });
    },
    setQuestionDisplay: async (sessionId, pins, labels) => {
      const previous = sessionsById.get(sessionId);
      if (!previous) throw new Error("설정을 변경할 강의를 찾지 못했습니다.");
      await saveLectureSettings(sessionId,
        { showQuestionPins: pins, showQuestionLabels: labels },
        { showQuestionPins: previous.showQuestionPins, showQuestionLabels: previous.showQuestionLabels ?? false },
        { show_question_pins: pins, show_question_labels: labels });
    },
    setReactionAllowed: async (sessionId, setting, allowed) => {
      const previous = sessionsById.get(sessionId)?.[setting];
      if (previous === undefined) throw new Error("설정을 변경할 강의를 찾지 못했습니다.");
      const column = setting === "allowQuestionReactions" ? "allow_question_reactions" : "allow_emoji_reactions";
      await saveLectureSettings(sessionId, { [setting]: allowed }, { [setting]: previous }, { [column]: allowed });
    },
    setPresentationQrPlacement: async (sessionId, position) => {
      const previous = sessionsById.get(sessionId);
      if (!previous) throw new Error("설정을 변경할 강의를 찾지 못했습니다.");
      const showPresentationQr = position !== null;
      const presentationQrPosition = position ?? previous.presentationQrPosition;
      if (previous.showPresentationQr === showPresentationQr && previous.presentationQrPosition === presentationQrPosition) return;
      await saveLectureSettings(
        sessionId,
        { showPresentationQr, presentationQrPosition },
        { showPresentationQr: previous.showPresentationQr, presentationQrPosition: previous.presentationQrPosition },
        { show_presentation_qr: showPresentationQr, presentation_qr_position: presentationQrPosition }
      );
    },
    updateSlideNote: async (sessionId, slideId, body) => {
      if (classSessionPersistenceEnabled) await saveSlideInstructorNote(slideId, body);
      updateSession(sessionId, (session) => ({
        ...session,
        slides: session.slides.map((slide) => slide.id === slideId ? { ...slide, speakerNote: body } : slide)
      }));
    },
    setActiveSession: setActiveSessionId,
    showLecture,
    notifyQuestionsChanged,
    loadSessionByCode: (code) => loadLiveSession(
      `code:${code.toLowerCase()}`,
      sessionsByCode.get(code.toLowerCase()),
      () => fetchLiveSession(code)
    ),
    loadSessionById: (sessionId) => loadLiveSession(
      `id:${sessionId}`,
      sessionsById.get(sessionId),
      () => fetchLiveSessionById(sessionId)
    )
  }), [createFolder, createSession, shownFolders, foldersById, loadLiveSession, notifyQuestionsChanged, ready, saveLectureSettings, sessions, sessionsByCode, sessionsById, showLecture, updateSession]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSessions() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSessions must be used inside SessionStore");
  return value;
}

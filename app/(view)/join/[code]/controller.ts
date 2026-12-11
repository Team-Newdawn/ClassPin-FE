"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { useParams } from "next/navigation";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { useSessions } from "@/app/_controller/provider/session-store";
import { useHorizontalSlideWheel } from "@/app/_controller/presentation/use-horizontal-slide-wheel";
import { useLectureReactions } from "@/app/_controller/live/use-lecture-reactions";
import { useAudienceHeartbeat } from "@/app/_controller/live/use-live-audience";
import { LECTURE_REACTION_EVENT, lectureReactionTopic, type LectureReactionEmoji } from "@/app/_model/lecture/lecture-reactions";
import { questionsByEmpathy, questionsByNewest } from "@/app/_model/lecture/question-reactions";
import { groupQuestionsBySlide } from "@/app/_model/material/stats";
import { visibleJoinPins } from "@/app/_model/lecture/pin-clusters";
import { LectureClosedError, QuestionRateLimitError, resolveJoinTarget } from "@/app/_service/lecture/class-session-service";
import { publishRealtimeReaction } from "@/app/_service/lecture/realtime-reaction-service";
import { acceptsQuestionCategory, enabledQuestionCategories, type Question, type QuestionCategory, type QuestionMarker } from "@/app/_model/core/types";
import { usePrefetchNeighborSlides } from "@/app/_controller/presentation/use-prefetch-neighbor-slides";

type StudentTool = "pin" | "emoji";
type QuestionSort = "empathy" | "newest";

type DraftQuestion = {
  x: number;
  y: number;
  category: QuestionCategory;
  marker: QuestionMarker;
  text: string;
};
const EMPTY_QUESTIONS: Question[] = [];
const JOIN_RETRY_LIMIT = 5;
// 보여 주는 강의가 바뀌면 참여자 전원이 새 강의를 한꺼번에 불러오므로 사람마다 이 시간 안에서 다르게 기다린다.
const JOIN_MOVE_JITTER_MS = 5_000;
// 이모지 하나가 참여자 전원에게 퍼지므로 연타가 N²로 불어나지 않게 사람마다 1초에 하나만 보낸다.
const EMOJI_REACTION_INTERVAL_MS = 1_000;

/** 닉네임 최대 글자 수. 백엔드 제약(`questions.author_name`)과 같은 값이어야 한다. */
export const NICKNAME_MAX_LENGTH = 20;

// 입장이 몰려 서버가 잠시 밀릴 때 모두가 같은 순간 다시 두드리지 않도록 사람마다 다른 시간을 기다린다.
const joinRetryDelay = (attempt: number) => Math.min(16_000, 1_000 * 2 ** attempt) + Math.random() * 3_000;
// 자료가 바뀌면 참여자 전원이 새 강의를 한꺼번에 불러오므로 사람마다 이 시간 안에서 다르게 기다린다.

/** 탭이 보이는 동안 사람마다 다른 15~20초 간격으로 부르고, 탭이 다시 보이면 바로 한 번 부른다. */
function useVisiblePoll(enabled: boolean, run: () => void) {
  useEffect(() => {
    if (!enabled) return;
    const tick = () => { if (document.visibilityState === "visible") run(); };
    const timer = setInterval(tick, 15_000 + Math.random() * 5_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [enabled, run]);
}

/**
 * LRR-031: 주소의 접속 코드(폴더 코드 또는 강의 코드)가 지금 이어지는 강의 코드를 찾는다.
 * LIVE 강의가 없으면 기다리며 다시 묻고, 한 번 강의에 들어간 뒤에는 다른 LIVE 강의가 생길 때만 옮긴다.
 * ponytail: 기다리는 탭마다 15~20초에 한 번 묻는다. 대기 인원이 수천 명이 되면 폴더 토픽 broadcast로 바꾼다.
 */
export function useJoinTarget() {
  const { t } = useLanguage();
  const entry = useParams<{ code: string }>().code;
  // undefined: 찾는 중, null: 없는 코드, code 가 null: 들어갈 LIVE 강의 없음(lecture 가 있으면 그 강의의 시작을 기다린다).
  const [target, setTarget] = useState<{ code: string | null; lecture?: string } | null>();
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const settled = useRef(false);
  const recheck = useCallback(() => setRound((value) => value + 1), []);
  // LRR-034: 보여 주는 강의가 바뀌었다는 신호. 어디로 갈지는 신호가 아니라 접속 코드를 다시 물어서 정한다.
  const move = useCallback(() => { setTimeout(recheck, Math.random() * JOIN_MOVE_JITTER_MS); }, [recheck]);
  // 시작 전인 강의를 기다리는 동안에도 그 강의의 토픽을 들어서, 강의가 시작되거나 강사가 다른 자료로 가면 바로 안다.
  useLectureReactions(target && !target.code ? target.lecture ?? null : null, undefined, move);

  useEffect(() => {
    let active = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const ask = (attempt: number) => void resolveJoinTarget(entry)
      .then((next) => {
        if (!active) return;
        settled.current = true;
        // 듣던 강의가 끝났을 뿐이면 종료 화면을 그대로 둔다. 폴더가 다른 강의를 보여 주면 그 강의로(시작 전이면 대기 화면으로) 옮긴다.
        setTarget((current) => next?.code || !current?.code || (next?.lecture && next.lecture !== current.lecture) ? next : current);
      })
      .catch((error: unknown) => {
        if (!active) return;
        // 이미 화면이 떠 있으면 다음 확인이 다시 묻는다. 처음 들어올 때만 여기서 다시 시도한다.
        if (settled.current) return;
        if (attempt < JOIN_RETRY_LIMIT) retry = setTimeout(() => ask(attempt + 1), joinRetryDelay(attempt));
        else {
          console.error("Join target lookup failed", error);
          setFailed(true);
        }
      });
    ask(0);
    return () => { active = false; clearTimeout(retry); };
  }, [entry, round]);

  useVisiblePoll(Boolean(target && !target.code), recheck);
  return { t, entry, target, failed, move, recheck, retry: () => { setFailed(false); recheck(); } };
}

export function useJoinSessionController(code: string, { move, recheck }: Pick<ReturnType<typeof useJoinTarget>, "move" | "recheck">) {
  const { t, timeAgo } = useLanguage();
  const finalHref = `/join/${encodeURIComponent(code)}/final`;
  const { sessions, ready, addQuestion, updateQuestion, reactToQuestion, loadSessionByCode, setActiveSession, notifyQuestionsChanged } = useSessions();
  const session = useMemo(() => sessions.find((item) => item.code.toLowerCase() === code.toLowerCase()), [code, sessions]);
  const { reactions: lectureReactions, addReaction } = useLectureReactions(session?.id ?? null, notifyQuestionsChanged, move);
  useAudienceHeartbeat(session?.status === "live" ? session.id : null);
  const [activeTool, setActiveTool] = useState<StudentTool>("pin");
  const [slideIndex, setSlideIndex] = useState<number | null>(null);
  const [draftQuestions, setDraftQuestions] = useState<Record<string, DraftQuestion>>({});
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [viewingQuestionId, setViewingQuestionId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // 비우면 익명이다. 이 페이지를 여는 동안 기억해서 다음 PIN에도 채워 둔다.
  const [nickname, setNickname] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [lookupDone, setLookupDone] = useState(false);
  const [lookupError, setLookupError] = useState(false);
  const [lookupClosed, setLookupClosed] = useState(false);
  const [lookupAttempt, setLookupAttempt] = useState(0);
  // 고른 PIN: 질문 하나(ids 1개) 또는 PIN 묶음. 고른 슬라이드를 떠나면 풀린다.
  const [selection, setSelection] = useState<{ slide: number; ids: string[] } | null>(null);
  const [questionSort, setQuestionSort] = useState<QuestionSort>("empathy");
  const [questionScope, setQuestionScope] = useState<"slide" | "all">("slide");
  const [pendingReactionIds, setPendingReactionIds] = useState<Set<string>>(new Set());
  const [reactionError, setReactionError] = useState<string | null>(null);
  const [emojiError, setEmojiError] = useState<string | null>(null);
  const [captureShielded, setCaptureShielded] = useState(false);
  const pinDragged = useRef(false);
  const lastEmojiSentAt = useRef(0);
  const pinDragStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 1000);
    return () => clearTimeout(timer);
  }, [toast]);

  // ponytail: browsers cannot block OS screenshots; cover the page on focus loss and screenshot shortcuts.
  useEffect(() => {
    const shield = () => setCaptureShielded(true);
    const shieldShortcut = (event: KeyboardEvent) => {
      if (event.key === "PrintScreen") void navigator.clipboard?.writeText("").catch(() => undefined);
      if (event.key === "PrintScreen" || (event.metaKey && event.shiftKey)) shield();
    };
    window.addEventListener("blur", shield);
    window.addEventListener("keydown", shieldShortcut);
    window.addEventListener("keyup", shieldShortcut);
    return () => {
      window.removeEventListener("blur", shield);
      window.removeEventListener("keydown", shieldShortcut);
      window.removeEventListener("keyup", shieldShortcut);
    };
  }, []);

  useEffect(() => {
    if (!ready || lookupDone || session) return;
    let retry: ReturnType<typeof setTimeout> | undefined;
    void loadSessionByCode(code)
      .then(() => setLookupDone(true))
      .catch((error: unknown) => {
        if (error instanceof LectureClosedError) setLookupClosed(true);
        else if (lookupAttempt < JOIN_RETRY_LIMIT) {
          retry = setTimeout(() => setLookupAttempt(lookupAttempt + 1), joinRetryDelay(lookupAttempt));
          return;
        } else {
          console.error("Live session lookup failed", error);
          setLookupError(true);
        }
        setLookupDone(true);
      });
    return () => clearTimeout(retry);
  }, [loadSessionByCode, lookupAttempt, lookupDone, code, ready, session]);

  useEffect(() => {
    setActiveSession(session?.id ?? null);
    return () => setActiveSession(null);
  }, [session?.id, setActiveSession]);

  const current = slideIndex ?? session?.currentSlide ?? 0;
  if (selection && selection.slide !== current) setSelection(null);
  usePrefetchNeighborSlides(session?.slides, current);
  const questionsBySlide = useMemo(() => groupQuestionsBySlide(session?.questions ?? []), [session?.questions]);
  const questionsById = useMemo(() => new Map(session?.questions.map((question) => [question.id, question])), [session?.questions]);
  const hasOwnQuestions = useMemo(() => session?.questions.some((question) => question.isMine) ?? false, [session?.questions]);
  const slideQuestions = useMemo(() => questionsBySlide.get(current) ?? EMPTY_QUESTIONS, [current, questionsBySlide]);
  const slidePins = useMemo(() => visibleJoinPins(slideQuestions, session?.showQuestionPins ?? false), [session?.showQuestionPins, slideQuestions]);
  const submittedQuestions = useMemo(() => {
    const questions = questionScope === "all" ? session?.questions ?? EMPTY_QUESTIONS : slideQuestions;
    return questionSort === "empathy" ? questionsByEmpathy(questions) : questionsByNewest(questions);
  }, [questionScope, questionSort, session?.questions, slideQuestions]);

  const handleSlideWheel = useHorizontalSlideWheel({
    currentIndex: current,
    slideCount: session?.slides.length ?? 0,
    onIndexChange: (index) => {
      setSlideIndex(index);
      setComposerOpen(false);
      setEditingQuestionId(null);
      setViewingQuestionId(null);
    }
  });

  // 듣던 강의가 끝나면 같은 폴더에서 다음 강의가 시작되는지 지켜본다.
  useVisiblePoll(session ? session.status !== "live" : lookupClosed, recheck);

  if (!ready || (!session && !lookupDone)) return { state: "loading" as const };
  if (lookupError) return { state: "failed" as const, t, retry: () => { setLookupError(false); setLookupAttempt(0); setLookupDone(false); } };
  if (!session && lookupClosed) return { state: "ended" as const, finalHref, t };
  if (!session) return { state: "missing" as const, t };
  if (session.status !== "live") return { state: "ended" as const, finalHref, t };

  const slide = session.slides[current] ?? session.slides[0];
  if (!slide) return { state: "missing" as const, t };
  const draftQuestion = draftQuestions[slide.id];
  const selectedQuestions = selection?.ids.flatMap((id) => questionsById.get(id) ?? []) ?? EMPTY_QUESTIONS;
  const selectedQuestionId = selection?.ids.length === 1 ? selection.ids[0] : null;
  const viewed = questionsById.get(viewingQuestionId ?? "");
  const viewingQuestion = viewed?.slideIndex === current ? viewed : null;
  // ponytail: 질문 유형 선택 UI는 숨기고 강의에서 켜진 첫 유형을 고정 주입한다. BE·DB가 category를 요구하지 않게 되면 필드째 삭제한다.
  const defaultCategory = enabledQuestionCategories(session.questionCategories)[0] ?? "concept";
  const draftText = draftQuestion?.text ?? "";

  const placeDraftTag = (x: number, y: number) => {
    setEditingQuestionId(null);
    setViewingQuestionId(null);
    setSubmitError(null);
    setDraftQuestions((currentDrafts) => {
      const currentDraft = currentDrafts[slide.id];
      return {
        ...currentDrafts,
        [slide.id]: {
          x,
          y,
          category: currentDraft?.category ?? defaultCategory,
          marker: currentDraft?.marker ?? "pin",
          text: currentDraft?.text ?? ""
        }
      };
    });
    setComposerOpen(true);
  };



  const selectQuestion = (questionId: string) => {
    const question = questionsById.get(questionId);
    if (!question) return;
    if (activeTool === "emoji") setActiveTool("pin");
    setSelection(selectedQuestionId === question.id ? null : { slide: question.slideIndex, ids: [question.id] });
    if (question.slideIndex !== current) setSlideIndex(question.slideIndex);
  };
  const selectCluster = (ids: string[]) => {
    if (activeTool === "emoji") setActiveTool("pin");
    setSelection(selection?.ids.join() === ids.join() ? null : { slide: current, ids });
  };
  const clearSelection = () => setSelection(null);
  const startEditingQuestion = (questionId: string) => {
    const question = questionsById.get(questionId);
    if (!question) return;
    setSelection({ slide: question.slideIndex, ids: [question.id] });
    const questionSlide = session.slides[question.slideIndex];
    if (!questionSlide) return;
    if (question.slideIndex !== current) setSlideIndex(question.slideIndex);
    if (!question.isMine) return;
    if (question.status !== "unanswered" || question.answer) {
      setEditingQuestionId(null);
      setViewingQuestionId(question.id);
      setSubmitError(null);
      setComposerOpen(true);
      return;
    }
    if (question.x === null || question.y === null) return;
    setDraftQuestions((currentDrafts) => ({
      ...currentDrafts,
      [questionSlide.id]: {
        x: question.x!,
        y: question.y!,
        category: acceptsQuestionCategory(session.questionCategories, question.category) ? question.category : defaultCategory,
        marker: question.marker,
        text: question.text
      }
    }));
    setEditingQuestionId(question.id);
    setViewingQuestionId(null);
    setSubmitError(null);
    setComposerOpen(true);
  };

  const updateDraftText = (text: string) => {
    setDraftQuestions((currentDrafts) => {
      const currentDraft = currentDrafts[slide.id];
      if (!currentDraft) return currentDrafts;
      return { ...currentDrafts, [slide.id]: { ...currentDraft, text } };
    });
  };

  const clearDraftQuestion = () => {
    setDraftQuestions((currentDrafts) => {
      if (!currentDrafts[slide.id]) return currentDrafts;
      const nextDrafts = { ...currentDrafts };
      delete nextDrafts[slide.id];
      return nextDrafts;
    });
  };

  const startMovingDraftTag = (event: PointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    pinDragged.current = false;
    pinDragStart.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveDraftTag = (event: PointerEvent<HTMLButtonElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const canvas = event.currentTarget.closest(".slide-canvas")?.getBoundingClientRect();
    if (!canvas) return;
    const start = pinDragStart.current;
    if (!pinDragged.current && start && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 4) return;
    pinDragged.current = true;
    const x = Math.min(1, Math.max(0, (event.clientX - canvas.left) / canvas.width));
    const y = Math.min(1, Math.max(0, (event.clientY - canvas.top) / canvas.height));
    setDraftQuestions((currentDrafts) => {
      const currentDraft = currentDrafts[slide.id];
      if (!currentDraft) return currentDrafts;
      return { ...currentDrafts, [slide.id]: { ...currentDraft, x, y } };
    });
  };

  const finishMovingDraftTag = (event: PointerEvent<HTMLButtonElement>) => {
    moveDraftTag(event);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    pinDragStart.current = null;
  };

  const openDraftComposer = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!pinDragged.current) setComposerOpen(true);
    pinDragged.current = false;
  };

  const submit = async () => {
    if (!draftQuestion || submitting) return;
    const values = {
      category: draftQuestion.category,
      marker: draftQuestion.marker,
      text: draftQuestion.text.trim() || t("student.emptyQuestionText")
    };
    setSubmitError(null);
    setSubmitting(true);
    try {
      if (editingQuestionId) {
        await updateQuestion(session.id, editingQuestionId, values);
      } else {
        await addQuestion(session.id, {
          slideIndex: current,
          anchorKind: "point",
          x: draftQuestion.x,
          y: draftQuestion.y,
          width: null,
          height: null,
          path: null,
          authorName: nickname.trim().slice(0, NICKNAME_MAX_LENGTH) || null,
          ...values
        });
      }
      clearDraftQuestion();
      setEditingQuestionId(null);
      setComposerOpen(false);
      setToast(t(editingQuestionId ? "student.edited" : "student.pinnedToast"));
    } catch (error) {
      const detail = error && typeof error === "object" && "message" in error ? String(error.message) : String(error);
      console.error(`Question save failed: ${detail}`, error);
      setSubmitError(error instanceof QuestionRateLimitError ? t("student.rateLimited") : editingQuestionId ? t("student.editError") : t("student.saveError"));
    } finally {
      setSubmitting(false);
    }
  };

  const closeComposer = () => {
    if (editingQuestionId) clearDraftQuestion();
    setEditingQuestionId(null);
    setViewingQuestionId(null);
    setSubmitError(null);
    setComposerOpen(false);
    if (composerOpen) (document.querySelector<HTMLButtonElement>(".draft-pin, .question-pin.selected") ?? document.querySelector<HTMLButtonElement>(".student-fab"))?.focus();
  };


  const selectTool = (tool: StudentTool) => {
    if (tool !== activeTool) {
      clearDraftQuestion();
      setEditingQuestionId(null);
      setViewingQuestionId(null);
      setSubmitError(null);
      setComposerOpen(false);
    }
    setActiveTool(tool);
  };

  const changeSlide = (index: number) => {
    setSlideIndex(index);
    setSelection(null);
    closeComposer();
  };

  const syncToLiveSlide = () => {
    setSlideIndex(null);
    setSelection(null);
    closeComposer();
  };

  const selectQuestionSort = (sort: string) => {
    if (sort === "empathy" || sort === "newest") setQuestionSort(sort);
  };

  const toggleQuestionReaction = async (question: Question) => {
    if (question.isMine || pendingReactionIds.has(question.id)) return;
    setReactionError(null);
    setPendingReactionIds((currentIds) => new Set(currentIds).add(question.id));
    try {
      await reactToQuestion(session.id, question.id, !question.reactedByMe);
    } catch (error) {
      console.error("Question empathy update failed", error);
      setReactionError(t("student.empathyError"));
    } finally {
      setPendingReactionIds((currentIds) => {
        const nextIds = new Set(currentIds);
        nextIds.delete(question.id);
        return nextIds;
      });
    }
  };

  const sendEmojiReaction = async (emoji: LectureReactionEmoji) => {
    const now = Date.now();
    if (now - lastEmojiSentAt.current < EMOJI_REACTION_INTERVAL_MS) return;
    lastEmojiSentAt.current = now;
    setEmojiError(null);
    const reaction = { id: crypto.randomUUID(), emoji };
    addReaction(reaction);
    try {
      await publishRealtimeReaction(lectureReactionTopic(session.id), LECTURE_REACTION_EVENT, reaction);
    } catch (error) {
      console.error("Lecture emoji reaction failed", error);
      setEmojiError(t("student.reactionError"));
    }
  };

  return {
    state: "live" as const,
    t,
    timeAgo,
    hasOwnQuestions,
    finalHref,
    session,
    liveReactions: session.allowEmojiReactions ? lectureReactions : [],
    // 이모지 도구를 연 채 강사가 이모지를 끄면 토글이 사라지므로 PIN 도구로 되돌린다.
    activeTool: session.allowEmojiReactions ? activeTool : "pin" as const,
    slideIndex,
    current,
    slide,
    draftQuestion,
    draftText,
    nickname,
    setNickname,
    editingQuestionId,
    viewingQuestion,
    submitting,
    submitError,
    composerOpen,
    toast,
    selectedQuestionId,
    // 고른 PIN 묶음(질문 2개 이상). 시트는 selectedQuestions만 보인다.
    selectedClusterIds: selection && selection.ids.length > 1 ? selection.ids : undefined,
    selectedQuestions,
    slidePins,
    questionSort,
    questionScope,
    setQuestionScope,
    captureShielded,
    setCaptureShielded,
    slideQuestions,
    submittedQuestions,
    pendingReactionIds,
    reactionError,
    emojiError,
    handleSlideWheel,
    placeDraftTag,
    startEditingQuestion,
    selectQuestion,
    selectCluster,
    clearSelection,
    updateDraftText,
    startMovingDraftTag,
    moveDraftTag,
    finishMovingDraftTag,
    openDraftComposer,
    submit,
    closeComposer,
    selectTool,
    changeSlide,
    syncToLiveSlide,
    selectQuestionSort,
    toggleQuestionReaction,
    sendEmojiReaction
  };
}

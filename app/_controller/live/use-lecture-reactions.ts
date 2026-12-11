"use client";

import { useMemo } from "react";
import { useRealtimeReactions } from "@/app/_controller/live/use-realtime-reactions";
import {
  LECTURE_MOVED_EVENT,
  LECTURE_QUESTIONS_CHANGED_EVENT,
  LECTURE_REACTION_EMOJIS,
  LECTURE_REACTION_EVENT,
  lectureReactionTopic
} from "@/app/_model/lecture/lecture-reactions";

/** 강의 토픽 하나로 이모지 반응과 두 신호(질문 변경, 보여 주는 강의 변경)를 받는다. 두 handler 는 안정적인 참조여야 한다. */
export function useLectureReactions(lectureId: string | null, onQuestionsChanged?: (lectureId: string) => void, onMoved?: () => void) {
  const signals = useMemo(() => [
    ...(onQuestionsChanged ? [{ event: LECTURE_QUESTIONS_CHANGED_EVENT, handler: onQuestionsChanged }] : []),
    ...(onMoved ? [{ event: LECTURE_MOVED_EVENT, handler: onMoved }] : []),
  ], [onMoved, onQuestionsChanged]);
  return useRealtimeReactions({
    scopeId: lectureId,
    topic: lectureId ? lectureReactionTopic(lectureId) : null,
    event: LECTURE_REACTION_EVENT,
    allowedEmojis: LECTURE_REACTION_EMOJIS,
    errorLabel: "Lecture reaction",
    signals
  });
}

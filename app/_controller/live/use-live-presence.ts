"use client";

import { useEffect } from "react";
import { markLecturePresence } from "@/app/_service/lecture/class-session-service";

const PRESENCE_MS = 60_000;

/**
 * LIVE 플레이어나 발표 창이 열려 있는 동안 1분마다 서버에 알린다.
 * 뒤로 가기, 탭·브라우저 닫기, 노트북 덮기로 신호가 10분 끊기거나 LIVE가 12시간을 넘으면 서버(pg_cron)가 강의를 종료한다.
 */
export function useLivePresence(lectureId: string | null, live: boolean) {
  useEffect(() => {
    if (!lectureId || !live) return;
    const send = () => void markLecturePresence(lectureId).catch((error) => console.error("LIVE presence failed", error));
    send();
    const timer = setInterval(send, PRESENCE_MS);
    return () => clearInterval(timer);
  }, [lectureId, live]);
}

"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { fetchOnboardingStatus, finishOnboarding, markTutorialSeen, TUTORIAL_SEEN_KEY, type OnboardingFinishReason } from "@/app/_service/auth/auth-service";
import { toggleChoice, type OnboardingAnswers, type SessionSize } from "@/app/_model/core/onboarding";

const doneKey = (userId: string) => `ohpin-onboarding-finished:${userId}`;
const STEP_KEYS = ["sessionRoles", "usagePurposes", "sessionSize", "difficulties"] as const;

/**
 * 강사 계정이 온보딩 설문 대상인지 알려 준다. `required`가 undefined 면 확인 중이다.
 * finished 는 계정에서 다시 바뀌지 않으므로, 설문을 끝낸 브라우저는 다시 묻지 않는다.
 * not_required 는 매번 다시 묻는다. 백엔드의 출시 기준 시각을 옮기면 기존 강사도 대상이 될 수 있다.
 * 조회나 저장소가 실패하면 설문 없이 통과시킨다. 설문은 접근 권한이 아니다.
 */
export function useOnboardingGate(userId: string | undefined) {
  const [checked, setChecked] = useState<{ userId: string; required: boolean } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    Promise.resolve()
      .then(() => (localStorage.getItem(doneKey(userId)) ? "finished" : fetchOnboardingStatus()))
      .then((status) => {
        if (status === "finished") localStorage.setItem(doneKey(userId), "1");
        return status === "required";
      })
      .catch(() => false)
      .then((required) => { if (active) setChecked({ userId, required }); });
    return () => { active = false; };
  }, [userId]);

  return {
    required: checked && checked.userId === userId ? checked.required : undefined,
    finish: () => {
      if (!userId) return;
      try { localStorage.setItem(doneKey(userId), "1"); } catch { /* 저장소를 못 써도 서버가 finished 를 돌려준다. */ }
      setChecked({ userId, required: false });
    },
  };
}

/** 튜토리얼을 아직 보지 않은 계정이면 `open`이 true 다. `close`는 화면에서 바로 닫고 계정에 '본 것'으로 적는다. */
export function useTutorialGate(user: User | null | undefined) {
  const [closed, setClosed] = useState(false);
  return {
    open: !!user && !user.user_metadata?.[TUTORIAL_SEEN_KEY] && !closed,
    close: () => {
      setClosed(true);
      void markTutorialSeen().catch(() => {});
    },
  };
}

/** 설문 4문항의 진행과 저장. 저장은 마지막 문항을 지나거나 '바로 시작하기'를 누를 때 한 번 한다. */
export function useOnboardingSurvey(onDone: () => void) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<OnboardingAnswers>({ sessionRoles: [], usagePurposes: [], sessionSize: null, difficulties: [] });
  // 3/4의 인원 칸에 보이는 값. 다른 선택지를 골라도 남는다.
  const [count, setCount] = useState(10);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const save = async (final: OnboardingAnswers, finishReason: OnboardingFinishReason) => {
    setSaving(true);
    setFailed(false);
    try {
      await finishOnboarding(final, finishReason);
      onDone();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  // '질문 건너뛰기'는 이 문항의 답을 비운다. 마지막 문항에서는 저장한다.
  const advance = (skip: boolean) => {
    const key = STEP_KEYS[step];
    const final = skip ? { ...answers, [key]: key === "sessionSize" ? null : [] } : answers;
    setAnswers(final);
    if (step === STEP_KEYS.length - 1) void save(final, "completed");
    else setStep(step + 1);
  };

  return {
    step, answers, count, saving, failed,
    toggle: (key: "sessionRoles" | "usagePurposes" | "difficulties", code: string) =>
      setAnswers({ ...answers, [key]: toggleChoice<string>(answers[key], code) } as OnboardingAnswers),
    // 고른 선택지를 다시 누르면 답을 비운다.
    chooseSize: (size: SessionSize) => setAnswers({ ...answers, sessionSize: answers.sessionSize?.kind === size.kind ? null : size }),
    stepCount: (delta: number) => {
      const next = Math.min(290, Math.max(10, count + delta));
      setCount(next);
      setAnswers({ ...answers, sessionSize: { kind: "count", count: next } });
    },
    next: () => advance(false),
    skip: () => advance(true),
    startNow: () => void save(answers, "started_early"),
  };
}

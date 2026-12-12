/** 신규 강사 온보딩 설문의 고정 코드. 백엔드 `OnboardingRequest`와 같은 값이고, 순서는 화면 표시 순서다. */
export const SESSION_ROLES = ["professor", "corporate_trainer", "speaker", "lecturer", "event_organizer", "instructor", "team_leader", "other"] as const;
export const USAGE_PURPOSES = ["online_lecture", "corporate_training", "webinar", "seminar_conference", "meeting_workshop", "product_briefing", "other"] as const;
export const DIFFICULTIES = ["low_engagement", "question_overload", "flow_interruption", "audience_understanding", "post_session_sharing", "access_guidance", "none", "other"] as const;

/** 인원은 10~290의 10 단위다. 그 밖의 두 선택지는 인원 없이 보낸다. */
export type SessionSize = { kind: "count"; count: number } | { kind: "at_least_300" } | { kind: "undecided" };

/** 빈 배열과 null 은 '건너뛴 문항'이다. */
export type OnboardingAnswers = {
  sessionRoles: (typeof SESSION_ROLES)[number][];
  usagePurposes: (typeof USAGE_PURPOSES)[number][];
  sessionSize: SessionSize | null;
  difficulties: (typeof DIFFICULTIES)[number][];
};

/** 복수 선택을 켜고 끈다. 'none'(특별히 어려운 점 없음)은 다른 선택지와 함께 둘 수 없다(백엔드가 400으로 거절한다). */
export function toggleChoice<T extends string>(chosen: readonly T[], code: T): T[] {
  if (chosen.includes(code)) return chosen.filter((item) => item !== code);
  return code === "none" ? [code] : [...chosen.filter((item) => item !== "none"), code];
}

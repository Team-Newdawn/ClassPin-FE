import type { Session } from "@supabase/supabase-js";
import type { OnboardingAnswers } from "@/app/_model/core/onboarding";
import { RestError, restRequest } from "@/app/_infrastructure/rest/request";
import {
  fetchOwnProfile,
  getSupabaseClient,
  signInWithGoogle,
  signOutUser,
  supabaseConfigured
} from "@/app/_infrastructure/supabase/client";

export const authConfigured = supabaseConfigured;
export const localWithdrawal = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\/?$/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");

export function isWithdrawalPending(error: unknown) {
  return localWithdrawal && error instanceof RestError && error.status === 409 && error.detail === "Withdrawal pending";
}

export async function withdrawAccount(userId: string) {
  const client = getSupabaseClient();
  if (!localWithdrawal || !client) return "account.pending";
  try {
    await restRequest(client, "/me", "DELETE", undefined, userId);
  } catch (error) {
    if (error instanceof RestError) {
      if (error.status === 401) return "account.authError";
      if (error.status === 403) return "account.forbidden";
      if (error.status === 404 || error.status === 405) return "account.pending";
      if (error.status === 409) {
        return error.detail === "Withdrawal in progress" ? "account.inProgress" : "account.conflict";
      }
    }
    return "account.unconfirmed";
  }
  // The account is gone. A logout error must never lead to another DELETE.
  try {
    const { data } = await client.auth.getSession();
    if (data.session?.user.id === userId) await client.auth.signOut({ scope: "local" });
  } catch { /* The backend revoked the session. Reload below even if offline. */ }
  return null;
}
export { fetchOwnProfile, signInWithGoogle, signOutUser };

export function observeAuthSession(onSession: (session: Session | null) => void): (() => void) | null {
  const client = getSupabaseClient();
  if (!client) return null;
  let active = true;
  const emit = (session: Session | null) => {
    if (active) onSession(session);
  };
  void client.auth.getSession().then(({ data }) => emit(data.session));
  const { data } = client.auth.onAuthStateChange((_event, session) => {
    // Auth 콜백 내부에서 다시 Supabase를 호출하면 락이 겹칠 수 있어 다음 틱에 알린다.
    setTimeout(() => { if (active) onSession(session); }, 0);
  });
  return () => {
    active = false;
    data.subscription.unsubscribe();
  };
}

export type OnboardingFinishReason = "completed" | "started_early";

/** 신규 강사 온보딩 설문 상태. `required`일 때만 설문을 연다. demo 모드에는 설문이 없다. */
export async function fetchOnboardingStatus() {
  const client = getSupabaseClient();
  if (!client) return "not_required";
  return (await restRequest<{ status: "not_required" | "required" | "finished" }>(client, "/me/onboarding")).status;
}

/** 답변과 종료 방식을 한 번에 저장한다. 409(대상이 아닌 계정)는 저장할 것이 없으므로 완료로 본다. */
export async function finishOnboarding(answers: OnboardingAnswers, finishReason: OnboardingFinishReason) {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    await restRequest(client, "/me/onboarding", "PUT", { ...answers, finishReason });
  } catch (error) {
    if (!(error instanceof RestError && error.status === 409)) throw error;
  }
}

/** Supabase 계정 메타데이터의 키. 값이 있으면 그 계정은 튜토리얼을 본 것이다. */
export const TUTORIAL_SEEN_KEY = "ohpin_tutorial_seen";

/** 튜토리얼을 본 계정으로 표시한다. 계정에 적으므로 다른 기기에서도 다시 나오지 않는다. 실패하면 다음 접속에 다시 나온다. */
export async function markTutorialSeen() {
  await getSupabaseClient()?.auth.updateUser({ data: { [TUTORIAL_SEEN_KEY]: true } });
}

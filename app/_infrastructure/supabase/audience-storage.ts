/** 옛 저장 키. 프로젝트 구분이 없어서 로컬(`npm run dev`)과 운영(`npm run dev:remote`)을 같은 주소에서 번갈아 쓰면 세션이 섞였다. */
const LEGACY_KEY = "pin-class-audience-auth-v1";

type KeyValue = Pick<Storage, "getItem" | "setItem">;

/** 저장된 세션을 이 Supabase 프로젝트가 발급했는지 access token의 발급자(iss)로 확인한다. 읽을 수 없으면 아니라고 본다. */
function issuedBy(rawSession: string, supabaseUrl: string) {
  try {
    const payload = JSON.parse(rawSession).access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)).iss === `${supabaseUrl}/auth/v1`;
  } catch {
    return false;
  }
}

/**
 * 청중(익명) 세션의 저장 키. Supabase 프로젝트마다 따로 둔다.
 * 다른 프로젝트가 발급한 토큰을 보내면 Realtime이 `JwtSignerError`로, REST가 PGRST301로 거절한다.
 * 옛 키의 세션은 이 프로젝트가 발급한 것일 때만 한 번 옮긴다(배포 때 참여자의 익명 신원을 지킨다). 옛 키는 지우지 않는다:
 * 아직 옛 화면을 연 탭이 쓰고 있을 수 있다.
 */
export function audienceStorageKey(supabaseUrl: string, storage: KeyValue | undefined = typeof window === "undefined" ? undefined : window.localStorage) {
  const key = `${LEGACY_KEY}:${new URL(supabaseUrl).host}`;
  try {
    const legacy = storage?.getItem(LEGACY_KEY);
    if (legacy && !storage!.getItem(key) && issuedBy(legacy, supabaseUrl)) storage!.setItem(key, legacy);
  } catch {
    // 저장소를 쓸 수 없는 브라우저(차단·용량)에서는 옮기지 않고 새 익명 세션으로 시작한다.
  }
  return key;
}

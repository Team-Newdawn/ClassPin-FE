"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/app/_controller/provider/auth-context";
import { LoadingScreen } from "@/app/component/layout/loading-screen";
import { Onboarding } from "./onboarding";
import { useOnboardingGate, useTutorialGate } from "./onboarding-controller";
import { Tutorial } from "./tutorial";

/**
 * 강사 화면 가드. 공개 발표 화면과 demo 모드에서는 그대로 통과한다.
 * 온보딩 설문 대상에게는 강사 화면 대신 설문을 보여 주고, 그 뒤 홈에서 튜토리얼 모달을 계정당 한 번 띄운다.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { configured, loading, isAdmin, user } = useAuth();
  const isPublicPresentation = /^\/admin\/session\/[^/]+\/present$/.test(pathname);
  const guarded = !isPublicPresentation && configured;
  const onboarding = useOnboardingGate(guarded && isAdmin ? user?.id : undefined);
  const tutorial = useTutorialGate(guarded && isAdmin && onboarding.required === false ? user : null);

  useEffect(() => {
    if (guarded && !loading && !isAdmin) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [guarded, loading, isAdmin, pathname, router]);

  // tokens.css가 data-desktop-ui를 보고 1920px 기준 화면 비율을 적용한다. display:contents라 배치에는 끼어들지 않는다.
  return <div data-desktop-ui style={{ display: "contents" }}>
    {guarded && (loading || !isAdmin || onboarding.required === undefined) ? <LoadingScreen />
      : guarded && onboarding.required ? <Onboarding onDone={onboarding.finish} />
      : <>{children}{pathname === "/admin/dashboard" && tutorial.open && <Tutorial onClose={tutorial.close} />}</>}
  </div>;
}

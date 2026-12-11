"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/app/_controller/provider/auth-context";
import { LoadingScreen } from "@/app/component/layout/loading-screen";

/** 강사 화면 가드. 공개 발표 화면과 demo 모드에서는 그대로 통과한다. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { configured, loading, isAdmin } = useAuth();
  const isPublicPresentation = /^\/admin\/session\/[^/]+\/present$/.test(pathname);

  useEffect(() => {
    if (!isPublicPresentation && configured && !loading && !isAdmin) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [configured, isPublicPresentation, loading, isAdmin, pathname, router]);

  // tokens.css가 data-desktop-ui를 보고 1920px 기준 화면 비율을 적용한다. display:contents라 배치에는 끼어들지 않는다.
  return <div data-desktop-ui style={{ display: "contents" }}>{!isPublicPresentation && configured && (loading || !isAdmin) ? <LoadingScreen /> : children}</div>;
}

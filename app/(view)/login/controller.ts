"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/app/_controller/provider/auth-context";
import { safeNextPath } from "@/app/_model/core/next-path";

export function useLoginController(startError: string) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const { configured, loading, isAdmin, signIn, withdrawalPending, user } = useAuth();
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    try {
      if (!sessionStorage.getItem("ohpin-withdrawn")) return;
      sessionStorage.removeItem("ohpin-withdrawn");
      queueMicrotask(() => setDeleted(true));
    } catch { /* Private browsing may block sessionStorage. */ }
  }, []);
  const [error, setError] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    if (configured && !loading && isAdmin) router.replace(next);
  }, [configured, loading, isAdmin, next, router]);

  const startGoogle = async () => {
    setError(null);
    setRedirecting(true);
    try {
      await signIn(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : startError);
      setRedirecting(false);
    }
  };

  return { configured, loading, redirecting, error, startGoogle, deleted, pendingUser: withdrawalPending ? user : null };
}

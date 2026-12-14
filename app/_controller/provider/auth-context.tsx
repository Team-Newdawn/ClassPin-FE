"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import type { Profile } from "@/app/_model/core/types";
import { authConfigured, fetchOwnProfile, isWithdrawalPending, observeAuthSession, signInWithGoogle, signOutUser } from "@/app/_service/auth/auth-service";

type AuthState = {
  /** false 면 demo 모드 — 로그인 없이 모든 화면을 쓴다. */
  configured: boolean;
  loading: boolean;
  user: User | null;
  profile: Profile | null;
  isAdmin: boolean;
  withdrawalPending: boolean;
  signIn: (next?: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(authConfigured);
  const [pendingId, setPendingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // 토큰 갱신마다 프로필을 다시 읽으면 일시적인 서버 오류 한 번에 강사가 로그인 화면으로 밀려난다.
    let profileLookup: { userId: string; request: Promise<Profile | null> } | null = null;
    let generation = 0;
    const apply = async (nextUser: User | null) => {
      const current = ++generation;
      if (!active) return;
      setUser(nextUser);
      // 익명 수강생은 participant 고정이라 프로필까지 읽을 필요가 없다.
      if (nextUser && !nextUser.is_anonymous) {
        try {
          if (profileLookup?.userId !== nextUser.id) profileLookup = { userId: nextUser.id, request: fetchOwnProfile(nextUser.id) };
          const nextProfile = await profileLookup.request;
          if (!active || current !== generation) return;
          setProfile(nextProfile);
          setPendingId(null);
        } catch (error) {
          if (!active || current !== generation) return;
          profileLookup = null;
          const pending = isWithdrawalPending(error);
          setPendingId(pending ? nextUser.id : null);
          // PostgrestError 는 콘솔에서 {} 로 뭉개져 message 를 따로 찍는다.
          const detail = (error as { message?: string })?.message ?? String(error);
          if (!pending) console.error(`Profile fetch failed: ${detail}`, error);
          if (active) setProfile(null);
        }
      } else {
        profileLookup = null;
        setPendingId(null);
        setProfile(null);
      }
      if (active) setLoading(false);
    };
    const stop = observeAuthSession((session) => void apply(session?.user ?? null));
    return () => { active = false; stop?.(); };
  }, []);

  const value = useMemo<AuthState>(() => ({
    configured: authConfigured,
    loading,
    user,
    profile,
    isAdmin: profile?.role === "admin" && profile.id === user?.id,
    withdrawalPending: pendingId !== null && pendingId === user?.id,
    signIn: signInWithGoogle,
    signOut: signOutUser
  }), [loading, user, profile, pendingId]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

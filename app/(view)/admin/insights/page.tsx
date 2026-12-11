"use client";

import { useAuth } from "@/app/_controller/provider/auth-context";

import { ResultList } from "./result-list";

export default function InsightListPage() {
  const { user } = useAuth();
  return <ResultList key={user?.id ?? "demo"} />;
}

"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import styles from "./toast.module.css";

/** One-second toast state: `[message, show]`. Pass `message` to `Toast`. */
export function useToast() {
  const [message, show] = useState<string | null>(null);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => show(null), 1000);
    return () => clearTimeout(timer);
  }, [message]);
  return [message, show] as const;
}

/** Bottom-center confirmation (Figma 329:66623). The live region stays mounted so screen readers announce each message. */
export function Toast({ message, className }: { message: string | null; className?: string }) {
  return <div className={`${styles.wrapper} ${className ?? styles.region}`} role="status" aria-live="polite">
    {message && <p className={styles.toast}>
      <picture>
        <source media="(max-width: 760px)" srcSet="/assets/design/dashboard/toast-check-mobile.svg" width={18} height={18} />
        <Image src="/assets/design/dashboard/toast-check.svg" alt="" width={24} height={24} />
      </picture>
      {message}
    </p>}
  </div>;
}

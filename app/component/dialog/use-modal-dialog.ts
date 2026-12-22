"use client";

import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type SyntheticEvent } from "react";

/**
 * Props for a native modal `<dialog>`: opens on mount, focuses the first `focus` match, returns focus to the opener
 * on close. Esc and a backdrop click call `onClose` unless `busy` (saving).
 */
export function useModalDialog(busy: boolean, onClose: () => void, focus: string) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const previousFocus = document.activeElement as HTMLElement | null;
    dialog.showModal();
    dialog.querySelector<HTMLElement>(focus)?.focus();
    return () => { dialog.close(); previousFocus?.focus(); };
  }, [focus]);

  return {
    ref,
    // Esc is answered on keydown, so the browser never raises its own close request: Chrome lets a page refuse that
    // request (`cancel`) once per click, then closes the dialog while React still renders it.
    onKeyDown: (event: KeyboardEvent<HTMLDialogElement>) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.nativeEvent.isComposing) return;
      event.preventDefault();
      if (!busy) onClose();
    },
    // Close requests that skip the handler above (Esc with focus outside the dialog, Android back). One the page may
    // not refuse closes the dialog natively; open it again so the screen still matches the state.
    onCancel: (event: SyntheticEvent<HTMLDialogElement>) => {
      if (event.target !== event.currentTarget) return;
      const dialog = event.currentTarget;
      if (!event.cancelable) { setTimeout(() => { if (dialog.isConnected && !dialog.open) dialog.showModal(); }); return; }
      event.preventDefault();
      if (!busy) onClose();
    },
    onClick: (event: MouseEvent<HTMLDialogElement>) => {
      if (event.target !== event.currentTarget || busy) return;
      const box = event.currentTarget.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) onClose();
    },
  };
}

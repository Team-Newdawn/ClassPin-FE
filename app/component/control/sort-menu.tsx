"use client";

import { useId, useRef } from "react";
import { DropdownTrigger } from "./dropdown-trigger";
import { uiZoom } from "@/app/component/layout/ui-zoom";
import menuStyles from "@/app/component/navigation/menu.module.css";
import styles from "./sort-menu.module.css";

/**
 * 정렬 기준을 고르는 드롭다운. 고른 항목은 파란 배경과 체크로 표시한다.
 * 목록은 브라우저 popover라서 Escape와 바깥 클릭으로 닫히고, 방향키로 항목을 옮긴다.
 * `className`은 누르는 버튼의 모양만 바꾼다(기본 모양은 우선순위 0이라 어떤 class로도 덮어쓸 수 있다).
 */
export function SortMenu<T extends string>({ value, options, onChange, label, title, variant, className }: {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  label: string;
  title?: string;
  variant?: "outlined" | "text";
  className?: string;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const current = options.find(([option]) => option === value)?.[1] ?? "";
  return <>
    <DropdownTrigger ref={trigger} variant={variant} className={className} popoverTarget={id} aria-haspopup="menu" aria-label={`${label}: ${current}`} title={title}>{current}</DropdownTrigger>
    <div id={id} popover="auto" className={`${menuStyles.rows} ${styles.menu}`} role="menu" aria-label={label} onToggle={(event) => {
      if (event.newState !== "open" || !trigger.current) return;
      const menu = event.currentTarget, box = trigger.current.getBoundingClientRect(), zoom = uiZoom();
      menu.style.right = `${Math.max(8, Math.min((window.innerWidth - box.right) / zoom, window.innerWidth / zoom - menu.offsetWidth - 8))}px`;
      menu.style.top = `${Math.max(8, Math.min(box.bottom / zoom + 6, window.innerHeight / zoom - menu.offsetHeight - 8))}px`;
      menu.querySelector<HTMLElement>("[aria-checked=true]")?.focus();
    }} onKeyDown={(event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      const items = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=menuitemradio]")];
      const index = items.indexOf(document.activeElement as HTMLElement);
      items[(index + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
    }}>
      {options.map(([option, text]) => <button key={option} type="button" role="menuitemradio" aria-checked={option === value} onClick={(event) => { onChange(option); event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover(); trigger.current?.focus(); }}>
        <span aria-hidden="true">{option === value ? "✓" : ""}</span>{text}
      </button>)}
    </div>
  </>;
}

import Image from "next/image";
import type { ChangeEventHandler } from "react";
import styles from "./admin-search.module.css";

export function AdminSearch({ className, value, placeholder, onChange }: { className: string; value: string; placeholder: string; onChange: ChangeEventHandler<HTMLInputElement> }) {
  return (
    <label className={`${styles.root} admin-search ${className}`}>
      <Image src="/assets/design/dashboard/search.svg" alt="" width={20} height={20} />
      <input type="search" value={value} onChange={onChange} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

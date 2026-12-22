import { DesignIcon } from "@/app/component/icon/design-icon";
import type { ChangeEventHandler, Ref } from "react";
import { Input } from "@/app/component/control/input";
import styles from "./admin-search.module.css";

export function AdminSearch({ ref, className, value, placeholder, onChange }: { ref?: Ref<HTMLInputElement>; className: string; value: string; placeholder: string; onChange: ChangeEventHandler<HTMLInputElement> }) {
  return (
    <Input ref={ref} className={`${styles.root} admin-search ${className}`} type="search" value={value} onChange={onChange}
      leadingIcon={<DesignIcon name="search" size={20} />}
      placeholder={placeholder} aria-label={placeholder} />
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";

import { useLanguage } from "@/app/_controller/provider/language-context";
import styles from "./pin-logo.module.css";

export function PinLogo({ href = "/", mobile = false }: { href?: string; mobile?: boolean }) {
  const { t } = useLanguage();
  return <Link className={styles.root} data-mobile={mobile || undefined} href={href} aria-label={`OhPin · ${t("common.home")}`}>
    <Image className={styles.image} src={mobile ? "/assets/design/dashboard/mobile-mark.svg" : "/assets/design/ohpin-mark.svg"} width={mobile ? 30 : 37.5} height={mobile ? 21 : 26} alt="" loading="eager" />
    <span>Oh<span className={styles.pin}>Pin</span></span>
  </Link>;
}

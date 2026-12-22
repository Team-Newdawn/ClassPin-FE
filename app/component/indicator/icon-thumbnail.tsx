import Image from "next/image";
import styles from "./icon-thumbnail.module.css";

export function IconThumbnail({ src = "/assets/design/indicators/folder-title.svg" }: { src?: string }) {
  return <span className={styles.thumbnail}>
    <Image src={src} alt="" width={24} height={24} />
  </span>;
}

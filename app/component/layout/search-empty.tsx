import Image from "next/image";
import styles from "./search-empty.module.css";

export function SearchEmpty({ message }: { message: string }) {
  return <div className={styles.empty} role="status">
    <Image src="/assets/design/dashboard/search-empty.svg" alt="" width={44} height={44} />
    {message}
  </div>;
}

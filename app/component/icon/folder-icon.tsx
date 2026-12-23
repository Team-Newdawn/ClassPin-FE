import Image from "next/image";
import { folderColorStyle, normalizeClassFolderColorIndex } from "@/app/_model/core/types";
import styles from "./folder-icon.module.css";

// Stored indices differ from the palette's display order.
const colors = ["mist-gray", "dark-gray", "blue", "indigo", "purple", "light-gray", "red", "orange", "yellow", "green"];

export function FolderIcon({ colorIndex, size, className = "" }: {
  colorIndex: number;
  size: 12 | 16 | 36;
  className?: string;
}) {
  const color = colors[normalizeClassFolderColorIndex(colorIndex)];
  const glyph = size === 12 ? 12 : 16;
  const src = color === "blue"
    ? size === 12 ? "/assets/design/dashboard/folder-small.svg" : "/assets/design/upload/folder.svg"
    : `/assets/design/folder/folder-${glyph}-${color}.svg`;
  return <span className={`${styles.icon} ${className}`} data-size={size} data-color={color} aria-hidden="true">
    <Image src={src} alt="" width={glyph} height={glyph} />
  </span>;
}

export function FolderSwatch({ colorIndex, selected, size = 20 }: {
  colorIndex: number;
  selected: boolean;
  size?: 20 | 28;
}) {
  return <span className={styles.swatch} data-size={size} style={folderColorStyle(colorIndex)} aria-hidden="true">
    {selected && (size === 28
      ? <Image src="/assets/design/dashboard/color-check.svg" alt="" width={22} height={22} />
      : <Image src="/assets/design/dashboard/check-white.svg" alt="" width={16} height={16} />)}
  </span>;
}

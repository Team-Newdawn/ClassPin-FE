import Image from "next/image";
import styles from "./design-icon.module.css";

// Figma Icon24 (187:13607) and the source icons beside the set.
export type DesignIconName =
  | "eye" | "screen" | "qr" | "grid" | "list" | "plus" | "close" | "back"
  | "down" | "next" | "up" | "arrow-back" | "add" | "action" | "stop" | "collapse"
  | "expand" | "logout" | "home" | "language" | "chart" | "analysis" | "search" | "clear"
  | "chevron" | "note" | "remote" | "edit" | "check" | "info" | "dots" | "more"
  | "play" | "delete" | "pin" | "folder" | "file" | "folder-open" | "folder-closed" | "maximize"
  | "minimize" | "trash" | "star" | "ai" | "person" | "liked" | "like" | "copy"
  | "link" | "upload" | "settings" | "file-plus" | "refresh" | "file-move" | "folder-move" | "classroom"
  | "message-plus" | "question-plus" | "bell" | "shield" | "tag-remove" | "tag-check" | "google" | "eye-outline"
  | "eye-hidden" | "file-excel" | "file-search" | "file-add" | "upload-outline" | "download-outline" | "circle-help" | "lightbulb"
  | "meh" | "laugh";

type DesignIconProps = {
  name: DesignIconName;
  size?: number;
  alt?: string;
  className?: string;
};

// Some source SVGs contain just the strokes. Restore their inset on a 24px canvas.
const inset: Partial<Record<DesignIconName, number>> = {
  collapse: 2.1, expand: 2.1, logout: 2.1, home: 2.1, upload: 2.1,
  pin: 2.35, bell: 2.5, shield: 2.1,
};

export function DesignIcon({ name, size = 24, alt = "", className, ...rest }: DesignIconProps) {
  if (name === "action") {
    return <span className={`${styles.action} ${className ?? ""}`} style={{ width: size, height: size }}
      role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={!alt} />;
  }
  const padding = inset[name];
  return <Image {...rest} src={`/assets/design/icons/${name}.svg`} alt={alt} width={size} height={size}
    className={className} style={padding ? { objectFit: "contain", padding: padding * size / 24 } : undefined} />;
}

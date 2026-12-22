import type { Slide } from "@/app/_model/core/types";
import { SlideCanvas } from "./slide-canvas";
import styles from "./file-thumbnail.module.css";

export function FileThumbnail({ slide, className = "" }: { slide?: Slide; className?: string }) {
  return <span className={`${styles.thumbnail} ${className}`} aria-hidden="true">
    {slide && <SlideCanvas slide={slide} compact showPins={false} />}
  </span>;
}

import type { CSSProperties } from "react";
import styles from "./pin-marker.module.css";

type PinMarkerProps = {
  device: "pc" | "mo";
  state: "default" | "selected" | "muted";
  count?: number;
};

/** The parent button owns hit testing, positioning and the accessible name. */
export function PinMarker({ device, state, count }: PinMarkerProps) {
  const cluster = count !== undefined;
  const variant = cluster && device === "pc" && state === "selected" ? "default" : state;
  const art = `/assets/design/indicators/${cluster ? "halo" : "pin"}-${device}-${variant}.svg`;
  return (
    <span aria-hidden="true" data-state={state}
      className={`question-pin-dot ${styles.marker} ${device === "mo" ? styles.mobile : ""} ${cluster ? styles.cluster : ""}`}
      style={{ "--pin-art": `url("${art}")` } as CSSProperties}>
      {cluster && <b>{count}</b>}
    </span>
  );
}

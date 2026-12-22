import Image from "next/image";

export function PinnedIcon({ selected, color = "gray", size = 24, alt = "", className }: {
  selected: boolean;
  color?: "gray" | "white";
  size?: number;
  alt?: string;
  className?: string;
}) {
  return <Image className={className} alt={alt} width={size} height={size}
    src={`/assets/design/indicators/fixed-${color}-${selected ? "selected" : "unselected"}.svg`} />;
}

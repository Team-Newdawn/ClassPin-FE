import Image from "next/image";
import { useLanguage } from "@/app/_controller/provider/language-context";
import { Tag } from "./tag";

export function LiveBadge({ elapsed, audienceCount }: { elapsed: string | null; audienceCount?: number }) {
  const { t } = useLanguage();
  return (
    <Tag tone="success" size="small" icon={<Image src="/assets/design/indicators/live-dot.svg" alt="" width={5} height={5} />}>
      {t("session.liveLabel")}
      {elapsed && <time aria-label={t("session.liveElapsed", { time: elapsed })}>{elapsed}</time>}
      {audienceCount !== undefined && <span>| {t("student.audienceJoined", { count: audienceCount })}</span>}
    </Tag>
  );
}

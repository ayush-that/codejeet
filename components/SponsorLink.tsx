import type { ReactNode } from "react";
import { FALLBACK_SPONSOR, type AdPlacement, type Sponsor } from "@/lib/advertising";

export function SponsorLink({
  sponsor,
  placement,
  className,
  children,
}: {
  sponsor: Sponsor;
  placement: AdPlacement;
  className: string;
  children: ReactNode;
}) {
  return (
    <a
      href={sponsor === FALLBACK_SPONSOR ? FALLBACK_SPONSOR.href : `/api/ads/click/${placement}`}
      target="_blank"
      rel="sponsored noopener noreferrer"
      className={className}
    >
      {children}
    </a>
  );
}

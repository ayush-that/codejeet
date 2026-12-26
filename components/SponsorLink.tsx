import type { ReactNode } from "react";
import { FALLBACK_SPONSOR } from "@/lib/advertising";

export function SponsorLink({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href.startsWith("https://") ? href : FALLBACK_SPONSOR.href}
      target="_blank"
      rel="sponsored noopener noreferrer"
      className={className}
    >
      {children}
    </a>
  );
}

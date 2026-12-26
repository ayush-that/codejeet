"use client";

import { FALLBACK_SPONSOR, type Sponsor } from "@/lib/advertising";
import { SponsorLink } from "@/components/SponsorLink";
import { useSponsor } from "@/lib/use-sponsor";

function SponsorLogo({
  sponsor,
  size,
  eager = false,
}: {
  sponsor: Sponsor;
  size: number;
  eager?: boolean;
}) {
  if (sponsor !== FALLBACK_SPONSOR) return null;
  return (
    // Sponsor logos are small SVGs, so next/image only added client runtime without optimization.
    // oxlint-disable-next-line nextjs/no-img-element
    <img
      src={FALLBACK_SPONSOR.logoPath}
      width={size}
      height={size}
      alt=""
      decoding="async"
      loading={eager ? "eager" : "lazy"}
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  );
}

export function SponsorTopBar() {
  const sponsor = useSponsor("top-bar");

  return (
    <div className="border-b border-border/70 bg-card/70 px-4 py-2 text-center text-xs sm:text-sm">
      <SponsorLink
        sponsor={sponsor}
        placement="top-bar"
        className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-muted-foreground transition-colors hover:text-foreground"
      >
        <SponsorLogo sponsor={sponsor} size={20} eager />
        <span className="border border-border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
          Sponsored
        </span>
        <span className="font-medium text-foreground">{sponsor.advertiser}</span>
        <span>{sponsor.headline}</span>
      </SponsorLink>
    </div>
  );
}

export function QuestionTableSponsor() {
  const sponsor = useSponsor("question-row");

  return (
    <SponsorLink
      sponsor={sponsor}
      placement="question-row"
      className="block rounded-sm border border-border bg-card/70 px-4 py-3 transition-colors hover:border-foreground/30 hover:bg-card"
    >
      <span className="flex items-start gap-3">
        <SponsorLogo sponsor={sponsor} size={36} />
        <span>
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Sponsored · {sponsor.advertiser}
          </span>
          <span className="block font-medium text-foreground">{sponsor.headline}</span>
          <span className="mt-1 block text-xs text-muted-foreground">{sponsor.description}</span>
        </span>
      </span>
    </SponsorLink>
  );
}

export function ContentSponsor({ className = "" }: { className?: string }) {
  const sponsor = useSponsor("content-card");

  return (
    <SponsorLink
      sponsor={sponsor}
      placement="content-card"
      className={`group flex flex-col rounded-lg border bg-card p-5 transition-colors hover:bg-accent ${className}`}
    >
      <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        <SponsorLogo sponsor={sponsor} size={20} />
        Sponsored · {sponsor.advertiser}
      </span>
      <span className="mt-3 font-semibold text-card-foreground group-hover:text-accent-foreground">
        {sponsor.headline}
      </span>
      <span className="mt-2 text-sm text-muted-foreground line-clamp-2">{sponsor.description}</span>
    </SponsorLink>
  );
}

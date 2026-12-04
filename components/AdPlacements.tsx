import Link from "next/link";
import Image from "next/image";
import { getActiveSponsor } from "@/lib/advertising";

export function SponsorTopBar() {
  const sponsor = getActiveSponsor("top-bar");

  return (
    <div className="border-b border-border/70 bg-card/70 px-4 py-2 text-center text-xs sm:text-sm">
      {sponsor ? (
        <a
          href={sponsor.href}
          target="_blank"
          rel="sponsored noopener noreferrer"
          className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-muted-foreground transition-colors hover:text-foreground"
        >
          {sponsor.logoPath && (
            <Image
              src={sponsor.logoPath}
              width={20}
              height={20}
              alt=""
              className="h-5 w-5 object-contain"
            />
          )}
          <span className="border border-border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
            Sponsored
          </span>
          <span className="font-medium text-foreground">{sponsor.advertiser}</span>
          <span>{sponsor.headline}</span>
        </a>
      ) : (
        <Link
          href="/advertise"
          className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-muted-foreground transition-colors hover:text-foreground"
        >
          <span className="border border-border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
            Sponsor
          </span>
          <span>Reach developers preparing for technical interviews.</span>
          <span className="font-medium text-foreground underline underline-offset-4">
            View ad spaces
          </span>
        </Link>
      )}
    </div>
  );
}

export function QuestionTableSponsor() {
  const sponsor = getActiveSponsor("question-row");

  return (
    <a
      href={sponsor?.href ?? "/advertise"}
      target={sponsor ? "_blank" : undefined}
      rel={sponsor ? "sponsored noopener noreferrer" : undefined}
      className="block rounded-sm border border-border bg-card/70 px-4 py-3 transition-colors hover:border-foreground/30 hover:bg-card"
    >
      <span className="flex items-start gap-3">
        {sponsor?.logoPath && (
          <Image
            src={sponsor.logoPath}
            width={36}
            height={36}
            alt=""
            className="h-9 w-9 object-contain"
          />
        )}
        <span>
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {sponsor ? `Sponsored · ${sponsor.advertiser}` : "Sponsor this row"}
          </span>
          <span className="block font-medium text-foreground">
            {sponsor?.headline ?? "Put your developer product in the interview prep flow."}
          </span>
          <span className="mt-1 block text-xs text-muted-foreground">
            {sponsor?.description ?? "One clearly labelled placement. See packages and audience."}
          </span>
        </span>
      </span>
    </a>
  );
}

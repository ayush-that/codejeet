import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Check, Mail } from "lucide-react";
import { AD_PACKAGES } from "@/lib/advertising";
import { CONTACT_EMAIL, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Advertise on CodeJeet",
  description:
    "Sponsor a clearly labelled placement on CodeJeet, a company-wise DSA and system design interview prep site for developers.",
  alternates: { canonical: `${SITE_URL}/advertise` },
};

export default function AdvertisePage() {
  return (
    <div className="container mx-auto max-w-5xl px-4 py-12 sm:py-16">
      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Independent sponsorships
        </p>
        <h1 className="mt-4 text-4xl sm:text-5xl">Reach developers in interview prep mode.</h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground">
          CodeJeet is a free resource for company-wise coding interview questions and system design
          guides. We offer a small number of direct sponsor placements for products that help
          developers learn, build, and prepare.
        </p>
      </header>

      <section aria-labelledby="packages-title" className="mt-12">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              30-day pilot · one-time USD payment
            </p>
            <h2 id="packages-title" className="mt-2 text-2xl">
              Pick a placement
            </h2>
          </div>
          <p className="text-sm text-muted-foreground">Payments are handled securely by Polar.</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {AD_PACKAGES.map((item) => (
            <article
              key={item.placement}
              className="flex flex-col border border-border bg-card/60 p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg">{item.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
                <span className="shrink-0 text-xl font-semibold">{item.price}</span>
              </div>
              <a
                href={item.checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 border border-foreground bg-foreground px-4 py-2 text-sm font-semibold text-background transition-opacity hover:opacity-85"
              >
                Book for 30 days <ArrowUpRight className="h-4 w-4" />
              </a>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-12 grid gap-8 border-y border-border py-8 md:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Audience snapshot
          </p>
          <h2 className="mt-2 text-2xl">A focused, early-stage audience</h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Google Analytics recorded 18,647 page views and 11,105 sessions from Sep 8 to Oct 5,
            2026. Visitors come to browse company-specific DSA questions, practice interview prep,
            and read system design guides.
          </p>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
            The reported country mix is led by Singapore (40%), India (24%), and the United States
            (16%). Singapore shows unusually low measured engagement, so these figures are
            directional. We do not guarantee qualified reach, impressions, or clicks.
          </p>
        </div>

        <div className="border border-border bg-background p-5">
          <h3 className="text-lg">Good fit</h3>
          <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
            {[
              "Developer tools and APIs",
              "Learning and interview prep",
              "Products for software teams",
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-2xl">How it works</h2>
        <ol className="mt-4 grid gap-4 text-sm text-muted-foreground sm:grid-cols-3">
          <li className="border border-border p-4">
            <span className="mb-2 block font-mono text-xs text-foreground">01 / Choose</span>
            Select a slot or bundle and pay once through Polar.
          </li>
          <li className="border border-border p-4">
            <span className="mb-2 block font-mono text-xs text-foreground">02 / Send</span>
            Email the brand name, short copy, destination URL, and logo after checkout.
          </li>
          <li className="border border-border p-4">
            <span className="mb-2 block font-mono text-xs text-foreground">03 / Review</span>
            We approve relevant creative, publish it, and take it down after 30 days.
          </li>
        </ol>
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Mail className="h-4 w-4" />
          Questions or custom campaigns?{" "}
          <a
            className="text-foreground underline underline-offset-4"
            href={`mailto:${CONTACT_EMAIL}?subject=CodeJeet%20advertising`}
          >
            Email us
          </a>
          <span aria-hidden="true">·</span>
          <Link className="text-foreground underline underline-offset-4" href="/contact">
            Contact
          </Link>
        </p>
        <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
          Sponsorships are reviewed before publication. We may decline ads that are unrelated,
          misleading, or unsafe. Campaign dates are confirmed by email after checkout. If you need a
          specific start date, email us to check availability before booking.
        </p>
      </section>
    </div>
  );
}

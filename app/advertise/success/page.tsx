import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { CONTACT_EMAIL, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Next steps for your CodeJeet ad",
  description: "Send your sponsor creative to CodeJeet after completing checkout with Polar.",
  alternates: { canonical: `${SITE_URL}/advertise/success` },
  robots: { index: false, follow: false },
};

export default function AdvertisingSuccessPage() {
  const subject = encodeURIComponent("CodeJeet ad creative");
  const body = encodeURIComponent(
    "Hi,\n\nI completed checkout for a CodeJeet sponsorship.\n\nPlacement/package purchased:\nBrand name:\nShort headline and description:\nDestination URL:\nLogo or image attachment:\nPreferred start date:\n\n"
  );

  return (
    <div className="container mx-auto flex min-h-[60vh] max-w-2xl flex-col justify-center px-4 py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Polar checkout
      </p>
      <h1 className="mt-4 text-4xl">Thanks. Send your ad creative next.</h1>
      <p className="mt-4 leading-relaxed text-muted-foreground">
        After Polar confirms payment, email your brand name, headline, short description,
        destination URL, and logo. We review each creative before it goes live and will reply with
        the campaign dates.
      </p>
      <a
        href={`mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`}
        className="mt-7 inline-flex min-h-11 w-fit items-center gap-2 border border-foreground bg-foreground px-4 py-2 text-sm font-semibold text-background"
      >
        <Mail className="h-4 w-4" /> Email your creative
      </a>
      <Link
        href="/advertise"
        className="mt-5 inline-flex items-center gap-2 text-sm underline underline-offset-4"
      >
        <ArrowLeft className="h-4 w-4" /> Back to advertising
      </Link>
    </div>
  );
}

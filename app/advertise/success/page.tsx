import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { AD_PACKAGES } from "@/lib/advertising";
import { getDatabasePool } from "@/lib/database";
import { refreshAdOrder } from "@/lib/dodo-ads";
import { CONTACT_EMAIL, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your CodeJeet ad",
  description: "Booking status for your CodeJeet sponsorship.",
  alternates: { canonical: `${SITE_URL}/advertise/success` },
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function AdvertisingSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const { order: orderId } = await searchParams;
  const order =
    typeof orderId === "string" && orderId.length <= 64
      ? await Promise.resolve()
          .then(() => refreshAdOrder(getDatabasePool(), orderId))
          .catch((error) => {
            console.error("Could not load ad order", error);
            return null;
          })
      : null;

  return (
    <div className="container mx-auto flex min-h-[60vh] max-w-2xl flex-col justify-center px-4 py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Dodo Payments checkout
      </p>
      {order?.paidAt ? (
        <>
          <h1 className="mt-4 text-4xl">Payment received. Your ad is booked.</h1>
          <ul className="mt-6 space-y-2 text-sm text-muted-foreground">
            {order.slots.map((slot) => (
              <li key={slot.placement} className="border border-border p-3">
                <span className="font-medium text-foreground">
                  {AD_PACKAGES.find((item) => item.id === slot.placement)?.name}
                </span>
                {": "}
                {slot.state === "ended"
                  ? `ended ${dateFormat.format(slot.endsAt)} UTC`
                  : `${slot.state === "live" ? "live now" : `starts ${dateFormat.format(slot.startsAt)} UTC`}, until ${dateFormat.format(slot.endsAt)} UTC`}
              </li>
            ))}
          </ul>
        </>
      ) : order ? (
        <>
          <h1 className="mt-4 text-4xl">Waiting for payment confirmation.</h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Your ad goes live automatically once Dodo confirms the payment. This usually takes a few
            seconds. Refresh this page to check again.
          </p>
        </>
      ) : (
        <>
          <h1 className="mt-4 text-4xl">We could not find this order.</h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            If you paid, email us with your receipt and we will sort it out.
          </p>
        </>
      )}
      <a
        href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("CodeJeet ad")}`}
        className="mt-7 inline-flex w-fit items-center gap-2 text-sm underline underline-offset-4"
      >
        <Mail className="h-4 w-4" /> Questions? Email us
      </a>
      <Link
        href="/advertise"
        className="mt-3 inline-flex items-center gap-2 text-sm underline underline-offset-4"
      >
        <ArrowLeft className="h-4 w-4" /> Back to advertising
      </Link>
    </div>
  );
}

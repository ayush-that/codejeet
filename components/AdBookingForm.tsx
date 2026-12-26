"use client";

import { useState, type FormEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { AD_PACKAGES, type AdPackageId } from "@/lib/advertising";

const FIELDS = [
  { name: "advertiser", label: "Brand name", maxLength: 40, placeholder: "Acme" },
  { name: "headline", label: "Headline", maxLength: 80, placeholder: "Build faster with Acme" },
  {
    name: "description",
    label: "Description",
    maxLength: 140,
    placeholder: "One short line about what you offer.",
  },
  { name: "href", label: "Destination URL", type: "url", placeholder: "https://example.com" },
  { name: "email", label: "Email for the receipt", type: "email", placeholder: "you@example.com" },
] as const;

export function AdBookingForm() {
  const [packageId, setPackageId] = useState<AdPackageId>("question-row");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const selected = AD_PACKAGES.find((item) => item.id === packageId)!;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const body = { packageId, ...Object.fromEntries(new FormData(event.currentTarget)) };
    try {
      const res = await fetch("/api/ads/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      const checkoutUrl: string = data.checkoutUrl ?? "";
      if (checkoutUrl.startsWith("https://checkout.dodopayments.com/")) {
        window.location.assign(checkoutUrl);
      } else if (checkoutUrl.startsWith("https://test.checkout.dodopayments.com/")) {
        window.location.assign(checkoutUrl);
      } else {
        throw new Error(data.error ?? "Checkout is unavailable");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout is unavailable");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Placement</legend>
        {AD_PACKAGES.map((item) => (
          <label
            key={item.id}
            className="flex cursor-pointer items-start justify-between gap-4 border border-border bg-card/60 p-5 has-[:checked]:border-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
          >
            <input
              type="radio"
              name="packageId"
              value={item.id}
              checked={packageId === item.id}
              onChange={() => setPackageId(item.id)}
              className="sr-only"
            />
            <span>
              <span className="block text-lg font-semibold leading-snug">{item.name}</span>
              <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                {item.description}
              </span>
            </span>
            <span className="shrink-0 text-xl font-semibold">{item.price}</span>
          </label>
        ))}
      </fieldset>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {FIELDS.map((field) => (
          <label key={field.name} className="block text-sm">
            <span className="font-medium">{field.label}</span>
            <input
              required
              name={field.name}
              type={"type" in field ? field.type : "text"}
              maxLength={"maxLength" in field ? field.maxLength : 300}
              placeholder={field.placeholder}
              className="mt-1.5 block w-full border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground/60 focus:border-foreground focus:outline-none"
            />
          </label>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-red-400">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 border border-foreground bg-foreground px-5 py-2 text-sm font-semibold text-background transition-opacity hover:opacity-85 disabled:opacity-60"
      >
        {submitting ? "Opening checkout..." : `Pay ${selected.price} and go live`}
        <ArrowUpRight className="h-4 w-4" />
      </button>
    </form>
  );
}

import { JsonLd } from "@/components/seo/JsonLd";
import { faqJsonLd } from "@/lib/seo";

/** FAQ structured data must match text the reader can see, so both render together. */
export function Faq({ items }: { items: { question: string; answer: string }[] }) {
  return (
    <section className="mt-10" aria-label="FAQ">
      <h2 className="text-lg font-semibold mb-4">Frequently Asked Questions</h2>
      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.question} className="rounded-lg border bg-card p-4">
            <h3 className="font-medium text-foreground">{item.question}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
          </div>
        ))}
      </div>
      <JsonLd data={faqJsonLd(items)} />
    </section>
  );
}

import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { softwareApplicationJsonLd } from "@/lib/seo";
import { Faq } from "@/components/seo/Faq";
import { OG_DEFAULTS, OG_TYPE, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import HomeClient from "./page.client";

export const metadata: Metadata = {
  title: `${SITE_NAME} - Company-wise LeetCode Interview Questions`,
  description: SITE_DESCRIPTION,
  alternates: { canonical: SITE_URL },
  openGraph: {
    title: `${SITE_NAME} - Company-wise LeetCode Interview Questions`,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    type: OG_TYPE,
    ...OG_DEFAULTS,
  },
};

const homepageFaqs = [
  {
    question: "What is CodeJeet?",
    answer:
      "CodeJeet is a free, open-source site that lists the LeetCode problems reported in interviews at 660+ companies, 3,400+ unique problems in total. You can filter them by company, topic and difficulty.",
  },
  {
    question: "How do I prepare for a FAANG coding interview?",
    answer:
      "Start by browsing company-specific questions on CodeJeet. Focus on the most frequently asked problems for your target company, practice by difficulty level (start with Easy, progress to Medium and Hard), and study the top topics like Arrays, Dynamic Programming, Trees, and Graphs.",
  },
  {
    question: "Which companies' interview questions are available on CodeJeet?",
    answer:
      "CodeJeet has interview questions from 660+ companies including Google, Amazon, Meta, Apple, Microsoft, Netflix, Goldman Sachs, Bloomberg, Uber, and many more. Each company page shows questions sorted by frequency.",
  },
  {
    question: "How are the LeetCode questions organized?",
    answer:
      "Questions are organized by company, topic (like Arrays, Trees, Dynamic Programming), and difficulty level (Easy, Medium, Hard). You can filter and sort to find the most relevant problems for your interview preparation.",
  },
  {
    question: "Can I see LeetCode company tags without LeetCode Premium?",
    answer:
      "Yes. CodeJeet shows company-tagged lists for free, from the public liquidslr dataset, which is based on LeetCode's company tags. It is a dated snapshot, not the live Premium list, and Premium-only problems still need Premium to open on LeetCode.",
  },
  {
    question: "Is CodeJeet free to use?",
    answer:
      "Yes. The company lists, system design chapters and guides are free and need no account. Signing in only syncs progress and notes across devices.",
  },
];

export default function Home() {
  return (
    <>
      <HomeClient />
      <JsonLd data={softwareApplicationJsonLd()} />
      <div className="container mx-auto max-w-3xl px-4 pb-10">
        <Faq items={homepageFaqs} />
      </div>
    </>
  );
}

"use client";

import React from "react";
import Link from "next/link";
import {
  resolveActiveHeadingFromPositions,
  resolveActiveHeadingId,
  TOC_ACTIVE_TOP_OFFSET,
} from "@/lib/toc";
import { cn } from "@/lib/utils";

export interface TocItem {
  id: string;
  text: string;
  depth: number;
}

export default function TOC({ items }: { items: TocItem[] }) {
  const [activeId, setActiveId] = React.useState("");

  React.useEffect(() => {
    if (items.length === 0 || typeof IntersectionObserver === "undefined") return;

    const headings = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);
    if (headings.length === 0) return;

    const orderedIds = headings.map((h) => h.id);
    const visibleTops = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        const exited: { id: string; top: number }[] = [];
        for (const entry of entries) {
          const id = entry.target.id;
          const top = entry.boundingClientRect.top;
          if (entry.isIntersecting) {
            visibleTops.set(id, top);
          } else {
            visibleTops.delete(id);
            exited.push({ id, top });
          }
        }
        setActiveId((prev) => {
          const next =
            visibleTops.size > 0
              ? resolveActiveHeadingId(orderedIds, visibleTops, exited, prev)
              : resolveActiveHeadingFromPositions(
                  headings.map((h) => ({ id: h.id, top: h.getBoundingClientRect().top }))
                );
          return prev === next ? prev : next;
        });
      },
      { rootMargin: `-${TOC_ACTIVE_TOP_OFFSET}px 0px 0px 0px`, threshold: [0, 1] }
    );

    for (const heading of headings) {
      observer.observe(heading);
    }

    return () => observer.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  return (
    <nav
      aria-label="Table of contents"
      className="text-sm sticky top-20 max-h-[80vh] overflow-auto pr-4"
    >
      <div className="font-medium mb-2 text-muted-foreground">On this page</div>
      <ul className="space-y-1">
        {items.map((item) => (
          <li
            key={item.id}
            className={cn("leading-6", item.depth > 2 && "pl-4", item.depth > 3 && "pl-8")}
          >
            <Link
              href={`#${item.id}`}
              className={cn(
                "hover:underline",
                activeId === item.id ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {item.text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

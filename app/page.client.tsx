"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GridRails, HatchDivider } from "@/components/ui/decor";
import { DsaPreview, SystemDesignPreview } from "@/components/HomePreview";

export default function HomeClient() {
  const [focusLabel, setFocusLabel] = useState<"DSA" | "System Design">("DSA");
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- intentional: SSR-safe random after mount
    setFocusLabel(Math.random() < 0.5 ? "System Design" : "DSA");
  }, []);
  return (
    <div>
      <main>
        <HatchDivider />
        <div className="relative w-full overflow-hidden bg-background grid-field">
          <GridRails />
          <div className="container relative z-10 mx-auto flex flex-col items-center justify-start space-y-6 px-4 pt-16 pb-10">
            <h1 className="text-center text-4xl md:text-5xl lg:text-6xl font-extrabold break-words w-full max-w-[92vw] md:max-w-[1100px] px-2 mx-auto leading-[1.15] tracking-tight">
              15,000+ Company-wise LeetCode Interview Questions
            </h1>
            <p className="text-base font-normal text-muted-foreground text-center max-w-2xl mx-auto leading-relaxed">
              Filter by company, topic, and difficulty. Practice smarter for your next tech
              interview.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/dashboard">
                <Button size="lg" className="h-12 px-8 text-base leading-none">
                  DSA
                </Button>
              </Link>
              <Link href="/system-design">
                <Button size="lg" variant="outline" className="h-12 px-8 text-base leading-none">
                  System Design
                </Button>
              </Link>
            </div>
            <div className="mt-6 grid w-full max-w-[92vw] md:max-w-[1100px] [&>*]:[grid-area:1/1]">
              <div className={focusLabel === "DSA" ? undefined : "invisible"}>
                <DsaPreview />
              </div>
              <div className={focusLabel === "DSA" ? "invisible" : undefined}>
                <SystemDesignPreview active={focusLabel === "System Design"} />
              </div>
            </div>
          </div>
        </div>
        <HatchDivider />
      </main>
    </div>
  );
}

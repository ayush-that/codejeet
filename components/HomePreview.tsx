import Image from "next/image";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Play } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { DifficultyBadge } from "@/components/ui/difficulty-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

type Difficulty = "Easy" | "Medium" | "Hard";

const STATS = [
  {
    label: "Total Solved",
    solved: 24,
    total: 2800,
    text: "",
    bar: "bg-primary",
    track: "bg-muted",
  },
  {
    label: "Easy",
    solved: 6,
    total: 716,
    text: "text-green-600 dark:text-green-400",
    bar: "bg-green-600 dark:bg-green-400",
    track: "bg-green-200 dark:bg-green-950",
  },
  {
    label: "Medium",
    solved: 10,
    total: 1447,
    text: "text-yellow-600 dark:text-yellow-400",
    bar: "bg-yellow-600 dark:bg-yellow-400",
    track: "bg-yellow-200 dark:bg-yellow-950",
  },
  {
    label: "Hard",
    solved: 8,
    total: 637,
    text: "text-red-600 dark:text-red-400",
    bar: "bg-red-600 dark:bg-red-400",
    track: "bg-red-200 dark:bg-red-950",
  },
];

const ROWS: [string, string, Difficulty, string[], string, boolean][] = [
  [
    "Separate Black and White Balls",
    "1Kosmos",
    "Medium",
    ["Two Pointers", "String", "Greedy"],
    "64.0%",
    true,
  ],
  [
    "Minimum Operations to Reduce an Integer to 0",
    "6sense",
    "Medium",
    ["Dynamic Programming", "Greedy", "Bit Manipulation"],
    "61.1%",
    true,
  ],
  ["Find the Peaks", "Accelya", "Easy", ["Array", "Enumeration"], "75.0%", true],
  ["Two Sum", "Accenture", "Easy", ["Array", "Hash Table"], "57.1%", true],
  [
    "Replace the Substring for Balanced String",
    "Accolite",
    "Medium",
    ["String", "Sliding Window"],
    "40.6%",
    true,
  ],
  ["Fill Missing Data", "Acko", "Easy", [], "72.5%", true],
  [
    "Count All Valid Pickup and Delivery Options",
    "Acko",
    "Hard",
    ["Math", "Dynamic Programming", "Combinatorics"],
    "64.9%",
    false,
  ],
  ["Game of Life", "Acorns", "Medium", ["Array", "Matrix", "Simulation"], "72.4%", true],
  ["Reformat Phone Number", "Activision", "Easy", ["String"], "67.6%", true],
  ["Two Sum", "Adobe", "Easy", ["Array", "Hash Table"], "57.1%", true],
];

const field = "flex h-9 items-center rounded-md border border-input px-3 text-sm shadow-sm";
const pageButton =
  "flex h-8 items-center gap-2 rounded-[2px] border border-border bg-card px-3 text-xs font-medium";

function FakeSelect({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cn(field, "justify-between", className)}>
      {label}
      <ChevronDown className="h-4 w-4 opacity-50" />
    </div>
  );
}

export function DsaPreview() {
  return (
    <Card
      role="img"
      aria-label="CodeJeet dashboard showing company-wise LeetCode questions filtered by difficulty and topic"
      className="pointer-events-none select-none w-full text-left"
    >
      <CardContent className="pt-6 flex flex-col gap-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {STATS.map((s) => (
            <Card key={s.label} className="bg-background/50">
              <CardContent className="pt-6">
                <div className="flex justify-between items-baseline">
                  <div className={cn("text-2xl font-bold", s.text)}>{s.solved}</div>
                  <div className="text-sm text-muted-foreground">/ {s.total}</div>
                </div>
                <div className="text-sm text-muted-foreground">{s.label}</div>
                <div className={cn("mt-2 h-2 w-full overflow-hidden rounded-full", s.track)}>
                  <div
                    className={cn("h-full", s.bar)}
                    style={{ width: `${(s.solved / s.total) * 100}%` }}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="hidden lg:flex gap-4">
          <div className={cn(field, "w-[260px] text-muted-foreground")}>Search companies...</div>
          <FakeSelect label="Difficulty" className="min-w-[200px]" />
          <FakeSelect label="Topics" className="min-w-[200px]" />
          <FakeSelect label="All" className="w-56" />
          <FakeSelect label="Free" className="w-44" />
        </div>

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-4" />
                <TableHead>Title</TableHead>
                <TableHead className="hidden sm:table-cell">Company</TableHead>
                <TableHead>Difficulty</TableHead>
                <TableHead className="hidden lg:table-cell">Topics</TableHead>
                {["Acceptance", "Frequency"].map((h) => (
                  <TableHead key={h} className="hidden md:table-cell text-center">
                    <div className="flex items-center justify-center gap-1">
                      {h}
                      <ChevronDown className="h-4 w-4 opacity-30" />
                    </div>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {ROWS.map(([title, company, difficulty, topics, acceptance, solved]) => (
                <TableRow key={`${title}-${company}`}>
                  <TableCell className="w-4">
                    <div
                      className={cn(
                        "h-4 w-4 rounded-sm border border-primary shadow",
                        solved && "bg-primary text-primary-foreground"
                      )}
                    >
                      {solved && <Check className="h-full w-full" />}
                    </div>
                  </TableCell>
                  <TableCell>{title}</TableCell>
                  <TableCell className="hidden sm:table-cell">{company}</TableCell>
                  <TableCell>
                    <DifficultyBadge difficulty={difficulty} />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <div className="flex flex-wrap gap-1">
                      {topics.length === 0 ? (
                        <span className="text-muted-foreground">-</span>
                      ) : (
                        topics.map((topic) => (
                          <span
                            key={topic}
                            className="px-2 py-1 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-700 dark:text-blue-400"
                          >
                            {topic}
                          </span>
                        ))
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-center">{acceptance}</TableCell>
                  <TableCell className="hidden md:table-cell text-center">100.0%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="hidden md:flex items-center justify-between py-4 px-2">
            <div className="flex items-center gap-2">
              <p className="text-sm text-muted-foreground">Items per page</p>
              <FakeSelect label="10" className="w-[70px]" />
            </div>
            <div className="flex items-center gap-2">
              <div className={pageButton}>
                <ChevronLeft className="h-4 w-4" />
              </div>
              <div className={pageButton}>
                <ChevronLeft className="h-4 w-4" />
                Previous
              </div>
              <div className="text-sm font-medium">1 / 1433</div>
              <div className={pageButton}>
                Next
                <ChevronRight className="h-4 w-4" />
              </div>
              <div className={pageButton}>
                <ChevronRight className="h-4 w-4" />
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const TOC: [string, number][] = [
  ["Chapter 1: Scale from Zero to Millions of Users", 1],
  ["Introduction", 2],
  ["Section 1: Single Server Setup", 2],
  ["Request Flow", 3],
  ["Traffic Sources", 3],
  ["Section 2: Database Separation", 2],
  ["Database Choices", 3],
  ["Section 3: Vertical vs Horizontal Scaling", 2],
  ["Vertical Scaling", 3],
  ["Horizontal Scaling", 3],
  ["Section 4: Load Balancer", 2],
  ["Section 5: Database Replication", 2],
  ["Master-Slave Model", 3],
  ["Benefits", 3],
  ["Failure Handling", 3],
  ["Section 6: Caching", 2],
  ["Caching considerations", 3],
  ["Section 7: Content Delivery Network (CDN)", 2],
  ["Workflow", 3],
  ["CDN considerations", 3],
  ["Section 8: Stateless Web Tier", 2],
];

const CHAPTERS = [
  "Chapter 1: Scale from Zero to Millions of Users",
  "Chapter 2: Back-of-the-Envelope Estimation",
  "Chapter 3: A Framework for System Design Interviews",
  "Chapter 4: Design a Rate Limiter",
  "Chapter 5: Design Consistent Hashing",
  "Chapter 6: Design a Key-Value Store",
  "Chapter 7: Design a Unique ID Generator in Distributed Systems",
  "Chapter 8: Design a URL Shortener",
  "Chapter 9: Design a Web Crawler",
  "Chapter 10: Design a Notification System",
  "Chapter 11: Design a News Feed System",
  "Chapter 12: Design a Chat System",
  "Chapter 13: Design a Search Autocomplete System",
  "Chapter 14: Design YouTube",
  "Chapter 15: Design Google Drive",
  "Chapter 16: Proximity Service",
];

export function SystemDesignPreview({ active = true }: { active?: boolean } = {}) {
  return (
    <div
      role="img"
      aria-label="CodeJeet system design lesson showing how to scale an app to millions of users"
      className="pointer-events-none select-none w-full text-left grid grid-cols-1 lg:grid-cols-12 gap-6 max-h-[900px] overflow-hidden [mask-image:linear-gradient(to_bottom,black_85%,transparent)]"
    >
      <ul className="hidden lg:block lg:col-span-3 space-y-1 text-sm">
        <li className="font-medium mb-2 text-muted-foreground">On this page</li>
        {TOC.map(([text, depth]) => (
          <li
            key={text}
            className={cn(
              "leading-6",
              depth > 2 && "pl-4",
              text === "Introduction" ? "text-foreground" : "text-muted-foreground"
            )}
          >
            {text}
          </li>
        ))}
      </ul>
      <div className="lg:col-span-6 prose dark:prose-invert max-w-none prose-headings:mt-6 prose-headings:mb-2 prose-p:my-2">
        <div className="mb-2 text-[2.25em] font-extrabold leading-[1.1111111] text-[color:var(--tw-prose-headings)] underline">
          Chapter 1: Scale from Zero to Millions of Users
        </div>
        <div className="relative my-4 aspect-video overflow-hidden rounded-lg border">
          {active && (
            <Image
              src="https://i.ytimg.com/vi/tjubQ97lxA4/maxresdefault.jpg"
              alt=""
              fill
              loading="eager"
              sizes="(max-width: 1024px) 92vw, 550px"
              className="!m-0 object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent" />
          <div className="absolute left-4 top-3 text-white">
            <div className="text-lg font-semibold leading-tight">
              Scale an App to Millions of Users - System Design
            </div>
            <div className="text-xs opacity-80">Caleb Curry</div>
          </div>
          <div className="absolute left-1/2 top-1/2 flex h-12 w-[68px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl bg-[#ff0033]">
            <Play className="h-6 w-6 fill-white text-white" />
          </div>
        </div>
        <h2 className="underline">Introduction</h2>
        <p>
          Scaling a system to support millions of users is a complex, iterative journey requiring
          refinement and optimization. This chapter outlines how to begin with a single server setup
          and scale the architecture step by step to handle millions of users.
        </p>
        <hr />
        <h2 className="underline">Section 1: Single Server Setup</h2>
        <p>Initially, all components (web app, database, cache) run on a single server.</p>
        {active ? (
          <Image
            src="/system-design/01. Scaling/images/single-server.png"
            alt=""
            width={800}
            height={600}
            loading="eager"
            sizes="(max-width: 1024px) 92vw, 450px"
            className="rounded-lg border w-full max-w-[400px] sm:ml-12 h-auto"
          />
        ) : (
          <div
            aria-hidden="true"
            className="rounded-lg border w-full max-w-[400px] sm:ml-12 aspect-[4/3]"
          />
        )}
      </div>
      <ul className="hidden lg:block lg:col-span-3 space-y-1 text-sm">
        <li className="font-medium mb-2 text-muted-foreground">Chapters</li>
        {CHAPTERS.map((title, i) => (
          <li
            key={title}
            className={cn("leading-6", i === 0 ? "text-foreground" : "text-muted-foreground")}
          >
            {title}
          </li>
        ))}
      </ul>
    </div>
  );
}

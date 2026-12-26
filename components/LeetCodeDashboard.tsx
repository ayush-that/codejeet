"use client";

import React, {
  Suspense,
  useState,
  useMemo,
  useEffect,
  useRef,
  useDeferredValue,
  useCallback,
} from "react";
import { useSearchParams } from "next/navigation";
import { useOptionalAuth } from "@/components/ClerkAuthProvider";
import { syncSignedInProgress, updateQuestionProgress } from "@/utils/progressUtils";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { DifficultyBadge } from "@/components/ui/difficulty-badge";
import TopicDropdown from "@/components/TopicDropdown";
import { QuestionTableSponsor } from "@/components/AdPlacements";
import { toDisplayRow, type DashboardIndex } from "@/lib/dashboard/decode";
import {
  computeStatsFromIndex,
  dashboardQueryFromSearch,
  indexUniqueProblems,
  filterLinks,
  sortLinks,
  type SortOrder,
} from "@/lib/dashboard/query";
import { type Difficulty, type Timeframe } from "@/lib/dashboard/schema";
import {
  computeInitialSnapshotStats,
  type DashboardInitialSnapshot,
} from "@/lib/dashboard/initial-shared";

interface LeetCodeDashboardProps {
  index: DashboardIndex | null;
  loading?: boolean;
  error?: string | null;
  onRetry: () => void;
  initialSnapshot?: DashboardInitialSnapshot | null;
}

// Client navigations update this hook. A popstate listener does not see them.
function DashboardUrlSearch({ onQuery }: { onQuery: (query: string) => void }) {
  const params = useSearchParams();
  const serialized = params.toString();
  useEffect(() => {
    onQuery(dashboardQueryFromSearch(serialized.length > 0 ? `?${serialized}` : ""));
  }, [onQuery, serialized]);
  return null;
}

const EMPTY_STATS = {
  total: 0,
  totalSolved: 0,
  easy: 0,
  easySolved: 0,
  medium: 0,
  mediumSolved: 0,
  hard: 0,
  hardSolved: 0,
};

function readStoredCheckedItems(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const savedItems = localStorage.getItem("leetcode-checked-items");
    if (!savedItems) return {};
    const parsed: unknown = JSON.parse(savedItems);
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, boolean>) : {};
  } catch {
    try {
      localStorage.removeItem("leetcode-checked-items");
    } catch {}
    return {};
  }
}

const LeetCodeDashboard: React.FC<LeetCodeDashboardProps> = ({
  index,
  loading = false,
  error = null,
  onRetry,
  initialSnapshot = null,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty[]>([]);
  const [checkedItems, setCheckedItems] = useState<{ [key: string]: boolean }>({});
  const [currentPage, setCurrentPage] = useState(1);
  const appliedUrlQuery = useRef<string | null>(null);
  const applyUrlQuery = useCallback((query: string) => {
    if (appliedUrlQuery.current === query) return;
    appliedUrlQuery.current = query;
    setSearchQuery(query);
    setCurrentPage(1);
  }, []);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  // Page 1 shows the most-asked questions instead of arbitrary CSV order.
  const [frequencySort, setFrequencySort] = useState<SortOrder>("desc");
  const [acceptanceSort, setAcceptanceSort] = useState<SortOrder>(null);
  const [timeframeFilter, setTimeframeFilter] = useState<Timeframe>("all");
  const [premiumFilter, setPremiumFilter] = useState("free");
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);

  // React's native debounce: the input stays instant while the 15k-link filter
  // re-runs at lower priority. The company dropdown keeps the raw value.
  const deferredSearch = useDeferredValue(searchQuery);

  // The server-rendered first page only matches while every control sits at
  // its default, so any interaction falls back to skeletons until the full
  // index arrives. It never blocks subscribeToDashboard: the store keeps
  // loading in the background either way.
  const isDefaultView =
    searchQuery === "" &&
    deferredSearch === "" &&
    difficultyFilter.length === 0 &&
    selectedTopics.length === 0 &&
    timeframeFilter === "all" &&
    premiumFilter === "free" &&
    frequencySort === "desc" &&
    acceptanceSort === null &&
    currentPage === 1 &&
    itemsPerPage === 10;
  const usingInitialSnapshot =
    index === null && !error && initialSnapshot !== null && isDefaultView;

  const { isSignedIn } = useOptionalAuth();
  const checkedItemsRef = useRef(checkedItems);
  const touchedDuringSyncRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    checkedItemsRef.current = checkedItems;
  }, [checkedItems]);

  useEffect(() => {
    const stored = readStoredCheckedItems();
    if (Object.keys(stored).length === 0) return;
    const merged = { ...stored, ...checkedItemsRef.current };
    checkedItemsRef.current = merged;
    setCheckedItems(merged);
  }, []);

  // On sign-in: adopt server progress, then sync only local marks not on server.
  useEffect(() => {
    if (!isSignedIn) return;
    let cancelled = false;
    (async () => {
      touchedDuringSyncRef.current.clear();
      const { remote } = await syncSignedInProgress(
        () => checkedItemsRef.current,
        () => cancelled
      );
      if (cancelled || remote === null) return;
      const next = { ...checkedItemsRef.current };
      for (const slug of Object.keys(remote)) {
        if (!touchedDuringSyncRef.current.has(slug)) next[slug] = true;
      }
      checkedItemsRef.current = next;
      setCheckedItems(next);
      localStorage.setItem("leetcode-checked-items", JSON.stringify(next));
    })();
    return () => {
      cancelled = true;
    };
  }, [isSignedIn]);

  const handleCheckboxChange = (id: string, value: boolean) => {
    touchedDuringSyncRef.current.add(id);
    const next = { ...readStoredCheckedItems(), ...checkedItemsRef.current, [id]: value };
    checkedItemsRef.current = next;
    setCheckedItems(next);
    localStorage.setItem("leetcode-checked-items", JSON.stringify(next));
    // Fire-and-forget: never block the UI on the network.
    if (isSignedIn) void updateQuestionProgress(id, value);
  };

  // Counts come precomputed from the build, so no 11M-comparison scan on mount.
  const companyStats = useMemo(() => {
    if (!index) return [];
    return index.companies
      .map((slug, i) => ({
        slug,
        name: index.companyNames[i],
        count: index.companyCounts[i],
        searchKey: index.companyLower[i],
      }))
      .sort((a, b) => b.count - a.count);
  }, [index]);

  const uniqueTopics = useMemo(
    () => index?.topics ?? initialSnapshot?.topics ?? [],
    [index, initialSnapshot]
  );

  const filteredLinks = useMemo(() => {
    if (!index) return [];
    return filterLinks(index, {
      search: deferredSearch,
      difficulties: difficultyFilter,
      topics: selectedTopics,
      timeframe: timeframeFilter,
      premium: premiumFilter as "free" | "premium" | "all",
    });
  }, [index, deferredSearch, difficultyFilter, selectedTopics, timeframeFilter, premiumFilter]);

  const sortedLinks = useMemo(() => {
    if (!index) return [];
    return sortLinks(index, filteredLinks, frequencySort, acceptanceSort);
  }, [index, filteredLinks, frequencySort, acceptanceSort]);

  const uniqueProblems = useMemo(
    () => (index ? indexUniqueProblems(index, filteredLinks) : null),
    [index, filteredLinks]
  );

  const { statistics, solvedCountsLoading } = useMemo(() => {
    if (uniqueProblems) {
      return {
        statistics: computeStatsFromIndex(uniqueProblems, checkedItems),
        solvedCountsLoading: false,
      };
    }
    if (usingInitialSnapshot && initialSnapshot) {
      const result = computeInitialSnapshotStats(initialSnapshot, checkedItems);
      return {
        statistics: result.stats,
        solvedCountsLoading: result.solvedPending,
      };
    }
    return { statistics: EMPTY_STATS, solvedCountsLoading: false };
  }, [uniqueProblems, checkedItems, usingInitialSnapshot, initialSnapshot]);

  const handleFrequencySort = () => {
    setFrequencySort((prev) => {
      if (prev === null) return "desc";
      if (prev === "desc") return "asc";
      return null;
    });
  };

  const handleAcceptanceSort = () => {
    setAcceptanceSort((prev) => {
      if (prev === null) return "desc";
      if (prev === "desc") return "asc";
      return null;
    });
  };

  const companyQueryLower = searchQuery.toLowerCase();
  const totalFilteredCount = index
    ? filteredLinks.length
    : usingInitialSnapshot
      ? (initialSnapshot?.totalFiltered ?? 0)
      : 0;
  const totalPages = Math.max(1, Math.ceil(totalFilteredCount / itemsPerPage));
  const currentPageToUse = Math.min(currentPage, totalPages);

  // Only the visible page is materialised into display strings.
  const currentItems = useMemo(() => {
    if (!index) return usingInitialSnapshot ? (initialSnapshot?.rows ?? []) : [];
    const start = (currentPageToUse - 1) * itemsPerPage;
    return sortedLinks
      .slice(start, start + itemsPerPage)
      .map((linkIndex) => toDisplayRow(index, linkIndex));
  }, [index, sortedLinks, currentPageToUse, itemsPerPage, usingInitialSnapshot, initialSnapshot]);

  const goToFirstPage = () => setCurrentPage(1);
  const goToLastPage = () => setCurrentPage(totalPages);

  const handleDifficultyChange = (options: string[]) => {
    setDifficultyFilter(options as Difficulty[]);
    setCurrentPage(1);
  };

  const handleTopicChange = (options: string[]) => {
    setSelectedTopics(options);
    setCurrentPage(1);
  };

  const handleTimeframeChange = (value: string) => {
    setTimeframeFilter(value as Timeframe);
    setCurrentPage(1);
  };

  const handlePremiumChange = (value: string) => {
    setPremiumFilter(value);
    setCurrentPage(1);
  };

  const handleItemsPerPageChange = (value: string) => {
    const newItemsPerPage = parseInt(value);
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
  };

  const goToNextPage = () => {
    setCurrentPage((prev) => {
      const base = Math.min(prev, totalPages);
      return Math.min(base + 1, totalPages);
    });
  };

  const goToPreviousPage = () => {
    setCurrentPage((prev) => Math.max(Math.min(prev, totalPages) - 1, 1));
  };

  return (
    <div className="p-6">
      <Suspense fallback={null}>
        <DashboardUrlSearch onQuery={applyUrlQuery} />
      </Suspense>
      <Card className="w-full">
        <CardContent className="pt-6">
          <div className="flex flex-col gap-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card className="bg-background/50">
                <CardContent className="pt-6">
                  <div className="flex justify-between items-baseline">
                    <div className="text-2xl font-bold">
                      {solvedCountsLoading ? (
                        <span
                          className="inline-block h-7 w-10 rounded bg-muted animate-pulse align-middle"
                          aria-label="Loading solved count"
                        />
                      ) : (
                        statistics.totalSolved
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground">/ {statistics.total}</div>
                  </div>
                  <div className="text-sm text-muted-foreground">Total Solved</div>
                  <div className="mt-2">
                    <Progress
                      value={(statistics.totalSolved / statistics.total) * 100}
                      className="h-2 bg-muted [&>div]:bg-primary"
                    />
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-background/50">
                <CardContent className="pt-6">
                  <div className="flex justify-between items-baseline">
                    <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                      {solvedCountsLoading ? (
                        <span
                          className="inline-block h-7 w-10 rounded bg-muted animate-pulse align-middle"
                          aria-label="Loading solved count"
                        />
                      ) : (
                        statistics.easySolved
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground">/ {statistics.easy}</div>
                  </div>
                  <div className="text-sm text-muted-foreground">Easy</div>
                  <div className="mt-2">
                    <Progress
                      value={(statistics.easySolved / statistics.easy) * 100}
                      className="h-2 [&>div]:bg-green-600 dark:[&>div]:bg-green-400 bg-green-200 dark:bg-green-950"
                    />
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-background/50">
                <CardContent className="pt-6">
                  <div className="flex justify-between items-baseline">
                    <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                      {solvedCountsLoading ? (
                        <span
                          className="inline-block h-7 w-10 rounded bg-muted animate-pulse align-middle"
                          aria-label="Loading solved count"
                        />
                      ) : (
                        statistics.mediumSolved
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground">/ {statistics.medium}</div>
                  </div>
                  <div className="text-sm text-muted-foreground">Medium</div>
                  <div className="mt-2">
                    <Progress
                      value={(statistics.mediumSolved / statistics.medium) * 100}
                      className="h-2 [&>div]:bg-yellow-600 dark:[&>div]:bg-yellow-400 bg-yellow-200 dark:bg-yellow-950"
                    />
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-background/50">
                <CardContent className="pt-6">
                  <div className="flex justify-between items-baseline">
                    <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                      {solvedCountsLoading ? (
                        <span
                          className="inline-block h-7 w-10 rounded bg-muted animate-pulse align-middle"
                          aria-label="Loading solved count"
                        />
                      ) : (
                        statistics.hardSolved
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground">/ {statistics.hard}</div>
                  </div>
                  <div className="text-sm text-muted-foreground">Hard</div>
                  <div className="mt-2">
                    <Progress
                      value={(statistics.hardSolved / statistics.hard) * 100}
                      className="h-2 [&>div]:bg-red-600 dark:[&>div]:bg-red-400 bg-red-200 dark:bg-red-950"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="flex flex-col md:flex-row gap-4">
              <div
                className="md:w-[260px] relative"
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setShowCompanyDropdown(false);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setShowCompanyDropdown(false);
                }}
              >
                <Input
                  placeholder="Search companies..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowCompanyDropdown(true);
                    setCurrentPage(1);
                  }}
                  onFocus={() => setShowCompanyDropdown(true)}
                  className="w-full"
                />
                {searchQuery && showCompanyDropdown && (
                  <div className="absolute left-0 right-0 mt-1 z-20 rounded-md border bg-popover text-popover-foreground shadow-md max-h-64 overflow-y-auto">
                    <ul className="py-1 text-sm">
                      {companyStats
                        .filter((c) => c.searchKey.includes(companyQueryLower))
                        .slice(0, 10)
                        .map((c) => (
                          <li
                            key={c.slug}
                            className="px-3 py-2 hover:bg-accent hover:text-accent-foreground cursor-pointer"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setSearchQuery(c.name);
                              setShowCompanyDropdown(false);
                              setCurrentPage(1);
                            }}
                          >
                            {c.name}{" "}
                            <span className="text-xs text-muted-foreground">({c.count})</span>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
              </div>

              <TopicDropdown
                options={["Easy", "Medium", "Hard"]}
                selectedOptions={difficultyFilter}
                setSelectedOptions={handleDifficultyChange}
                placeholder="Difficulty"
              />

              <TopicDropdown
                options={uniqueTopics}
                selectedOptions={selectedTopics}
                setSelectedOptions={handleTopicChange}
                placeholder="Topics"
              />

              <Select value={timeframeFilter} onValueChange={handleTimeframeChange}>
                <SelectTrigger className="w-full md:w-56">
                  <SelectValue placeholder="Last Appeared" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="30_days">30 Days</SelectItem>
                  <SelectItem value="3_months">3 Months</SelectItem>
                  <SelectItem value="6_months">6 Months</SelectItem>
                  <SelectItem value="more_than_6m">More Than 6 Months</SelectItem>
                </SelectContent>
              </Select>

              <Select value={premiumFilter} onValueChange={handlePremiumChange}>
                <SelectTrigger className="w-full md:w-44">
                  <SelectValue placeholder="Access" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="premium">Premium</SelectItem>
                  <SelectItem value="all">All Questions</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {loading && !usingInitialSnapshot ? (
              <>
                <div className="rounded-md border hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-4"></TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>Company</TableHead>
                        <TableHead>Difficulty</TableHead>
                        <TableHead>Topics</TableHead>
                        <TableHead className="text-center">Acceptance</TableHead>
                        <TableHead className="text-center">Frequency</TableHead>
                        <TableHead className="w-14" aria-hidden="true"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[...Array(itemsPerPage)].map((_, i) => (
                        <TableRow key={`skeleton-${i}`}>
                          <TableCell className="w-4">
                            <div className="w-4 h-4 bg-muted animate-pulse rounded" />
                          </TableCell>
                          <TableCell>
                            <div className="w-32 h-4 bg-muted animate-pulse rounded" />
                          </TableCell>
                          <TableCell>
                            <div className="w-20 h-4 bg-muted animate-pulse rounded" />
                          </TableCell>
                          <TableCell>
                            <div className="w-16 h-6 bg-muted animate-pulse rounded-full" />
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <div className="w-16 h-5 bg-muted animate-pulse rounded-full" />
                              <div className="w-20 h-5 bg-muted animate-pulse rounded-full" />
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="w-12 h-4 bg-muted animate-pulse rounded mx-auto" />
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="w-12 h-4 bg-muted animate-pulse rounded mx-auto" />
                          </TableCell>
                          <TableCell className="flex items-center gap-2" aria-hidden="true">
                            <div className="h-9 w-9 opacity-0" />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <div className="hidden md:flex flex-col sm:flex-row items-center justify-between py-4 px-2 gap-4">
                    <div className="flex items-center space-x-2 w-full sm:w-auto">
                      <p className="text-sm text-muted-foreground whitespace-nowrap">
                        Items per page
                      </p>
                      <Select
                        value={itemsPerPage.toString()}
                        onValueChange={handleItemsPerPageChange}
                      >
                        <SelectTrigger className="w-[70px]">
                          <SelectValue placeholder={itemsPerPage} />
                        </SelectTrigger>
                        <SelectContent>
                          {[5, 10, 20, 50, 100].map((size) => (
                            <SelectItem key={size} value={size.toString()}>
                              {size}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center space-x-2 w-full sm:w-auto justify-center">
                      <div className="w-8 h-8 bg-muted animate-pulse rounded" />
                      <div className="w-8 h-8 bg-muted animate-pulse rounded" />
                      <div className="w-16 h-4 bg-muted animate-pulse rounded" />
                      <div className="w-8 h-8 bg-muted animate-pulse rounded" />
                      <div className="w-8 h-8 bg-muted animate-pulse rounded" />
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 md:hidden">
                  {[...Array(itemsPerPage)].map((_, i) => (
                    <Card key={`skeleton-mobile-${i}`} className="p-4 bg-background/50 border">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 bg-muted animate-pulse rounded" />
                          <div>
                            <div className="w-32 h-4 bg-muted animate-pulse rounded mb-2" />
                            <div className="w-20 h-3 bg-muted animate-pulse rounded" />
                          </div>
                        </div>
                        <div className="w-16 h-6 bg-muted animate-pulse rounded-full" />
                      </div>
                      <div className="mt-3 flex gap-1">
                        <div className="w-16 h-5 bg-muted animate-pulse rounded-full" />
                        <div className="w-20 h-5 bg-muted animate-pulse rounded-full" />
                      </div>
                    </Card>
                  ))}
                  <div className="flex md:hidden items-center justify-center py-4 px-2 gap-4 w-full">
                    <div className="flex items-center space-x-2">
                      <div className="w-8 h-8 bg-muted animate-pulse rounded" />
                      <div className="w-16 h-4 bg-muted animate-pulse rounded" />
                      <div className="w-8 h-8 bg-muted animate-pulse rounded" />
                    </div>
                  </div>
                </div>
              </>
            ) : error && !index ? (
              <div role="alert" className="flex flex-col items-center gap-3 p-8 text-center">
                <p className="text-muted-foreground">{error}</p>
                <Button variant="outline" size="sm" onClick={onRetry}>
                  Retry
                </Button>
              </div>
            ) : totalFilteredCount === 0 ? (
              <div className="p-4 text-center text-muted-foreground">
                No questions found , try some other filters?
              </div>
            ) : (
              <>
                <div className="rounded-md border hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-4"></TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>Company</TableHead>
                        <TableHead>Difficulty</TableHead>
                        <TableHead>Topics</TableHead>
                        <TableHead
                          className="text-center cursor-pointer hover:text-primary transition-colors"
                          onClick={handleAcceptanceSort}
                        >
                          <div className="flex items-center justify-center gap-1">
                            Acceptance
                            {acceptanceSort === "desc" && <ChevronDown className="h-4 w-4" />}
                            {acceptanceSort === "asc" && <ChevronUp className="h-4 w-4" />}
                            {acceptanceSort === null && (
                              <ChevronDown className="h-4 w-4 opacity-30" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead
                          className="text-center cursor-pointer hover:text-primary transition-colors"
                          onClick={handleFrequencySort}
                        >
                          <div className="flex items-center justify-center gap-1">
                            Frequency
                            {frequencySort === "desc" && <ChevronDown className="h-4 w-4" />}
                            {frequencySort === "asc" && <ChevronUp className="h-4 w-4" />}
                            {frequencySort === null && (
                              <ChevronDown className="h-4 w-4 opacity-30" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead className="w-14" aria-hidden="true"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {currentItems.flatMap((row, index) => [
                        <TableRow key={row.key}>
                          <TableCell className="w-4">
                            <Checkbox
                              checked={checkedItems[row.slug] || false}
                              onCheckedChange={(value) =>
                                handleCheckboxChange(row.slug, Boolean(value))
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <a
                              href={row.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={
                                row.premium
                                  ? "Open on LintCode (LeetCode premium)"
                                  : "Open on LeetCode"
                              }
                              className="text-foreground hover:text-primary hover:underline"
                            >
                              {row.title}
                            </a>
                          </TableCell>
                          <TableCell>
                            <div>{row.company}</div>
                          </TableCell>
                          <TableCell>
                            <DifficultyBadge difficulty={row.difficulty} />
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {row.topics.length === 0 ? (
                                <span className="text-muted-foreground">-</span>
                              ) : (
                                row.topics.map((topic) => (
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
                          <TableCell className="text-center">{row.acceptance}</TableCell>
                          <TableCell className="text-center">{row.frequency}</TableCell>
                          <TableCell className="flex items-center gap-2" aria-hidden="true">
                            <div className="h-9 w-9 opacity-0" />
                          </TableCell>
                        </TableRow>,
                        index === 4 ? (
                          <TableRow
                            key="question-table-sponsor"
                            className="bg-background hover:bg-background"
                          >
                            <TableCell colSpan={8} className="p-2">
                              <QuestionTableSponsor />
                            </TableCell>
                          </TableRow>
                        ) : null,
                      ])}
                    </TableBody>
                  </Table>
                  <div className="hidden md:flex flex-col sm:flex-row items-center justify-between py-4 px-2 gap-4">
                    <div className="flex items-center space-x-2 w-full sm:w-auto">
                      <p className="text-sm text-muted-foreground whitespace-nowrap">
                        Items per page
                      </p>
                      <Select
                        value={itemsPerPage.toString()}
                        onValueChange={handleItemsPerPageChange}
                      >
                        <SelectTrigger className="w-[70px]">
                          <SelectValue placeholder={itemsPerPage} />
                        </SelectTrigger>
                        <SelectContent>
                          {[5, 10, 20, 50, 100].map((size) => (
                            <SelectItem key={size} value={size.toString()}>
                              {size}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex items-center space-x-2 w-full sm:w-auto justify-center">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={goToFirstPage}
                        disabled={currentPageToUse === 1}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={goToPreviousPage}
                        disabled={currentPageToUse === 1}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        <span className="hidden sm:inline ml-2">Previous</span>
                      </Button>
                      <div className="text-sm font-medium whitespace-nowrap">
                        {currentPageToUse} / {totalPages}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={goToNextPage}
                        disabled={currentPageToUse === totalPages}
                      >
                        <span className="hidden sm:inline mr-2">Next</span>
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={goToLastPage}
                        disabled={currentPageToUse === totalPages}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 md:hidden">
                  {currentItems.flatMap((row, index) => [
                    <Card key={row.key} className="p-4 bg-background/50 border">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={checkedItems[row.slug] || false}
                            onCheckedChange={(value) =>
                              handleCheckboxChange(row.slug, Boolean(value))
                            }
                          />
                          <div>
                            <a
                              href={row.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={
                                row.premium
                                  ? "Open on LintCode (LeetCode premium)"
                                  : "Open on LeetCode"
                              }
                              className="font-medium hover:underline"
                            >
                              {row.title}
                            </a>
                            <div className="text-xs text-muted-foreground">{row.company}</div>
                          </div>
                        </div>
                        <DifficultyBadge difficulty={row.difficulty} />
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1">
                        {row.topics.length === 0 ? (
                          <span className="text-muted-foreground">-</span>
                        ) : (
                          row.topics.map((topic) => (
                            <span
                              key={topic}
                              className="px-2 py-1 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-700 dark:text-blue-400"
                            >
                              {topic}
                            </span>
                          ))
                        )}
                      </div>
                    </Card>,
                    index === 4 ? <QuestionTableSponsor key="question-list-sponsor" /> : null,
                  ])}

                  <div className="flex md:hidden items-center justify-center py-4 px-2 gap-4 w-full">
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={goToPreviousPage}
                        disabled={currentPageToUse === 1}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <div className="text-sm font-medium whitespace-nowrap">
                        {currentPageToUse} / {totalPages}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={goToNextPage}
                        disabled={currentPageToUse === totalPages}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default LeetCodeDashboard;

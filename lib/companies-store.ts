export interface CompanySummary {
  slug: string;
  displayName: string;
  questionCount: number;
  difficultyDist: { easy: number; medium: number; hard: number };
}

export interface CompaniesStore {
  companies: CompanySummary[];
  loading: boolean;
  error: string | null;
}

export const COMPANIES_PAGE_SIZE = 24;

const LOAD_ERROR = "Couldn't load companies.";

export function companiesStatusCopy(snapshot: CompaniesStore, visibleCount: number): string | null {
  if (snapshot.error) return snapshot.error;
  if (!snapshot.loading && visibleCount === 0) return "No companies found.";
  return null;
}

export function sortCompanySummaries(entries: Iterable<CompanySummary>): CompanySummary[] {
  return Array.from(entries, ({ slug, displayName, questionCount, difficultyDist }) => ({
    slug,
    displayName,
    questionCount,
    difficultyDist,
  })).sort((a, b) => b.questionCount - a.questionCount);
}

export function createCompaniesStore(load: () => Promise<CompanySummary[]>) {
  let store: CompaniesStore = { companies: [], loading: true, error: null };
  const listeners = new Set<() => void>();
  let fetchStarted = false;
  let requestGen = 0;

  function emit() {
    listeners.forEach((l) => l());
  }

  function apply(next: CompaniesStore) {
    if (
      next.companies === store.companies &&
      next.loading === store.loading &&
      next.error === store.error
    ) {
      return;
    }
    store = next;
    emit();
  }

  function startFetch() {
    if (fetchStarted) return;
    fetchStarted = true;
    const gen = ++requestGen;
    apply({ companies: store.companies, loading: true, error: null });

    load()
      .then((companies) => {
        if (gen !== requestGen) return;
        store = { companies, loading: false, error: null };
        emit();
      })
      .catch(() => {
        if (gen !== requestGen) return;
        fetchStarted = false;
        store = { companies: [], loading: false, error: LOAD_ERROR };
        emit();
      });
  }

  return {
    subscribe(callback: () => void) {
      listeners.add(callback);
      startFetch();
      return () => {
        listeners.delete(callback);
      };
    },
    preload() {
      startFetch();
    },
    getSnapshot() {
      return store;
    },
    retry() {
      fetchStarted = false;
      store = { companies: store.companies, loading: true, error: null };
      emit();
      startFetch();
    },
  };
}

function loadCompaniesIndex(): Promise<CompanySummary[]> {
  return fetch("/data/company-index.json").then(async (r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = (await r.json()) as Record<string, CompanySummary>;
    return sortCompanySummaries(Object.values(data));
  });
}

const companiesStore = createCompaniesStore(loadCompaniesIndex);

export function subscribeToCompanies(callback: () => void): () => void {
  return companiesStore.subscribe(callback);
}

export function preloadCompanies(): void {
  companiesStore.preload();
}

export function getCompaniesSnapshot(): CompaniesStore {
  return companiesStore.getSnapshot();
}

export function retryCompanies(): void {
  companiesStore.retry();
}

// ponytail: stable reference. A fresh object each call makes useSyncExternalStore loop forever.
const serverSnapshot: CompaniesStore = { companies: [], loading: true, error: null };
export function getCompaniesServerSnapshot(): CompaniesStore {
  return serverSnapshot;
}

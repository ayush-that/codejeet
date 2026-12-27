## CodeJeet

**[codejeet.com](https://codejeet.com)** lists the LeetCode problems reported in interviews at 660+ companies (3,400+ unique problems), free and without an account. It is a free way to see [LeetCode company tags](https://codejeet.com/leetcode-company-tags) without LeetCode Premium.

> Company-wise interview questions are sourced from [liquidslr/leetcode-company-wise-problems](https://github.com/liquidslr/leetcode-company-wise-problems).

<img width="900" height="856" alt="image" src="https://github.com/user-attachments/assets/cc681e71-ce2a-4136-91b9-a496479ed98a" />

### Features

- **Company-wise questions** — frequency-sorted lists for 660+ companies (Google, Amazon, Meta, Apple, Microsoft, etc.)
- **Filtering** — by company, difficulty, topic, premium status, and timeframe
- **Full-text search** — across titles, companies, and topics
- **Progress tracking and notes** — kept in the browser, synced across devices if you sign in
- **Company comparison** — shared and unique problems for two companies
- **System design** — 16 chapters covering scaling, rate limiting, consistent hashing, URL shortener, chat systems, and more
- **Blog** — 2,700+ articles on DSA and interview prep

### Tech Stack

- **Next.js 16** (App Router, standalone server) with React 19
- **TypeScript**, **Tailwind CSS**, shadcn/ui + Radix primitives
- **Clerk** for optional sign-in, **PostgreSQL** for synced progress
- **Docker** behind Cloudflare

### How It Works

Question data lives in CSV files (`data/companies/`), one per company. At build time, a prebuild script turns them into the JSON the pages and the tracker read.

### Development

```bash
# Install dependencies
pnpm install

# Run dev server (Turbopack)
pnpm dev

# Build for production
pnpm run prebuild   # generates page data from the CSVs
pnpm build          # production build

# Lint & format
pnpm lint
pnpm format
```

### Deployment

Merges to `main` are built from the `Dockerfile` and deployed. `pnpm run build:worker` and `pnpm run preview` cover the Cloudflare Workers build.

### Project Structure

```
app/                  Next.js App Router pages
components/           React components (shadcn/ui + custom)
  ui/                 shadcn primitives
  magic-ui/           animation components
lib/                  data loading, stores, SEO, utilities
data/companies/       700 CSV files (one per company)
public/system-design/ markdown-based chapters
content/              blog markdown files
scripts/              build-data.ts (CSV → JSON prebuild)
```

### License

[GPL-3.0](LICENSE)

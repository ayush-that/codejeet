import Link from "next/link";
import { cache, type ComponentProps } from "react";
import { getProblemSlugs } from "@/lib/pseo-data";

export const getAvailableProblemSlugs = cache(
  async (): Promise<ReadonlySet<string>> => new Set(await getProblemSlugs())
);

type LinkProps = Omit<ComponentProps<typeof Link>, "href">;

export type ProblemLinkProps = LinkProps & {
  slug: string;
  availableSlugs?: ReadonlySet<string>;
};

function renderProblemLink({ slug, availableSlugs, ...props }: ProblemLinkProps) {
  const internal = availableSlugs?.has(slug) ?? false;
  const href = internal ? `/problem/${slug}` : `https://leetcode.com/problems/${slug}/`;

  if (internal) {
    return <Link prefetch={false} {...props} href={href} />;
  }

  const {
    prefetch: _prefetch,
    replace: _replace,
    scroll: _scroll,
    shallow: _shallow,
    passHref: _passHref,
    legacyBehavior: _legacyBehavior,
    locale: _locale,
    onNavigate: _onNavigate,
    ...anchorProps
  } = props;
  return <a {...anchorProps} href={href} />;
}

async function AsyncProblemLink(props: LinkProps & { slug: string }) {
  const availableSlugs = await getAvailableProblemSlugs();
  return renderProblemLink({ ...props, availableSlugs });
}

export function ProblemLink(props: ProblemLinkProps) {
  if (props.availableSlugs) return renderProblemLink(props);
  const { availableSlugs: _availableSlugs, ...asyncProps } = props;
  return <AsyncProblemLink {...asyncProps} />;
}

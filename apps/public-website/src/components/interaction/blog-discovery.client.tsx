"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition, type ReactNode, type MouseEvent } from "react";
import { blogQueryHref } from "../../lib/blog-query-href";
import type { PublicBlogEnvelope, SupportedLanguage } from "../../lib/types";
import { resumePublicIslandsForNavigation } from "./island-approach";

type Query = PublicBlogEnvelope["query"];

export function BlogDiscovery({
  basePath,
  query,
  filters,
  children,
  language,
  preview
}: Readonly<{
  basePath: string;
  query: Query;
  filters: ReactNode;
  children: ReactNode;
  language: SupportedLanguage;
  preview?: boolean;
}>) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const container = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const composing = useRef(false);
  const category = useRef(query.category);

  // Keep the same input mounted during partial navigations. History updates
  // may restore different filters, but never replace text still being typed.
  useEffect(() => {
    if (pending || timer.current !== undefined || composing.current) return;
    const search = container.current?.querySelector<HTMLInputElement>('input[name="q"]');
    const tag = container.current?.querySelector<HTMLSelectElement>('select[name="tag"]');
    if (search && search.value.trim() !== query.q) search.value = query.q;
    if (tag && tag.value !== query.tag) tag.value = query.tag;
    category.current = query.category;
  }, [pending, query.category, query.q, query.tag]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function navigate(replace = false, page = 1) {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    if (preview) return;
    const form = container.current?.querySelector<HTMLFormElement>("form");
    const values = form && new FormData(form);
    const href = blogQueryHref(basePath, {
      category: category.current,
      tag: String(values?.get("tag") ?? ""),
      q: String(values?.get("q") ?? ""),
      page
    });
    resumePublicIslandsForNavigation();
    startTransition(() => {
      if (replace) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    });
  }

  function scheduleSearch() {
    window.clearTimeout(timer.current);
    if (!composing.current) timer.current = window.setTimeout(() => navigate(true), 400);
  }

  function follow(event: MouseEvent<HTMLDivElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.altKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.metaKey
    )
      return;
    const link = (event.target as Element).closest<HTMLAnchorElement>(
      ".blogs-index-categories a, .blogs-index-pagination a, a[data-clear-articles]"
    );
    if (!link) return;
    event.preventDefault();
    if (link.hasAttribute("data-clear-articles")) {
      const input = container.current?.querySelector<HTMLInputElement>('input[name="q"]');
      const tag = container.current?.querySelector<HTMLSelectElement>('select[name="tag"]');
      if (input) input.value = "";
      if (tag) tag.value = "";
      category.current = "";
      navigate();
      input?.focus();
      return;
    }
    const params = new URL(link.href).searchParams;
    if (link.closest(".blogs-index-categories")) {
      category.current = params.get("category") ?? "";
      navigate();
    } else {
      navigate(false, Number(params.get("page") ?? "1"));
      container.current?.scrollIntoView({ block: "start" });
    }
  }

  return (
    <div
      ref={container}
      className="blogs-index-discovery"
      onClickCapture={follow}
      onSubmit={(event) => {
        event.preventDefault();
        navigate();
      }}
      onCompositionStart={() => {
        composing.current = true;
        window.clearTimeout(timer.current);
      }}
      onCompositionEnd={() => {
        composing.current = false;
        scheduleSearch();
      }}
      onChange={(event) => {
        if (event.target instanceof HTMLSelectElement) navigate();
        else if (event.target instanceof HTMLInputElement) scheduleSearch();
      }}
    >
      {filters}
      <div className="blogs-index-results" aria-busy={pending}>
        {pending ? (
          <div className="blogs-index-grid blogs-index-loading" role="status">
            <span className="sr-only">
              {language === "ar" ? "جارٍ تحميل المقالات" : "Loading articles"}
            </span>
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} aria-hidden="true" />
            ))}
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

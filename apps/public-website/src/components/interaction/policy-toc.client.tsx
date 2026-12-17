"use client";

import { useEffect, useState } from "react";
import type { PolicyDocumentHeading } from "@taskedin/cms-page-builder-engine";
import { trackReadingHeading } from "./reading-heading";

export function SectionTableOfContents({
  className = "policy-toc",
  headings,
  label,
  trackReadingPosition = false
}: Readonly<{
  className?: string;
  headings: readonly PolicyDocumentHeading[];
  label: string;
  trackReadingPosition?: boolean;
}>) {
  const [activeId, setActiveId] = useState(headings[0]?.id ?? "");

  useEffect(() => {
    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((element): element is HTMLElement => Boolean(element));
    if (elements.length === 0) return;
    if (trackReadingPosition) return trackReadingHeading(elements, setActiveId);
    if (!("IntersectionObserver" in window)) return;

    const visible = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top);
          else visible.delete(entry.target.id);
        }
        const first = [...visible.entries()].sort((left, right) => left[1] - right[1])[0];
        if (first) setActiveId(first[0]);
      },
      { rootMargin: "-18% 0px -68% 0px", threshold: [0, 1] }
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [headings, trackReadingPosition]);

  return (
    <nav aria-label={label} className={className}>
      <p className="policy-toc__label">{label}</p>
      <ol>
        {headings.map((heading) => (
          <li className={heading.level === 3 ? "policy-toc__nested" : undefined} key={heading.id}>
            <a
              aria-current={activeId === heading.id ? "location" : undefined}
              className={activeId === heading.id ? "is-active" : undefined}
              href={`#${heading.id}`}
            >
              {heading.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export const PolicyTableOfContents = SectionTableOfContents;

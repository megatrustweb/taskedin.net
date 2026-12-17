"use client";

import { useEffect, useState, type CSSProperties } from "react";

import type { MotionSectionPreset } from "../../lib/motion-policy";
import { sanitizeHtml } from "../../lib/rich-text";
import { stableLayoutEvent } from "../shell/header-motion.client";
import { useMotionEnvironment } from "./use-motion-environment.client";

function safeId(value: string) {
  const normalized =
    value
      .trim()
      .replace(/[^A-Za-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item";
  return /^[A-Za-z_]/.test(normalized) ? normalized : `item-${normalized}`;
}

export function faqControlIds(widgetId: string, itemId: string, index: number) {
  const stableWidget = safeId(widgetId);
  const stableItem = safeId(itemId);
  return {
    buttonId: `${stableWidget}-faq-button-${stableItem}-${index}`,
    regionId: `${stableWidget}-faq-region-${stableItem}-${index}`
  };
}

export function nextAccordionState(current: number | null, requested: number) {
  return current === requested ? null : requested;
}

function FaqAnswer({ answer }: Readonly<{ answer: string }>) {
  const sanitized = sanitizeHtml(answer);
  return /<[^>]+>/.test(sanitized) ? (
    <div className="faq-rich-text" dangerouslySetInnerHTML={{ __html: sanitized }} />
  ) : (
    <p>{sanitized}</p>
  );
}

export function FaqAccordion({
  intensity,
  initialExpandedIndex,
  items,
  layout = "list",
  sectionMotion,
  widgetId
}: Readonly<{
  intensity: number;
  initialExpandedIndex?: number;
  items: Array<{ answer: string; column?: 0 | 1; id: string; question: string }>;
  layout?: "list" | "twoColumns";
  sectionMotion: MotionSectionPreset;
  widgetId: string;
}>) {
  const firstQuestionIndex = items.findIndex(
    (item) => Boolean(item.question) && Boolean(item.answer)
  );
  const requestedInitialIndex =
    initialExpandedIndex !== undefined &&
    initialExpandedIndex >= 0 &&
    initialExpandedIndex < items.length &&
    items[initialExpandedIndex]?.question &&
    items[initialExpandedIndex]?.answer
      ? initialExpandedIndex
      : firstQuestionIndex;
  const [activeIndex, setActiveIndex] = useState<number | null>(
    requestedInitialIndex >= 0 ? requestedInitialIndex : null
  );
  const [enhanced, setEnhanced] = useState(false);
  const { policy } = useMotionEnvironment({ intensity, sectionMotion });
  useEffect(() => setEnhanced(true), []);

  const toggleItem = (index: number) => {
    document.dispatchEvent(
      new CustomEvent(stableLayoutEvent, {
        detail: { durationMs: Math.max(140, policy.faqIndicatorTransitionMs + 100) }
      })
    );
    setActiveIndex((current) => nextAccordionState(current, index));
  };

  const renderItem = (
    item: { answer: string; column?: 0 | 1; id: string; question: string },
    index: number
  ) => {
    const complete = Boolean(item.question) && Boolean(item.answer);
    if (!complete) {
      return (
        <article className="home-faq__item" key={item.id}>
          {item.question ? <h3>{item.question}</h3> : null}
          {item.answer ? <FaqAnswer answer={item.answer} /> : null}
        </article>
      );
    }
    const ids = faqControlIds(widgetId, item.id, index);
    const expanded = !enhanced || activeIndex === index;
    return (
      <article
        className="home-faq__item"
        data-faq-item-state={expanded ? "expanded" : "collapsed"}
        key={item.id}
      >
        <h3>
          <button
            aria-controls={ids.regionId}
            aria-expanded={expanded}
            className="home-faq__question"
            id={ids.buttonId}
            onClick={() => toggleItem(index)}
            type="button"
          >
            <span>{item.question}</span>
            <span aria-hidden="true" className="home-faq__indicator" />
          </button>
        </h3>
        <div
          aria-hidden={enhanced && !expanded ? "true" : undefined}
          aria-labelledby={ids.buttonId}
          className="home-faq__answer"
          data-faq-answer-state={expanded ? "expanded" : "collapsed"}
          id={ids.regionId}
          inert={enhanced && !expanded ? true : undefined}
          role="region"
        >
          <div className="home-faq__answer-inner">
            <FaqAnswer answer={item.answer} />
          </div>
        </div>
      </article>
    );
  };

  const indexedItems = items.map((item, index) => ({ index, item }));
  const content =
    layout === "twoColumns"
      ? [0, 1].map((column) => (
          <div className="home-faq__column" key={column}>
            {indexedItems
              .filter(({ item }) => (item.column ?? 0) === column)
              .map(({ index, item }) => renderItem(item, index))}
          </div>
        ))
      : indexedItems.map(({ index, item }) => renderItem(item, index));

  return (
    <div
      className={`home-faq__list home-faq-accordion${
        layout === "twoColumns" ? " home-faq__list--two-columns" : ""
      }`}
      data-faq-enhanced={enhanced ? "true" : "false"}
      style={
        {
          "--faq-answer-duration": `${policy.faqIndicatorTransitionMs}ms`,
          "--faq-indicator-duration": `${policy.faqIndicatorTransitionMs}ms`
        } as CSSProperties
      }
    >
      {content}
    </div>
  );
}

import type { CSSProperties } from "react";

import { asArray, asObject, stringFrom } from "../../lib/i18n";
import type { JsonObject, JsonValue, SupportedLanguage } from "../../lib/types";
import { LocalizedTextWithNumbers } from "../ui/localized-number";

function modelText(model: JsonObject, key: string) {
  return stringFrom(model[key]).trim();
}

function modelItems(model: JsonObject, key: string) {
  return asArray(model[key]);
}

function itemText(item: JsonValue, key: string) {
  return stringFrom(asObject(item)[key]).trim();
}

function itemNumber(item: JsonValue, key: string) {
  const value = asObject(item)[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function visualA11y(model: JsonObject) {
  const alt = modelText(model, "alt");
  return alt ? ({ "aria-label": alt, role: "img" } as const) : ({ "aria-hidden": true } as const);
}

export function AnalyticsProductVisual({
  language,
  model
}: Readonly<{ language: SupportedLanguage; model: JsonObject }>) {
  const metrics = modelItems(model, "metrics");
  return (
    <div className="home-product-visual analytics-visual" {...visualA11y(model)}>
      <div className="analytics-visual__header">
        <strong>{modelText(model, "title")}</strong>
        <span>{modelText(model, "range")}</span>
      </div>
      <div className="analytics-visual__metrics">
        {metrics.map((metric, index) => (
          <div key={`${itemText(metric, "label")}-${index}`}>
            <small>{itemText(metric, "label")}</small>
            <strong>
              <LocalizedTextWithNumbers language={language} text={itemText(metric, "value")} />
            </strong>
          </div>
        ))}
      </div>
      <div className="analytics-visual__lower">
        <div className="analytics-visual__donut">
          <strong>
            <LocalizedTextWithNumbers
              language={language}
              text={modelText(model, "completionValue")}
            />
          </strong>
          <small>{modelText(model, "completionLabel")}</small>
        </div>
        <div className="analytics-visual__bars">
          <small>{modelText(model, "chartLabel")}</small>
          <div aria-hidden="true">
            {[44, 61, 50, 69, 86, 74, 94].map((height, index) => (
              <i key={index} style={{ "--bar-height": `${height}%` } as CSSProperties} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LeadershipProductVisual({
  language,
  model
}: Readonly<{ language: SupportedLanguage; model: JsonObject }>) {
  const scoreCards = modelItems(model, "scoreCards");
  const progress = modelItems(model, "progress");
  return (
    <div className="home-product-visual leadership-visual" {...visualA11y(model)}>
      <div className="leadership-visual__scores">
        {scoreCards.map((card, index) => (
          <div key={`${itemText(card, "label")}-${index}`}>
            <small>{itemText(card, "label")}</small>
            <strong>
              <LocalizedTextWithNumbers language={language} text={itemText(card, "value")} />
            </strong>
          </div>
        ))}
      </div>
      <div className="leadership-visual__progress">
        <strong>{modelText(model, "progressTitle")}</strong>
        {progress.map((row, index) => (
          <div
            className="leadership-visual__progress-row"
            key={`${itemText(row, "label")}-${index}`}
          >
            <span>{itemText(row, "label")}</span>
            <i aria-hidden="true">
              <b
                style={{ inlineSize: `${Math.max(0, Math.min(100, itemNumber(row, "amount")))}%` }}
              />
            </i>
            <span>
              <LocalizedTextWithNumbers language={language} text={itemText(row, "value")} />
            </span>
          </div>
        ))}
      </div>
      <div className="leadership-visual__trend">
        <span>
          <strong>{modelText(model, "trendTitle")}</strong>
          {modelText(model, "trendLabel")}
        </span>
        <svg aria-hidden="true" viewBox="0 0 420 100" preserveAspectRatio="none">
          <polyline points="0,92 62,72 116,82 176,48 228,61 286,28 340,42 386,8 420,18" />
        </svg>
      </div>
    </div>
  );
}

export function FeatureBoardVisual({
  items,
  title
}: Readonly<{ items?: JsonValue[]; title: string }>) {
  const rows = items?.length ? items : ["", "", "", ""];
  return (
    <div aria-hidden="true" className="feature-board-visual">
      <div className="feature-board-visual__title">{title}</div>
      <div className="feature-board-visual__rows">
        {rows.map((row, index) => (
          <div key={index}>
            <span>{typeof row === "string" ? row : itemText(row, "label")}</span>
            <i data-tone={(index % 4) + 1} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SolutionProductVisual({
  language,
  model
}: Readonly<{ language: SupportedLanguage; model: JsonObject }>) {
  const items = modelItems(model, "items");
  return (
    <div className="solution-product-visual" aria-hidden="true">
      <div className="solution-product-visual__side-card">
        <strong>{modelText(model, "workspaceTitle")}</strong>
        <span />
        <span />
        <span />
      </div>
      <FeatureBoardVisual items={items} title={modelText(model, "title")} />
      <div className="solution-product-visual__insight">
        <strong>{modelText(model, "insightTitle")}</strong>
        <small>{modelText(model, "riskLabel")}</small>
        <b>
          <LocalizedTextWithNumbers language={language} text={modelText(model, "riskValue")} />
        </b>
        <small>{modelText(model, "delayLabel")}</small>
        <b>
          <LocalizedTextWithNumbers language={language} text={modelText(model, "delayValue")} />
        </b>
      </div>
    </div>
  );
}

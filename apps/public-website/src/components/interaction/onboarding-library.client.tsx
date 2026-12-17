"use client";

import { Clock3, Play } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type { SelectedPublicMedia } from "../../lib/public-media";
import type { SupportedLanguage } from "../../lib/types";
import { OnboardingPoster, TutorialSearch } from "./onboarding-library-parts";
import { CmsMedia } from "../ui/cms-media";
import { LocalizedNumber } from "../ui/localized-number";
import { TrackedLink } from "../tracked-link";
import type { BlockButtonStyle } from "@taskedin/shared-types-validation/button-styles";
import { withButtonStyle } from "../ui/button-style";

export interface OnboardingCategoryViewModel {
  id: string;
  key: string;
  label: string;
}

export interface OnboardingTutorialViewModel {
  buttonStyle?: BlockButtonStyle;
  actionLabel: string;
  category: OnboardingCategoryViewModel | null;
  description: string;
  durationSeconds: number | null;
  href: string | null;
  id: string;
  thumbnail: SelectedPublicMedia | null;
  title: string;
}

interface OnboardingLibraryLabels {
  all: string;
  count: string;
  emptyCollection: string;
  featured: string;
  noResults: string;
  search: string;
  tutorialsTitle: string;
  unavailable: string;
}

function normalizedSearchValue(value: string, language: SupportedLanguage) {
  return value.trim().toLocaleLowerCase(language === "ar" ? "ar-EG" : "en-US");
}

export function filterOnboardingTutorials(
  tutorials: readonly OnboardingTutorialViewModel[],
  categoryKey: string,
  search: string,
  language: SupportedLanguage
) {
  const term = normalizedSearchValue(search, language);
  return tutorials.filter((tutorial) => {
    if (categoryKey && tutorial.category?.key !== categoryKey) return false;
    if (!term) return true;
    return normalizedSearchValue(
      [tutorial.title, tutorial.description, tutorial.category?.label ?? ""].join(" "),
      language
    ).includes(term);
  });
}

function durationLabel(seconds: number | null, language: SupportedLanguage) {
  if (!seconds) return null;
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return (
    <>
      <LocalizedNumber language={language} value={minutes} /> {language === "ar" ? "د" : "min"}
    </>
  );
}

function TutorialMedia({
  featured,
  tutorial
}: Readonly<{
  featured?: boolean;
  tutorial: OnboardingTutorialViewModel;
}>) {
  const sizes = featured
    ? "(max-width: 839px) 100vw, 50vw"
    : "(max-width: 599px) 100vw, (max-width: 1199px) 50vw, (max-width: 1599px) 25vw, 350px";
  return (
    <div className="onboarding-tutorial__media">
      {tutorial.thumbnail ? (
        <CmsMedia media={tutorial.thumbnail} sizes={sizes} />
      ) : (
        <OnboardingPoster category={tutorial.category?.key} featured={featured} />
      )}
      {tutorial.href && tutorial.actionLabel ? (
        <TrackedLink
          className="onboarding-tutorial__play"
          eventName="onboarding_tutorial_play"
          eventParams={{ featured: Boolean(featured), tutorialId: tutorial.id }}
          href={tutorial.href}
          navigation="external"
          rel="noopener noreferrer"
          target="_blank"
        >
          <span className="sr-only">
            {tutorial.actionLabel}: {tutorial.title}
          </span>
          <Play aria-hidden fill="currentColor" size={featured ? 30 : 22} />
        </TrackedLink>
      ) : null}
    </div>
  );
}

function TutorialMeta({
  language,
  tutorial
}: Readonly<{ language: SupportedLanguage; tutorial: OnboardingTutorialViewModel }>) {
  const duration = durationLabel(tutorial.durationSeconds, language);
  if (!tutorial.category && !duration) return null;
  return (
    <div className="onboarding-tutorial__meta">
      {tutorial.category ? <span>{tutorial.category.label}</span> : null}
      {duration ? (
        <span>
          <Clock3 aria-hidden size={14} /> {duration}
        </span>
      ) : null}
    </div>
  );
}

function TutorialAction({
  featured,
  labels,
  tutorial
}: Readonly<{
  featured?: boolean;
  labels: OnboardingLibraryLabels;
  tutorial: OnboardingTutorialViewModel;
}>) {
  if (tutorial.href && tutorial.actionLabel) {
    return (
      <TrackedLink
        className={withButtonStyle("onboarding-tutorial__action", tutorial.buttonStyle)}
        eventName="onboarding_tutorial_play"
        eventParams={{ featured: Boolean(featured), tutorialId: tutorial.id }}
        href={tutorial.href}
        navigation="external"
        rel="noopener noreferrer"
        target="_blank"
      >
        <Play aria-hidden fill="currentColor" size={16} /> {tutorial.actionLabel}
      </TrackedLink>
    );
  }
  return tutorial.href ? null : (
    <span className="onboarding-tutorial__status">{labels.unavailable}</span>
  );
}

function FeaturedTutorial({
  labels,
  language,
  tutorial
}: Readonly<{
  labels: OnboardingLibraryLabels;
  language: SupportedLanguage;
  tutorial: OnboardingTutorialViewModel;
}>) {
  return (
    <div className="onboarding-featured">
      <article className="onboarding-featured__card">
        <TutorialMedia featured tutorial={tutorial} />
        <div className="onboarding-featured__copy">
          <p className="onboarding-featured__label">{labels.featured}</p>
          <TutorialMeta language={language} tutorial={tutorial} />
          <h2>{tutorial.title}</h2>
          {tutorial.description ? <p>{tutorial.description}</p> : null}
          <TutorialAction featured labels={labels} tutorial={tutorial} />
        </div>
      </article>
    </div>
  );
}

function TutorialCard({
  labels,
  language,
  tutorial
}: Readonly<{
  labels: OnboardingLibraryLabels;
  language: SupportedLanguage;
  tutorial: OnboardingTutorialViewModel;
}>) {
  return (
    <article className="onboarding-tutorial-card">
      <TutorialMedia tutorial={tutorial} />
      <div className="onboarding-tutorial-card__copy">
        <TutorialMeta language={language} tutorial={tutorial} />
        <h3>{tutorial.title}</h3>
        {tutorial.description ? <p>{tutorial.description}</p> : null}
        <TutorialAction labels={labels} tutorial={tutorial} />
      </div>
    </article>
  );
}

export function OnboardingLibrary({
  categories,
  featured,
  labels,
  language,
  searchEnabled,
  tutorials,
  headingId
}: Readonly<{
  categories: OnboardingCategoryViewModel[];
  featured: OnboardingTutorialViewModel | null;
  labels: OnboardingLibraryLabels;
  language: SupportedLanguage;
  searchEnabled: boolean;
  tutorials: OnboardingTutorialViewModel[];
  headingId: string;
}>) {
  const [categoryKey, setCategoryKey] = useState("");
  const [search, setSearch] = useState("");
  const [enhanced, setEnhanced] = useState(false);
  useEffect(() => setEnhanced(true), []);
  const filtered = useMemo(
    () => filterOnboardingTutorials(tutorials, categoryKey, search, language),
    [categoryKey, language, search, tutorials]
  );
  const countLabel = language === "en" && filtered.length === 1 ? "tutorial" : labels.count;

  return (
    <div className="onboarding-library" data-onboarding-enhanced={enhanced ? "true" : "false"}>
      {featured ? (
        <FeaturedTutorial labels={labels} language={language} tutorial={featured} />
      ) : null}

      <div className="onboarding-library__heading">
        <h2 id={headingId}>{labels.tutorialsTitle}</h2>
        <p aria-live="polite">
          <LocalizedNumber language={language} value={filtered.length} /> {countLabel}
        </p>
        {tutorials.length > 0 && searchEnabled ? (
          <TutorialSearch
            label={labels.search}
            language={language}
            value={search}
            onChange={setSearch}
          />
        ) : null}
      </div>

      {tutorials.length ? (
        <>
          <div className="onboarding-library__toolbar">
            <div
              aria-label={language === "ar" ? "تصنيفات الدروس" : "Tutorial categories"}
              className="onboarding-library__categories"
              role="group"
            >
              <button aria-pressed={!categoryKey} onClick={() => setCategoryKey("")} type="button">
                {labels.all}
              </button>
              {categories.map((category) => (
                <button
                  aria-pressed={categoryKey === category.key}
                  key={category.id}
                  onClick={() => setCategoryKey(category.key)}
                  type="button"
                >
                  {category.label}
                </button>
              ))}
            </div>
          </div>

          {filtered.length ? (
            <div className="onboarding-tutorial-grid">
              {filtered.map((tutorial) => (
                <TutorialCard
                  key={tutorial.id}
                  labels={labels}
                  language={language}
                  tutorial={tutorial}
                />
              ))}
            </div>
          ) : (
            <div className="onboarding-library__empty" role="status">
              {labels.noResults}
            </div>
          )}
        </>
      ) : (
        <div className="onboarding-library__empty" role="status">
          {labels.emptyCollection}
        </div>
      )}
    </div>
  );
}

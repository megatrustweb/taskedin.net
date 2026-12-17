import {
  ChartNoAxesCombined,
  Clapperboard,
  FolderKanban,
  Layers,
  ListChecks,
  MessagesSquare,
  Search,
  ShieldCheck,
  UsersRound,
  X
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { SupportedLanguage } from "../../lib/types";
import { ChecklistMark } from "../ui/checklist-mark";

function posterSymbol(category?: string) {
  switch (category) {
    case "tasks":
      return ListChecks;
    case "meetings":
      return MessagesSquare;
    case "administration":
      return ShieldCheck;
    case "reports-dashboards":
      return ChartNoAxesCombined;
    case "projects-workspaces":
      return FolderKanban;
    case "team-performance":
      return UsersRound;
    default:
      return Layers;
  }
}

// The decorative poster is replaced entirely by managed thumbnail media.
// Only the parent tutorial renders a play control for an actionable destination.
export function OnboardingPoster({
  category,
  featured
}: Readonly<{ category?: string; featured?: boolean }>) {
  const Icon = featured ? Clapperboard : posterSymbol(category);
  return (
    <span aria-hidden="true" className="onboarding-media-placeholder" data-topic={category}>
      <span className="onboarding-poster__orbit" />
      <span className="onboarding-poster__tile">
        <Icon strokeWidth={1.6} />
      </span>
      {featured ? (
        <>
          <ChecklistMark className="onboarding-poster__check" />
          <span className="onboarding-poster__chart">
            <ChartNoAxesCombined />
          </span>
        </>
      ) : null}
    </span>
  );
}

interface SearchProps {
  language: SupportedLanguage;
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export function TutorialSearch({ language, label, value, onChange }: Readonly<SearchProps>) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (!open && restoreFocus.current) {
      trigger.current?.focus({ preventScroll: true });
      restoreFocus.current = false;
    }
  }, [open]);
  function close() {
    onChange("");
    setOpen(false);
    restoreFocus.current = true;
  }
  return (
    <div
      className="onboarding-library__search"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
    >
      <button
        hidden={open}
        className="onboarding-search__trigger"
        ref={trigger}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        aria-label={label}
      >
        <Search aria-hidden size={18} />
        <span>{label}</span>
      </button>
      {open && (
        <div className="onboarding-search__entry">
          <Search aria-hidden size={18} />
          <label className="sr-only" htmlFor={id}>
            {label}
          </label>
          <input
            autoFocus
            id={id}
            type="search"
            placeholder={label}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
          <button
            type="button"
            aria-label={language === "ar" ? "إغلاق البحث" : "Close search"}
            onClick={close}
          >
            <X aria-hidden size={18} />
          </button>
        </div>
      )}
    </div>
  );
}

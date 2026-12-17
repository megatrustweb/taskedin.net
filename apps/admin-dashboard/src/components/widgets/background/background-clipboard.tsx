import { createContext, useContext, useState, type ReactNode } from "react";
import { ClipboardPaste, Copy, RotateCcw } from "lucide-react";
import {
  readSectionBackground,
  type SectionBackground
} from "@taskedin/shared-types-validation/section-background";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { IconAction } from "./background-inputs";
import styles from "./background.module.css";

const ClipboardContext = createContext<{
  data: SectionBackground;
  copy: (slice: SectionBackground) => void;
} | null>(null);

// This is intentionally scoped to a single open editor and never uses the OS clipboard.
export function BackgroundClipboard({ children }: Readonly<{ children: ReactNode }>) {
  const [data, setData] = useState<SectionBackground>({});
  function copy(slice: SectionBackground) {
    const safe = readSectionBackground(slice);
    if (safe) setData((previous) => ({ ...previous, ...safe }));
  }
  return <ClipboardContext.Provider value={{ data, copy }}>{children}</ClipboardContext.Provider>;
}

export function BackgroundHeading<Key extends "fill" | "decorations">({
  field,
  current,
  customized,
  onChange
}: Readonly<{
  field: Key;
  current: SectionBackground[Key];
  customized: boolean;
  onChange: (value: SectionBackground[Key]) => void;
}>) {
  const { t } = useOptionalAdminI18n();
  const clipboard = useContext(ClipboardContext);
  const [status, setStatus] = useState<"copy" | "paste" | null>(null);
  const fill = field === "fill";
  const saved = clipboard?.data[field];
  return (
    <div>
      <div className={styles.heading}>
        <strong>{t(fill ? "background.fill" : "background.decorations")}</strong>
        {clipboard ? (
          <>
            <IconAction
              action={"copy-" + field}
              label={t(fill ? "background.copyFill" : "background.copyLayers")}
              disabled={current === undefined}
              onClick={() => {
                clipboard.copy({ [field]: current });
                setStatus("copy");
              }}
            >
              <Copy aria-hidden size={15} />
            </IconAction>
            <IconAction
              action={"paste-" + field}
              label={t(fill ? "background.pasteFill" : "background.pasteLayers")}
              disabled={saved === undefined}
              onClick={() => {
                if (saved !== undefined) {
                  onChange(saved);
                  setStatus("paste");
                }
              }}
            >
              <ClipboardPaste aria-hidden size={16} />
            </IconAction>
          </>
        ) : null}
        <IconAction
          action={"reset-" + field}
          label={t(fill ? "background.resetFill" : "background.resetLayers")}
          disabled={!customized}
          onClick={() => {
            onChange(undefined);
            setStatus(null);
          }}
        >
          <RotateCcw aria-hidden size={15} />
        </IconAction>
      </div>
      <div className={styles.status} role="status">
        {status === "copy"
          ? t(fill ? "background.copiedFill" : "background.copiedLayers")
          : status === "paste"
            ? t(fill ? "background.appliedFill" : "background.appliedLayers")
            : null}
      </div>
    </div>
  );
}

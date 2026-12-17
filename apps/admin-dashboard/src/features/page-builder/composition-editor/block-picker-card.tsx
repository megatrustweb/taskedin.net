import { Check, Eye, Plus } from "lucide-react";
import { memo } from "react";

import { GlobalTooltip } from "../../../components/global-tooltip";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { BlockDescription, BlockLabels } from "../blocks/block-metadata";
import { localizedBlockName, secondaryIdentityName } from "../page-builder-localization";
import { protectedBlockPreviewHref } from "../preview-links";
import { BlockPickerPreviewThumbnail } from "./block-preview-thumbnail";
import type { BlockOption, LoadBlockDefinition } from "./types";
import styles from "./block-picker-card.module.css";

export const BlockPickerCard = memo(function BlockPickerCard({
  block,
  disabled,
  loadPreview,
  onToggle,
  order,
  previewBaseUrl
}: Readonly<{
  block: BlockOption;
  disabled: boolean;
  loadPreview: LoadBlockDefinition;
  onToggle: (id: string) => void;
  order?: number;
  previewBaseUrl: string;
}>) {
  const { locale, number, t } = useOptionalAdminI18n();
  const name = localizedBlockName(block, locale);
  const preview = t("pageBuilder.actions.previewNamed", { name });
  const selected = order !== undefined;

  return (
    <article className={`block-picker-card ${styles.card}${selected ? " is-selected" : ""}`}>
      <BlockPickerPreviewThumbnail
        block={block}
        loadBlockDefinition={loadPreview}
        previewBaseUrl={previewBaseUrl}
      />
      <div className={styles.copy}>
        <div className={styles.identity}>
          <div>
            <strong>{name}</strong>
            <bdi dir={locale === "ar" ? "ltr" : "rtl"} lang={locale === "ar" ? "en" : "ar"}>
              {secondaryIdentityName(block, locale)}
            </bdi>
          </div>
          <button
            aria-label={t(
              selected ? "pageBuilder.actions.deselectNamed" : "pageBuilder.actions.selectNamed",
              { name }
            )}
            aria-pressed={selected}
            className="block-picker-card__select"
            disabled={disabled}
            onClick={() => onToggle(block.id)}
            type="button"
          >
            {selected ? (
              <>
                <Check aria-hidden size={15} /> {number(order)}
              </>
            ) : (
              <Plus aria-hidden size={17} />
            )}
          </button>
        </div>
        <BlockDescription block={block} />
        <div className={styles.meta}>
          <BlockLabels block={block} />
          <GlobalTooltip content={preview}>
            <a
              aria-label={preview}
              href={protectedBlockPreviewHref(block.id)}
              rel="noopener noreferrer"
              target="_blank"
            >
              <Eye aria-hidden size={17} />
            </a>
          </GlobalTooltip>
        </div>
      </div>
    </article>
  );
});

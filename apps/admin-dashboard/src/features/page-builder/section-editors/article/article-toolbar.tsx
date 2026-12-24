import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  LinkIcon,
  List,
  ListOrdered,
  Maximize2,
  Pilcrow,
  Quote,
  RemoveFormatting,
  Table2,
  Underline
} from "lucide-react";
import type { ComponentProps } from "react";
import type { RichTextEditor } from "../../../../components/rich-text-editor";
import { Button } from "../../../../components/ui";
import { useAdminI18n } from "../../../../i18n/admin-i18n-provider";
import type { ArticleFormat } from "./article-formatting";
import styles from "./article-prose.module.css";
const tools = [
  ["paragraph", Pilcrow],
  ["heading", Heading2],
  ["subheading", Heading3],
  ["bold", Bold],
  ["italic", Italic],
  ["underline", Underline],
  ["bulletedList", List],
  ["numberedList", ListOrdered],
  ["note", Quote],
  ["link", LinkIcon],
  ["accessibleTable", Table2],
  ["removeFormat", RemoveFormatting]
] as const;

type Props = Pick<ComponentProps<typeof RichTextEditor>, "label" | "insertImage" | "toolbarEnd"> & {
  active: ArticleFormat[];
  disabled: boolean;
  linkOpen: boolean;
  format: (key: ArticleFormat) => void;
  chooseImage: () => void;
  onExpand?: () => void;
};
export function ArticleToolbar({
  label,
  insertImage,
  toolbarEnd,
  active,
  disabled,
  linkOpen,
  format,
  chooseImage,
  onExpand
}: Readonly<Props>) {
  const { t } = useAdminI18n();
  return (
    <div
      role="toolbar"
      aria-label={t("common.editor.formatting", { label })}
      className={"rich-text-toolbar " + styles.toolbar}
    >
      <div className="rich-text-toolbar__tools" onMouseDown={(event) => event.preventDefault()}>
        {insertImage && (
          <Button
            type="button"
            variant="secondary"
            disabled={disabled || insertImage.disabled}
            onClick={chooseImage}
            title={insertImage.label}
          >
            <ImagePlus aria-hidden size={16} />
            {insertImage.label}
          </Button>
        )}
        {tools.map(([key, Icon]) => {
          const name =
            key === "paragraph" || key === "removeFormat"
              ? t(`widgets.article.${key}`)
              : t(`common.editor.${key}`);
          return (
            <Button
              key={key}
              disabled={disabled}
              type="button"
              variant="secondary"
              title={name}
              aria-label={name}
              aria-pressed={
                key === "accessibleTable" || key === "removeFormat"
                  ? undefined
                  : active.includes(key)
              }
              aria-expanded={key === "link" ? linkOpen : undefined}
              onClick={() => format(key)}
            >
              <Icon aria-hidden size={17} />
            </Button>
          );
        })}
        {onExpand && (
          <Button
            type="button"
            variant="secondary"
            aria-haspopup="dialog"
            title={t("widgets.article.expand")}
            aria-label={t("widgets.article.expand")}
            onClick={onExpand}
          >
            <Maximize2 aria-hidden size={17} />
          </Button>
        )}
      </div>
      <div className="rich-text-toolbar__end">{toolbarEnd}</div>
    </div>
  );
}

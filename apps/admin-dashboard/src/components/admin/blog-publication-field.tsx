"use client";

import { useEffect, useState } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { localScheduleInput } from "../../lib/local-date";
import { Button, Field, TextInput } from "../ui";
import { publicationError, type BlogPostForm } from "./blog-post-form";
import styles from "./blog-publication-field.module.css";

const id = "blog-published-at";

export function BlogPublicationField({
  form,
  formId,
  onChange
}: Readonly<{
  form: BlogPostForm;
  formId?: string;
  onChange: (value: string) => void;
}>) {
  const { t } = useAdminI18n();
  const [now, setNow] = useState(() => Date.now());
  const original = localScheduleInput(form.originalPublishedAt);
  const issue = publicationError(form, now);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  useEffect(() => {
    const timer = setTimeout(() => setNow(Date.now()), 60_000 - (now % 60_000));
    return () => clearTimeout(timer);
  }, [now]);

  return (
    <Field
      className={styles.publication}
      label={t("content.blog.fields.publishedAt")}
      htmlFor={id}
      error={issue ? t(issue) : undefined}
      errorId={`${id}-error`}
    >
      <div className={styles.controls}>
        <TextInput
          type="datetime-local"
          id={id}
          name="publishedAt"
          form={formId}
          step={60}
          max={localScheduleInput(new Date(now).toISOString())}
          required={Boolean(original)}
          dir="ltr"
          aria-invalid={Boolean(issue)}
          aria-describedby={issue ? `${id}-hint ${id}-error` : `${id}-hint`}
          value={form.publishedAt}
          onFocus={() => setNow(Date.now())}
          onChange={(event) => {
            setNow(Date.now());
            onChange(event.currentTarget.value);
          }}
        />
        {form.publishedAt !== original && (
          <Button type="button" variant="secondary" onClick={() => onChange(original)}>
            {t(original ? "content.blog.publication.restore" : "content.blog.publication.clear")}
          </Button>
        )}
      </div>
      <small id={`${id}-hint`}>
        {t(original ? "content.blog.publication.past" : "content.blog.publication.auto")}{" "}
        {t("content.editorial.timeZone", { timeZone })}
      </small>
    </Field>
  );
}

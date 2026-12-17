"use client";

import { PageHeading } from "../ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { enMessages, type AdminMessageKey } from "../../i18n/messages/catalog";

function translateIfMessage(value: string, t: (key: AdminMessageKey) => string) {
  return value in enMessages ? t(value as AdminMessageKey) : value;
}

export function SystemInfoPage({
  title,
  description,
  items
}: Readonly<{
  title: string;
  description: string;
  items: string[];
}>) {
  const { t } = useAdminI18n();
  return (
    <>
      <PageHeading
        description={translateIfMessage(description, t)}
        title={translateIfMessage(title, t)}
      />
      <section className="panel">
        <ul className="tree-list">
          {items.map((item) => (
            <li className="tree-node" key={item}>
              {translateIfMessage(item, t)}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

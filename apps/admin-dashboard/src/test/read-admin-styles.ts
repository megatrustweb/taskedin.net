import { readFileSync } from "node:fs";
import { parse } from "postcss";

const entry = new URL("../app/globals.css", import.meta.url);

// Read the same local imports in the same order as the root layout. A new form
// of import must be handled here before tests can claim to cover its styles.
export function readAdminStyles(): string {
  const sheet = parse(readFileSync(entry, "utf8"));
  const sections: string[] = [];

  for (const node of sheet.nodes) {
    if (node.type === "comment") continue;
    if (node.type !== "atrule" || node.name !== "import") {
      throw new Error("Expected globals.css to contain only stylesheet imports and comments.");
    }

    const path = /^["'](\.\/styles\/[a-z0-9-]+\/[a-z0-9-]+\.css)["']$/.exec(node.params)?.[1];
    if (!path) throw new Error(`Unsupported stylesheet import ${node.params}`);
    sections.push(readFileSync(new URL(path, entry), "utf8"));
  }

  return sections.join("\n");
}

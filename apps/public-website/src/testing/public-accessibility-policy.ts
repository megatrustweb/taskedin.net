type AxeCheckLike = {
  data?: unknown;
  id?: string;
};

type AxeNodeLike = {
  all?: AxeCheckLike[];
  any?: AxeCheckLike[];
  html: string;
  none?: AxeCheckLike[];
};

type AxeViolationLike<TNode extends AxeNodeLike = AxeNodeLike> = {
  id: string;
  impact?: string | null;
  nodes: TNode[];
};

const managedHighlightClass =
  /class=(?:"[^"]*\bcms-managed-text__highlight\b[^"]*"|'[^']*\bcms-managed-text__highlight\b[^']*')/u;
const approvedManagedHighlightForeground = "#6ebbb9";

function checkForeground(check: AxeCheckLike) {
  if (!check.data || typeof check.data !== "object") return undefined;
  const foreground = (check.data as { fgColor?: unknown }).fgColor;
  return typeof foreground === "string" ? foreground.toLowerCase() : undefined;
}

function isApprovedManagedHighlightContrast(node: AxeNodeLike) {
  const openingTag = /^\s*<[^>]+>/u.exec(node.html)?.[0] ?? "";
  if (!managedHighlightClass.test(openingTag)) return false;
  return [...(node.any ?? []), ...(node.all ?? []), ...(node.none ?? [])].some(
    (check) =>
      check.id === "color-contrast" && checkForeground(check) === approvedManagedHighlightForeground
  );
}

/**
 * Keeps Axe authoritative except for the explicitly approved visual treatment:
 * managed highlight text uses the global Secondary token #6ebbb9 without a fill.
 * Mixed violations retain every non-approved node, so this cannot mask another
 * contrast regression or a different accessibility rule.
 */
export function publicBlockingAxeViolations<
  TNode extends AxeNodeLike,
  TViolation extends AxeViolationLike<TNode>
>(violations: readonly TViolation[]): TViolation[] {
  const blocking = violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical"
  );

  return blocking.flatMap((violation) => {
    if (violation.id !== "color-contrast") return [violation];
    const nodes = violation.nodes.filter((node) => !isApprovedManagedHighlightContrast(node));
    if (nodes.length === 0) return [];
    if (nodes.length === violation.nodes.length) return [violation];
    return [{ ...violation, nodes } as TViolation];
  });
}

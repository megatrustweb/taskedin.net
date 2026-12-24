import postcss from "postcss";

// React retains stylesheet links across navigations. Only let a family paint
// elements in its own block, even when the same shared component class appears
// in several families or arrival order is reversed in a mixed composition.
const owners = {
  about: ".about-section",
  blogs: ".blogs-index-section",
  "blog-detail": ":is(.article-hero,.article-reading)",
  contact: ".contact-section",
  faqs: ".faqs-section",
  "feature-detail": ":is(.feature-detail-section,.feature-detail-guide)",
  "feature-guide": ".feature-guide",
  features: ".features-index-section",
  home: ".home-section",
  onboarding: ".onboarding-section",
  policy: ".policy-section",
  pricing: ".pricing-page-section"
};

function isolateSelectors(root, family) {
  const owner = owners[family];
  if (!Object.hasOwn(owners, family)) throw new Error("Missing public CSS owner for " + family);
  const guard = `:where(${owner},${owner} *)`;
  root.walkRules((rule) => {
    if (rule.parent.type === "atrule" && rule.parent.name.endsWith("keyframes")) return;
    // An ancestor grouping nested rules can be outside the section.
    // Its descendants are visited independently by walkRules.
    if (rule.nodes.every((node) => node.type === "rule" || node.type === "comment")) return;
    rule.selectors = rule.selectors.map((selector) => {
      // Inherited artwork variables belong to the shell, not a descendant.
      if (
        /(?:^|\s|\()\.site-shell\)?$/.test(selector) &&
        rule.nodes.every((node) => node.type === "comment" || node.prop?.startsWith("--"))
      )
        return selector + `:where(:has(${owner}))`;
      if (selector === ".site-main:where(:has(.home-section))") return selector;
      // Qualify the target rather than the first selector so that ancestor
      // conditions (language, theme, motion) keep their original semantics.
      const at = selector.indexOf("::");
      return at < 0 ? selector + guard : selector.slice(0, at) + guard + selector.slice(at);
    });
  });
}

// These files are served directly from public/, outside Next's CSS pipeline.
// Only remove formatting around nodes. Keep tokens, comments and cascade order.
export function compactFamilyStyles(css, family) {
  const root = postcss.parse(css);
  if (family) isolateSelectors(root, family);
  root.walk(({ type, raws, prop }) => {
    if (/^\s+$/u.test(raws.before)) raws.before = "";
    if (type === "rule" || type === "atrule") {
      if (/^\s+$/u.test(raws.after)) raws.after = "";
      if (/^\s+$/u.test(raws.between)) raws.between = "";
    } else if (type === "decl" && !prop.startsWith("--") && /^\s*:\s+$/u.test(raws.between)) {
      raws.between = ":";
    }
  });
  return root.toString();
}

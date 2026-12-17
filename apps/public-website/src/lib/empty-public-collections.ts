import type { PublicCollections } from "./types";

export function emptyPublicCollections(): PublicCollections {
  return {
    blogPosts: [],
    faqs: [],
    featureCategories: [],
    features: [],
    media: [],
    onboarding: { categories: [], items: [], media: [] },
    pricing: { comparisonRows: [], media: [], modules: [], plans: [] },
    requestTypes: []
  };
}

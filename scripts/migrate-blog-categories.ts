import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

import contentfulManagement from "contentful-management";
import type { Environment } from "contentful-management";

const { createClient } = contentfulManagement;

const SPACE_ID = process.env.CONTENTFUL_SPACE_ID!;
const ENVIRONMENT_ID = process.env.CONTENTFUL_ENVIRONMENT_ID || "master";
const MANAGEMENT_TOKEN = process.env.CONTENTFUL_MANAGEMENT_TOKEN!;
const CONTENT_TYPE_ID =
  process.env.CONTENTFUL_CONTENT_TYPE_ID || "coachingBlogPost";

const CATEGORY_SLUGS = {
  "coaching-basics": [
    "coaching-what-to-talk-about",
    "what-is-coaching",
    "daily-coaching-switch",
    "coaching-counseling-difference",
    "coaching-price-guide",
    "coaching-free-trial-guide",
    "coaching-free-trial-suspicious",
  ],
  "coach-selection": [
    "coaching-industry-chaos-map-2026",
    "career-coaching-for-women-comparison",
    "coaching-matching-services",
    "career-consultation-where-to-go",
    "career-coaching-career-consultation-40s-50s",
    "verbalize-work-uncertainty",
    "executive-coaching-for-business-owners",
    "career-coaching-30s-comparison",
    "life-coaching-recommendation-comparison",
    "coaching-subscription-monthly",
    "career-coaching-20s-comparison",
    "affordable-coaching-single-session",
    "career-coaching-comparison",
    "coaching-free-trial-comparison",
    "coach-selection-guide",
  ],
  career: [
    "before-career-agent-consultation",
    "self-analysis-support-services",
    "values-career-decision-guide",
    "40s-career-workstyle-guide",
    "30s-career-decision-points",
    "what-i-want-to-do-values",
    "career-change-consultation",
    "organize-work-anxiety",
    "career-coaching-free-trial",
    "why-cant-i-find-my-strengths",
  ],
  psychology: [
    "tautology",
    "4type-communication",
    "rules-to-listen-better",
    "listening-skills",
    "negative-words-thinking-power",
    "communication-listening-tips",
    "pta-listening-tips-no-advice",
  ],
  "coach-learning": [
    "coaching-basics-history-mindset",
    "coaching-ethics-mindset-trust",
    "coaching-basic-skills-icf-core-competencies",
    "coaching-grow-model-frameworks-theory",
    "coaching-specialties-niche-selection",
    "coaching-training-certification-practice-career",
    "coaching-books-organizations-events-official-resources",
    "coaching-review-continuous-growth",
    "coach-client-acquisition-challenges",
  ],
  "coaching-story": [
    "100-coaching-small-steps",
    "why-coaching-democratization",
    "canada-working-holiday-turning-point",
    "coaching-skepticism-real-value",
    "it-coaching-life-philosophy",
    "coaching-startup-keikougyugo",
    "ai-coaching-matching-brighty",
    "why-engineer-starts-coaching-business",
    "brighty-coaching-democratization-mission",
    "brighty-logo-design-story",
  ],
  "analysis-report": [],
  interview: [],
} as const;

async function getDefaultLocale(environment: Environment): Promise<string> {
  const locales = await environment.getLocales();
  return locales.items.find((locale) => locale.default)?.code || "en-US";
}

async function updateCategoryValidation(environment: Environment) {
  const contentType = await environment.getContentType(CONTENT_TYPE_ID);
  const categoryField = contentType.fields.find(
    (field) => field.id === "category"
  );
  if (!categoryField) throw new Error("categoryフィールドが見つかりません");

  categoryField.validations = [{ in: Object.keys(CATEGORY_SLUGS) }];
  const updated = await contentType.update();
  await updated.publish();
}

async function main() {
  const client = createClient({ accessToken: MANAGEMENT_TOKEN });
  const space = await client.getSpace(SPACE_ID);
  const environment = await space.getEnvironment(ENVIRONMENT_ID);
  const locale = await getDefaultLocale(environment);

  const categoryBySlug = new Map<string, string>();
  for (const [category, slugs] of Object.entries(CATEGORY_SLUGS)) {
    for (const slug of slugs) categoryBySlug.set(slug, category);
  }

  const articles = await environment.getEntries({
    content_type: CONTENT_TYPE_ID,
    limit: 1000,
  });
  const articleSlugs = new Set(
    articles.items.map((article) => article.fields.slug?.[locale] as string)
  );
  const missingMappings = [...articleSlugs].filter(
    (slug) => !categoryBySlug.has(slug)
  );
  const unknownSlugs = [...categoryBySlug.keys()].filter(
    (slug) => !articleSlugs.has(slug)
  );
  if (missingMappings.length || unknownSlugs.length) {
    throw new Error(
      `割り当て不整合: 未分類=${missingMappings.join(",")} / 存在しないslug=${unknownSlugs.join(",")}`
    );
  }

  await updateCategoryValidation(environment);

  const counts = new Map<string, number>();
  for (const article of articles.items) {
    const slug = article.fields.slug?.[locale] as string;
    const category = categoryBySlug.get(slug)!;
    const wasPublished = Boolean(article.sys.publishedAt);

    if (article.fields.category?.[locale] !== category) {
      article.fields.category = { [locale]: category };
      const updated = await article.update();
      if (wasPublished) await updated.publish();
    }
    counts.set(category, (counts.get(category) || 0) + 1);
  }

  for (const category of Object.keys(CATEGORY_SLUGS)) {
    console.log(`${category}: ${counts.get(category) || 0}件`);
  }
}

main().catch((error) => {
  console.error("カテゴリー移行に失敗しました:", error);
  process.exit(1);
});

import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

import contentfulManagement from "contentful-management";
import type { Entry, Environment } from "contentful-management";

const { createClient } = contentfulManagement;

const SPACE_ID = process.env.CONTENTFUL_SPACE_ID!;
const ENVIRONMENT_ID = process.env.CONTENTFUL_ENVIRONMENT_ID || "master";
const MANAGEMENT_TOKEN = process.env.CONTENTFUL_MANAGEMENT_TOKEN!;
const ARTICLE_CONTENT_TYPE_ID =
  process.env.CONTENTFUL_CONTENT_TYPE_ID || "coachingBlogPost";
const AUTHOR_CONTENT_TYPE_ID = "blogAuthor";

const CREATOR_TO_AUTHOR_NAME: Record<string, string> = {
  "033y3T44Jc89I3vEiIatH6": "田代敦志",
  "0332cW3L9CgjW2XnkQzuem": "鈴木裕太",
  "032v4K1WDzMwocgjTHnTDz": "naru",
};

async function getDefaultLocale(environment: Environment): Promise<string> {
  const locales = await environment.getLocales();
  return locales.items.find((locale) => locale.default)?.code || "en-US";
}

async function getAuthorsByName(
  environment: Environment,
  locale: string
): Promise<Map<string, Entry>> {
  const authors = await environment.getEntries({
    content_type: AUTHOR_CONTENT_TYPE_ID,
    limit: 100,
  });

  const legacyYuta = authors.items.find((entry) =>
    ["ゆうた", "松本 裕太"].includes(entry.fields.name?.[locale] as string)
  );
  if (legacyYuta) {
    legacyYuta.fields.name = { [locale]: "鈴木裕太" };
    const updated = await legacyYuta.update();
    await updated.publish();
  }

  const refreshedAuthors = await environment.getEntries({
    content_type: AUTHOR_CONTENT_TYPE_ID,
    limit: 100,
  });
  return new Map(
    refreshedAuthors.items.map((entry) => [
      entry.fields.name?.[locale] as string,
      entry,
    ])
  );
}

async function main() {
  const client = createClient({ accessToken: MANAGEMENT_TOKEN });
  const space = await client.getSpace(SPACE_ID);
  const environment = await space.getEnvironment(ENVIRONMENT_ID);
  const locale = await getDefaultLocale(environment);
  const authorsByName = await getAuthorsByName(environment, locale);
  const articles = await environment.getEntries({
    content_type: ARTICLE_CONTENT_TYPE_ID,
    limit: 1000,
  });

  const counts = new Map<string, number>();
  for (const article of articles.items) {
    const creatorId = article.sys.createdBy?.sys.id;
    const authorName = creatorId && CREATOR_TO_AUTHOR_NAME[creatorId];
    const author = authorName && authorsByName.get(authorName);
    if (!authorName || !author) {
      throw new Error(`制作者を特定できません: ${article.sys.id}`);
    }

    const currentAuthorId = article.fields.author?.[locale]?.sys?.id;
    if (currentAuthorId === author.sys.id) {
      counts.set(authorName, (counts.get(authorName) || 0) + 1);
      continue;
    }

    const wasPublished = Boolean(article.sys.publishedAt);
    article.fields.author = {
      [locale]: {
        sys: { type: "Link", linkType: "Entry", id: author.sys.id },
      },
    };
    const updated = await article.update();
    if (wasPublished) await updated.publish();
    counts.set(authorName, (counts.get(authorName) || 0) + 1);
  }

  for (const [name, count] of counts) {
    console.log(`${name}: ${count}件`);
  }
}

main().catch((error) => {
  console.error("記事への制作者設定に失敗しました:", error);
  process.exit(1);
});

import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

import fs from "fs";
import path from "path";
import contentfulManagement from "contentful-management";
import type { Asset, Entry, Environment } from "contentful-management";

const { createClient } = contentfulManagement;

const SPACE_ID = process.env.CONTENTFUL_SPACE_ID!;
const ENVIRONMENT_ID = process.env.CONTENTFUL_ENVIRONMENT_ID || "master";
const MANAGEMENT_TOKEN = process.env.CONTENTFUL_MANAGEMENT_TOKEN!;
const AUTHOR_CONTENT_TYPE_ID = "blogAuthor";

const AUTHORS = [
  {
    name: "naru",
    title: "OpenMi合同会社 代表 / Brighty開発者",
    photoPath:
      "/Users/narupro/openmi/brighty-servies/brighty/frontend/public/about/naru_img.jpg",
  },
  {
    name: "田代敦志",
    title: "Brightyライター",
  },
  {
    name: "鈴木裕太",
    title: "Brightyコーチ / ライター",
    photoPath:
      "/Users/narupro/openmi/brighty-servies/brighty/frontend/public/assessment_lp/voices/yuta_matsumoto.webp",
  },
] as const;

async function getDefaultLocale(environment: Environment): Promise<string> {
  const locales = await environment.getLocales();
  return locales.items.find((locale) => locale.default)?.code || "en-US";
}

async function makePhotoOptional(environment: Environment): Promise<void> {
  const contentType = await environment.getContentType(AUTHOR_CONTENT_TYPE_ID);
  const photoField = contentType.fields.find((field) => field.id === "photo");
  if (!photoField || !photoField.required) return;

  photoField.required = false;
  const updated = await contentType.update();
  await updated.publish();
}

async function uploadPhoto(
  environment: Environment,
  locale: string,
  name: string,
  photoPath: string
): Promise<Asset> {
  const fileName = path.basename(photoPath);
  const existing = await environment.getAssets({
    "fields.title": `制作者写真: ${name}`,
    limit: 1,
  });
  if (existing.items[0]) return existing.items[0];

  const asset = await environment.createAssetFromFiles({
    fields: {
      title: { [locale]: `制作者写真: ${name}` },
      description: { [locale]: `${name}のプロフィール写真` },
      file: {
        [locale]: {
          contentType: fileName.endsWith(".webp") ? "image/webp" : "image/jpeg",
          fileName,
          file: fs.readFileSync(photoPath),
        },
      },
    },
  });
  const processed = await asset.processForAllLocales();
  return processed.publish();
}

async function upsertAuthor(
  environment: Environment,
  locale: string,
  author: (typeof AUTHORS)[number],
  blankEntry?: Entry
): Promise<Entry> {
  const existing = await environment.getEntries({
    content_type: AUTHOR_CONTENT_TYPE_ID,
    "fields.name": author.name,
    limit: 1,
  });
  let entry = existing.items[0] || blankEntry;
  const photo =
    "photoPath" in author
      ? await uploadPhoto(environment, locale, author.name, author.photoPath)
      : undefined;

  const fields: Record<string, Record<string, unknown>> = {
    name: { [locale]: author.name },
    title: { [locale]: author.title },
  };
  if (photo) {
    fields.photo = {
      [locale]: {
        sys: { type: "Link", linkType: "Asset", id: photo.sys.id },
      },
    };
  }

  if (entry) {
    entry.fields = fields;
    entry = await entry.update();
  } else {
    entry = await environment.createEntry(AUTHOR_CONTENT_TYPE_ID, { fields });
  }

  if (entry.sys.publishedAt) {
    if (entry.sys.publishedVersion !== entry.sys.version) {
      entry = await entry.publish();
    }
  } else {
    entry = await entry.publish();
  }
  return entry;
}

async function main() {
  const client = createClient({ accessToken: MANAGEMENT_TOKEN });
  const space = await client.getSpace(SPACE_ID);
  const environment = await space.getEnvironment(ENVIRONMENT_ID);
  const locale = await getDefaultLocale(environment);

  await makePhotoOptional(environment);

  const entries = await environment.getEntries({
    content_type: AUTHOR_CONTENT_TYPE_ID,
    limit: 100,
  });
  const blankEntry = entries.items.find(
    (entry) => Object.keys(entry.fields).length === 0
  );

  for (const [index, author] of AUTHORS.entries()) {
    const entry = await upsertAuthor(
      environment,
      locale,
      author,
      index === 0 ? blankEntry : undefined
    );
    console.log(`${author.name}: ${entry.sys.id}`);
  }
}

main().catch((error) => {
  console.error("制作者プロフィールの作成に失敗しました:", error);
  process.exit(1);
});

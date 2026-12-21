import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

import contentfulManagement from "contentful-management";

const { createClient } = contentfulManagement;

const SPACE_ID = process.env.CONTENTFUL_SPACE_ID!;
const ENVIRONMENT_ID = process.env.CONTENTFUL_ENVIRONMENT_ID || "master";
const MANAGEMENT_TOKEN = process.env.CONTENTFUL_MANAGEMENT_TOKEN!;
const ARTICLE_CONTENT_TYPE_ID =
  process.env.CONTENTFUL_CONTENT_TYPE_ID || "coachingBlogPost";
const AUTHOR_CONTENT_TYPE_ID = "blogAuthor";

async function main() {
  if (!SPACE_ID || !MANAGEMENT_TOKEN) {
    throw new Error("Contentfulの接続情報が設定されていません");
  }

  const client = createClient({ accessToken: MANAGEMENT_TOKEN });
  const space = await client.getSpace(SPACE_ID);
  const environment = await space.getEnvironment(ENVIRONMENT_ID);

  let authorContentType;
  try {
    authorContentType = await environment.getContentType(AUTHOR_CONTENT_TYPE_ID);
    console.log("制作者プロフィールは設定済みです");
  } catch (error: unknown) {
    const contentfulError = error as { name?: string; status?: number };
    if (contentfulError.name !== "NotFound" && contentfulError.status !== 404) {
      throw error;
    }

    authorContentType = await environment.createContentTypeWithId(
      AUTHOR_CONTENT_TYPE_ID,
      {
        name: "制作者プロフィール",
        displayField: "name",
        fields: [
          { id: "name", name: "名前", type: "Symbol", required: true },
          { id: "title", name: "肩書き", type: "Symbol", required: true },
          {
            id: "photo",
            name: "写真",
            type: "Link",
            linkType: "Asset",
            required: false,
            validations: [{ linkMimetypeGroup: ["image"] }],
          },
        ],
      }
    );
    await authorContentType.publish();
    console.log("制作者プロフィールを作成しました");
  }

  const articleContentType = await environment.getContentType(
    ARTICLE_CONTENT_TYPE_ID
  );
  const hasAuthorField = articleContentType.fields.some(
    (field) => field.id === "author"
  );

  if (!hasAuthorField) {
    articleContentType.fields.push({
      id: "author",
      name: "制作者",
      type: "Link",
      linkType: "Entry",
      required: false,
      localized: false,
      validations: [{ linkContentType: [AUTHOR_CONTENT_TYPE_ID] }],
    });
    const updatedArticleContentType = await articleContentType.update();
    await updatedArticleContentType.publish();
    console.log("ブログ記事に制作者フィールドを追加しました");
  } else {
    console.log("ブログ記事の制作者フィールドは設定済みです");
  }
}

main().catch((error) => {
  console.error("制作者設定に失敗しました:", error);
  process.exit(1);
});

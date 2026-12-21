/**
 * 記事本文に埋め込む画像・GIFの共通処理
 *
 * body に次の形式のブロックを書くと、投稿時にContentfulアセットとしてアップロードし、
 * Rich Text の embedded-asset-block として埋め込む。
 *
 *   { "type": "image", "text": "", "file": "assets/[slug]/demo.gif", "alt": "画面の説明" }
 *   { "type": "image", "text": "", "url": "https://...", "alt": "画面の説明", "caption": "キャプション" }
 *
 * - file: baseDir（info/ または articles/）からの相対パス
 * - url : リモート画像（note の画像など）。投稿時にダウンロードする
 * - alt : 代替テキスト（アセットの description）
 * - caption: キャプション（アセットの title。ブログではfigcaptionとして表示される）
 */

import fs from "fs";
import path from "path";
import type { Environment, Document } from "contentful-management";

export interface MediaBlock {
  type: string;
  text: string;
  file?: string;
  url?: string;
  alt?: string;
  caption?: string;
}

export const IMAGE_CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

// Contentfulの画像アセット上限（20MB）より余裕を持たせる
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const mediaKey = (block: MediaBlock) => block.file || block.url || "";

/**
 * image ブロックの検証。エラーメッセージの配列を返す
 */
export function validateMediaBlocks(body: MediaBlock[], baseDir: string): string[] {
  const errors: string[] = [];
  body.forEach((block, i) => {
    if (block.type !== "image") return;
    if (!block.file && !block.url) {
      errors.push(`body[${i}]: image には file か url を指定してください`);
      return;
    }
    if (!block.alt || block.alt.startsWith("[要設定]")) {
      errors.push(`body[${i}]: image には alt（画面の説明）を設定してください`);
    }
    if (block.file) {
      const filePath = path.join(baseDir, block.file);
      const ext = path.extname(filePath).toLowerCase();
      if (!IMAGE_CONTENT_TYPES[ext]) {
        errors.push(`body[${i}]: 未対応の形式です（png/jpg/gif/webp）: ${block.file}`);
      } else if (!fs.existsSync(filePath)) {
        errors.push(`body[${i}]: 画像ファイルが見つかりません: ${block.file}`);
      } else if (fs.statSync(filePath).size > MAX_IMAGE_BYTES) {
        errors.push(`body[${i}]: 画像が10MBを超えています。GIFは幅や秒数を減らしてください: ${block.file}`);
      }
    }
  });
  return errors;
}

async function loadImage(
  block: MediaBlock,
  baseDir: string
): Promise<{ data: ArrayBuffer; contentType: string; fileName: string }> {
  if (block.file) {
    const filePath = path.join(baseDir, block.file);
    const contentType = IMAGE_CONTENT_TYPES[path.extname(filePath).toLowerCase()];
    const buf = fs.readFileSync(filePath);
    return {
      data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer,
      contentType,
      fileName: block.file.replace(/^assets\//, "").replace(/\//g, "-"),
    };
  }

  const res = await fetch(block.url!);
  if (!res.ok) {
    throw new Error(`画像のダウンロードに失敗しました（${res.status}）: ${block.url}`);
  }
  const contentType = (res.headers.get("content-type") || "").split(";")[0];
  if (!Object.values(IMAGE_CONTENT_TYPES).includes(contentType)) {
    throw new Error(`未対応の画像形式です（${contentType}）: ${block.url}`);
  }
  const ext = Object.entries(IMAGE_CONTENT_TYPES).find(([, t]) => t === contentType)![0];
  const base = path.basename(new URL(block.url!).pathname, path.extname(new URL(block.url!).pathname));
  return { data: await res.arrayBuffer(), contentType, fileName: `${base}${ext}` };
}

/**
 * body内の画像をContentfulアセットとしてアップロード・公開し、file/url → assetId の対応を返す
 * 同じファイル名・タイトルのアセットが既にあれば再利用する
 */
export async function uploadBodyImages(
  environment: Environment,
  body: MediaBlock[],
  locale: string,
  baseDir: string
): Promise<Map<string, string>> {
  const assetIds = new Map<string, string>();

  for (const block of body) {
    const key = mediaKey(block);
    if (block.type !== "image" || !key || assetIds.has(key)) continue;

    const { data, contentType, fileName } = await loadImage(block, baseDir);
    const title = block.caption || block.alt || fileName;

    const existing = await environment.getAssets({
      "fields.file.fileName": fileName,
      "fields.title": title,
      limit: 1,
    });
    if (existing.items.length > 0) {
      assetIds.set(key, existing.items[0].sys.id);
      console.log(`  🖼️  既存アセットを再利用: ${fileName}`);
      continue;
    }

    console.log(`  🖼️  画像をアップロード中: ${fileName}`);
    const asset = await environment.createAssetFromFiles({
      fields: {
        title: { [locale]: title },
        description: { [locale]: block.alt || title },
        file: { [locale]: { contentType, fileName, file: data } },
      },
    });
    const processed = await asset.processForAllLocales();
    const published = await processed.publish();
    assetIds.set(key, published.sys.id);
  }

  return assetIds;
}

/**
 * image ブロックを Rich Text の embedded-asset-block に変換
 */
export function imageBlockToRichText(
  block: MediaBlock,
  assetIds: Map<string, string>
): Document["content"][0] {
  const id = assetIds.get(mediaKey(block));
  if (!id) {
    throw new Error(`画像のアセットIDが見つかりません: ${mediaKey(block)}`);
  }
  return {
    nodeType: "embedded-asset-block",
    content: [],
    data: { target: { sys: { id, type: "Link", linkType: "Asset" } } },
  } as unknown as Document["content"][0];
}

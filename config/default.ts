/**
 * デフォルト設定
 * 記事生成・投稿時に使用するデフォルト値を定義
 */

// カテゴリ定義
export const CATEGORIES = {
  "coaching-basics": {
    label: "コーチング入門",
    defaultCta: "free-trial",
    defaultTags: ["コーチング", "コーチング入門"],
  },
  "coach-selection": {
    label: "コーチ選び・サービス比較",
    defaultCta: "find-coach",
    defaultTags: ["コーチング", "コーチ選び"],
  },
  psychology: {
    label: "心理学・コミュニケーション",
    defaultCta: "diagnosis",
    defaultTags: ["コーチング", "心理学"],
  },
  career: {
    label: "キャリア",
    defaultCta: "diagnosis",
    defaultTags: ["キャリア", "キャリアコーチング"],
  },
  "coaching-story": {
    label: "ストーリー",
    defaultCta: "free-trial",
    defaultTags: ["コーチング", "体験談"],
  },
  "analysis-report": {
    label: "分析・レポート",
    defaultCta: "free-trial",
    defaultTags: ["コーチング", "調査レポート"],
  },
  "coach-learning": {
    label: "コーチ向け学習",
    defaultCta: "register-coach",
    defaultTags: ["コーチング", "コーチング学習"],
  },
  interview: {
    label: "インタビュー",
    defaultCta: "register-coach",
    defaultTags: ["コーチング", "インタビュー"],
  },
} as const;

export type CategoryId = keyof typeof CATEGORIES;

// CTA タイプ
export const CTA_TYPES = {
  "find-coach": {
    label: "コーチを探す",
    headline: "あなたに合うコーチを見つけよう",
    body: "Brightyには様々な専門分野のコーチが在籍。まずはプロフィールを見てみませんか？",
  },
  "register-coach": {
    label: "コーチ登録",
    headline: "Brightyでコーチとして活動しませんか？",
    body: "集客・決済・スケジュール管理をまとめてサポート。まずは無料で登録できます。",
  },
  "free-trial": {
    label: "無料体験",
    headline: "まずは無料で体験してみませんか？",
    body: "初回無料でプロのコーチングを体験。あなたに合うコーチが見つかります。",
  },
  diagnosis: {
    label: "コーチ診断",
    headline: "あなたに合うコーチタイプを診断",
    body: "簡単な質問に答えるだけで、あなたにぴったりのコーチングスタイルがわかります。",
  },
} as const;

export type CtaType = keyof typeof CTA_TYPES;

// 記事のデフォルト値
export const ARTICLE_DEFAULTS = {
  // メタディスクリプションの最大文字数
  metaDescriptionMaxLength: 160,
  // 抜粋の最大文字数
  excerptMaxLength: 200,
  // タイトルの最大文字数
  titleMaxLength: 100,
  // デフォルトのCTA
  defaultCtaType: "free-trial" as CtaType,
} as const;

// Contentful設定（.envから読み込む値のフォールバック）
export const CONTENTFUL = {
  spaceId: process.env.CONTENTFUL_SPACE_ID || "",
  environmentId: process.env.CONTENTFUL_ENVIRONMENT_ID || "master",
  contentTypeId: process.env.CONTENTFUL_CONTENT_TYPE_ID || "coachingBlogPost",
} as const;

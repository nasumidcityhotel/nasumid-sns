const fs = require('fs');
const path = require('path');
const dayjs = require('dayjs');
const { GoogleGenAI } = require('@google/genai');
const { BRAND } = require('./brand');

// Gemini クライアント初期化
let ai;
try {
  ai = new GoogleGenAI(); // process.env.GEMINI_API_KEY を使用
} catch (e) {
  console.warn('Google Gen AI client could not be initialized:', e.message);
}

// PDFファイルを読み込む
function loadPdfAsPart(filename) {
  try {
    const pdfPath = path.join(process.cwd(), filename);
    if (fs.existsSync(pdfPath)) {
      const data = fs.readFileSync(pdfPath);
      return {
        inlineData: {
          data: data.toString('base64'),
          mimeType: 'application/pdf'
        }
      };
    }
    console.warn(`PDF not found at path: ${pdfPath}`);
    return null;
  } catch (error) {
    console.error(`Error loading PDF ${filename}:`, error);
    return null;
  }
}

// マーケティングPDF（3点）を読み込み
const pdfFiles = [
  'マーケティング心理法則.pdf',
  'マーケティング設計.pdf',
  'オールヴォワールの集客で勝つ.pdf'
];
let pdfContextParts = [];

function getPdfParts() {
  if (pdfContextParts.length > 0) return pdfContextParts;
  pdfContextParts = pdfFiles.map(loadPdfAsPart).filter(Boolean);
  return pdfContextParts;
}

// カテゴリ情報を取得（lunch/dinner/banquet → ランチ/ディナー/宴会）
function getCategoryInfo(simpleTag) {
  const map = {
    'ランチ': BRAND.categories.lunch,
    'ディナー': BRAND.categories.dinner,
    '宴会': BRAND.categories.banquet,
    'lunch': BRAND.categories.lunch,
    'dinner': BRAND.categories.dinner,
    'banquet': BRAND.categories.banquet
  };
  return map[simpleTag] || BRAND.categories.lunch;
}

// フォールバック分類
function classifySubmissionFallback(input) {
  const tag = input.simpleTag || 'ランチ';
  return { primary: tag, secondary: [] };
}

// フォールバックリスク検出
function detectRiskFallback(input) {
  const flags = [];
  const text = [input.ownerComment, input.ngMemo].filter(Boolean).join(' ');
  if (/ng|使わない|非公開|禁止/i.test(text)) flags.push('公開NGメモあり');
  if (/人物|顔/i.test(text)) flags.push('人物確認');
  return { flags, requiresReview: flags.length > 0 };
}

// 投稿スケジュール提案
function suggestedSchedule(categoryInfo, requested) {
  if (requested) return dayjs(requested).toISOString();
  const hour = categoryInfo?.publishHour || 11;
  return dayjs().hour(hour).minute(0).second(0).millisecond(0).add(1, 'day').toISOString();
}

// Gemini でInstagramキャプションを生成
async function generateDraftsWithGemini(input) {
  if (!ai) {
    throw new Error('GEMINI_API_KEY is missing or client failed to initialize');
  }

  const categoryInfo = getCategoryInfo(input.simpleTag);
  const categoryName = categoryInfo.name || 'ランチ';
  const categoryTone = categoryInfo.tone;
  const categoryAudience = categoryInfo.targetAudience;
  const categoryCTA = categoryInfo.cta;
  const categoryHashtags = (categoryInfo.hashtags || []).join(' ');

  const systemInstruction = `
あなたは那須ミッドシティホテル「レストラン オールヴォワール」の公式InstagramおよびGoogleビジネスプロフィール（GBP）のアカウントを担当する、優秀なSNSマーケターです。
提供された3つのマーケティングPDF資料（マーケティング心理法則・マーケティング設計・オールヴォワールの集客で勝つ）を熟読し、それらのノウハウを最大限活用して、魅力的な投稿キャプション・本文を作成してください。

【レストラン情報】
レストラン名: ${BRAND.restaurantName}（${BRAND.restaurantNameEn}）
ホテル: ${BRAND.hotelName}
コンセプト: ${BRAND.concept}
電話番号: ${BRAND.phone}
予約URL: ${BRAND.reservationUrl}
Instagramアカウント: ${BRAND.instagram}

【今回の投稿カテゴリ】
カテゴリ: ${categoryName}
文体・トーン: ${categoryTone}
ターゲット: ${categoryAudience}
CTA文: ${categoryCTA}
推奨ハッシュタグ: ${categoryHashtags}

【スタッフのメモ・撮影情報】
スタッフメモ: ${input.ownerComment || 'なし'}
撮影場所・シーン: ${input.location || 'なし'}
公開NGメモ: ${input.ngMemo || 'なし'}

【重要：AIにも選ばれる理由（集客の勝ち筋）の文脈の取り込み】
「オールヴォワールの集客で勝つ.pdf」に基づき、Google Maps of 会話型検索（Ask Mapsなど）や各種AI検索エンジンにおいて、当店が「選ばれる理由」を自然に文章に埋め込んでください。
- 単なる「美味しい料理の紹介」ではなく、お客様の悩みや具体的な「利用シーン」に答える文脈にしてください。
- 以下の強みを、自然に文章へ盛り込んでください：
  - 【立地】那須塩原駅から徒歩約3分、ホテル1階（駐車場あり、アクセス良好）
  - 【対象】宿泊者以外のご利用も大歓迎（地元の普段使い、出張のビジネス客など）
  - 【安心感】ホテルクオリティのサービスと落ち着いた空間による、特別な日やビジネス会食でも『失敗しにくい』安心感
  - 【ランチの強み】那須高原の新鮮・有機野菜をたっぷり楽しめる「健康野菜ビュッフェ付きランチ」（メインが選べるハーフビュッフェ形式）
  - 【ディナーの強み】出張の夜や少人数の飲みにもちょうどいい、野菜とワインのカジュアルダイニング。落ち着いて会話を楽しめる夜ごはん。
  - 【宴会の強み】幹事様が準備や案内をしやすい駅近の会場、人数や予算に合わせた安心のホテル品質プラン。

【投稿チャネル別の作成指示】
1. Instagram（instagram）用：
   - 1行目は目を引くキャッチーな一文（疑問形や共感、驚きなど）から開始。
   - 適度に絵文字を使用し、改行を入れて視認性を高めます。
   - 最後の2〜3行にハッシュタグ（推奨タグや関連タグ）をまとめてください。
   - プロフィールリンクへの誘導（CTA）を含めます。

2. Googleビジネスプロフィール（google_business_profile）用：
   - 検索・マップ経由の新規客に向けて、よりダイレクトに「誰のどんな場面を解決する店か」を伝える文体にします。
   - AIや検索エンジンに拾われやすいよう、検索されやすい具体的なキーワード（「那須塩原駅 ランチ」「那須塩原 ディナー」「那須野菜ビュッフェ」「ホテルランチ 那須塩原」など）や利用シーンを意図的に文章に組み込みます。
   - ハッシュタグ（#...）は一切含めないでください。
   - 予約URL（${BRAND.reservationUrl}）や電話番号（${BRAND.phone}）での直接のCTAを含めてください。

【マーケティング心理法則の活用指示】
以下の法則を必ず1〜2つ取り入れてください:
1. 希少性・限定性: 「季節限定」「数量限定」「週替わり」等のフレーズ
2. ストーリーテリング: 食材の産地・シェフのこだわりを語る文体
3. 社会的証明: 「多くのお客様に好評」「特別な日に選ばれています」等
4. 感情喚起: 食欲・ワクワク感・特別感を呼び起こす表現
5. CTA強化: 最後に必ず予約への行動を促す一文

【出力形式】
以下のJSONのみを返してください。余分なテキスト・コードブロックは不要です。
{
  "classification": {
    "primary": "${categoryName}",
    "secondary": ["サブカテゴリ"]
  },
  "risk": {
    "flags": [],
    "requiresReview": false
  },
  "hashtags": ["#ハッシュタグ1", "#ハッシュタグ2"],
  "altText": "画像の代替テキスト（視覚障害者向け）",
  "drafts": {
    "instagram": {
      "text": "Instagramキャプション本文（絵文字・改行・ハッシュタグを含む、300文字前後、最大2200文字）"
    },
    "google_business_profile": {
      "text": "Googleビジネスプロフィールの投稿本文"
    }
  }
}

【キャプション作成の注意】
- 1行目は必ずキャッチーな一文から始める（疑問形・驚き・共感を誘う表現）
- 改行を使って読みやすくする
- 最後の2〜3行はハッシュタグのみにする
- 必ず予約への導線（CTA）を入れる
- お客様の顔・スタッフの名前は絶対に含めない
`;

  const contents = [
    ...getPdfParts(),
    { text: '上記の指示に従い、オールヴォワールのInstagramキャプションをJSON形式で出力してください。' }
  ];

  const response = await ai.models.generateContent({
    model: 'gemini-1.5-pro',
    contents: contents,
    config: {
      systemInstruction: systemInstruction,
      temperature: 0.75,
      responseMimeType: 'application/json',
    }
  });

  const responseText = response.text;
  let parsed;
  try {
    parsed = JSON.parse(responseText.replace(/```json\n?|\n?```/g, '').trim());
  } catch (e) {
    console.error('Failed to parse Gemini response:', responseText);
    throw new Error('AI response was not valid JSON');
  }

  return parsed;
}

// フォールバック用ドラフト生成
function buildFallbackDraft(input) {
  const categoryInfo = getCategoryInfo(input.simpleTag);
  const categoryName = categoryInfo.name || 'ランチ';
  const emoji = categoryInfo.emoji || '🍽';
  const memo = input.ownerComment ? `\n\n${input.ownerComment}` : '';
  const cta = categoryInfo.cta || 'ご予約はプロフィールのリンクから';
  const hashtags = (categoryInfo.hashtags || BRAND.commonHashtags).join(' ');

  return {
    instagram: {
      text: `${emoji} 那須の恵みを、オールヴォワールの${categoryName}で。${memo}\n\n${cta}\n☎ ${BRAND.phone}\n\n${hashtags}`
    },
    google_business_profile: {
      text: `${emoji} 【那須塩原駅徒歩3分】オールヴォワールの${categoryName}で特別なひとときを。${memo}\n\n宿泊者以外の方も大歓迎です。お気軽にお立ち寄りください。\n\n詳細・ご予約： ${BRAND.reservationUrl}\nお電話： ${BRAND.phone}`
    }
  };
}

async function buildDraftPackage(input) {
  const channels = input.channels || ['instagram'];
  const channelSettings = {};
  channels.forEach(ch => {
    channelSettings[ch] = { ...(input.channelSettings?.[ch] || {}) };
  });

  let classification, risk, drafts, hashtags, altText;

  try {
    if (process.env.GEMINI_API_KEY) {
      console.log('Generating captions using Gemini...');
      const aiResult = await generateDraftsWithGemini(input);
      classification = aiResult.classification;
      risk = aiResult.risk;
      drafts = aiResult.drafts;
      hashtags = aiResult.hashtags;
      altText = aiResult.altText;
    } else {
      throw new Error('GEMINI_API_KEY not found');
    }
  } catch (err) {
    console.warn('Falling back to generic logic. Reason:', err.message);
    const categoryInfo = getCategoryInfo(input.simpleTag);
    classification = classifySubmissionFallback(input);
    risk = detectRiskFallback(input);
    hashtags = categoryInfo.hashtags || BRAND.commonHashtags;
    altText = `${BRAND.restaurantName}の${categoryInfo.name || 'お料理'}の写真です。`;
    drafts = buildFallbackDraft(input);
  }

  const categoryInfo = getCategoryInfo(input.simpleTag);
  const defaultPublishAt = suggestedSchedule(categoryInfo, input.publishAt);

  channels.forEach(ch => {
    if (!channelSettings[ch].assets) {
      channelSettings[ch].assets = input.assets || [];
    }
    if (!channelSettings[ch].publishAt) {
      channelSettings[ch].publishAt = defaultPublishAt;
    }
  });

  const initialStatus = (risk?.requiresReview || input.visibility === 'review') ? 'review_required' : 'approved';

  const channelStatuses = {};
  channels.forEach(ch => {
    channelStatuses[ch] = initialStatus;
  });

  return {
    classification,
    risk,
    drafts,
    hashtags,
    altText,
    channels,
    channelSettings,
    channelStatuses,
    status: initialStatus,
    publishAt: defaultPublishAt
  };
}

module.exports = { buildDraftPackage };

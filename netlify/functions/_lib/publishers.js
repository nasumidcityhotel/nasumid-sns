const { BRAND } = require('./brand');

async function postWebhook(url, payload) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || 'Webhook publish failed');
  }
  return response.json().catch(() => ({ ok: true }));
}

async function publishToChannel(channel, submission) {
  if (channel !== 'instagram' && channel !== 'google_business_profile') {
    return { channel, mode: 'skipped', message: '未サポートのチャネルです' };
  }

  const chSetting = submission.channelSettings?.[channel] || {};
  const assets = chSetting.assets || submission.assets || [];

  if (channel === 'instagram') {
    const caption = submission.drafts?.instagram?.text || '';
    const hashtags = (submission.hashtags || []).join(' ');

    const payload = {
      restaurantName: BRAND.restaurantName,
      hotelName: BRAND.hotelName,
      submissionId: submission.id,
      caption: caption,
      hashtags: hashtags,
      assets: assets,
      altText: submission.altText || `${BRAND.restaurantName}のお料理`,
      phone: BRAND.phone,
      reservationUrl: BRAND.reservationUrl,
      officialSite: BRAND.site,
      instagram: BRAND.instagram,
      image_url: assets[0]?.url || '',
      video_url: (assets[0]?.type || '').startsWith('video/') ? assets[0]?.url : undefined,
      media_type: (assets[0]?.type || '').startsWith('video/') ? 'REELS' : 'IMAGE',
    };

    const webhookUrl = process.env.INSTAGRAM_WEBHOOK_URL;

    if (!webhookUrl) {
      console.log('[MOCK] Instagram publish payload:', JSON.stringify(payload, null, 2));
      return {
        channel: 'instagram',
        mode: 'mock',
        publishedAt: new Date().toISOString(),
        message: 'INSTAGRAM_WEBHOOK_URL が未設定のため、モック配信しました',
        caption: caption.substring(0, 100) + '...'
      };
    }

    const result = await postWebhook(webhookUrl, payload);
    return { channel: 'instagram', mode: 'live', publishedAt: new Date().toISOString(), result };
  }

  if (channel === 'google_business_profile') {
    const caption = submission.drafts?.google_business_profile?.text || '';

    const payload = {
      restaurantName: BRAND.restaurantName,
      hotelName: BRAND.hotelName,
      submissionId: submission.id,
      caption: caption,
      assets: assets,
      altText: submission.altText || `${BRAND.restaurantName}のお料理`,
      phone: BRAND.phone,
      reservationUrl: BRAND.reservationUrl,
      officialSite: BRAND.site,
      image_url: assets[0]?.url || '',
    };

    const webhookUrl = process.env.GOOGLE_BUSINESS_PROFILE_WEBHOOK_URL;

    if (!webhookUrl) {
      console.log('[MOCK] Google Business Profile publish payload:', JSON.stringify(payload, null, 2));
      return {
        channel: 'google_business_profile',
        mode: 'mock',
        publishedAt: new Date().toISOString(),
        message: 'GOOGLE_BUSINESS_PROFILE_WEBHOOK_URL が未設定のため、モック配信しました',
        caption: caption.substring(0, 100) + '...'
      };
    }

    const result = await postWebhook(webhookUrl, payload);
    return { channel: 'google_business_profile', mode: 'live', publishedAt: new Date().toISOString(), result };
  }
}

module.exports = { publishToChannel };

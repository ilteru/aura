// A.U.R.A. Dış JSON Yükleyici & Güvenli Mentörlük Webhook Yaması
// Bu yamayı index.html içindeki sabit articles/events/skyData dizileri yerine
// veya window.load öncesinde çağırarak kullanabilirsiniz.

const AURA_CONFIG = {
  dataEndpoints: {
    articles: './data/articles.json',
    events: './data/events.json',
    skyNote: './data/sky-note.json'
  },
  // Güvenlik notu: Gizli API anahtarını tarayıcıya koymayın.
  // Bunun yerine Cloudflare Worker / n8n / GitHub Actions repository_dispatch
  // proxy URL'sini yazın ve sunucu tarafında HMAC imza + rate-limit uygulayın.
  mentorWebhookUrl: '', // Örn: 'https://aura-mentor-proxy.example.workers.dev/api/mentor-intake'
  downloadTxtBackup: true
};

async function fetchJsonSafe(url, fallback) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn(`[A.U.R.A.] ${url} yüklenemedi, yerel yedek kullanılıyor:`, err.message);
    return fallback;
  }
}

async function hydrateAuraData(fallbacks = {}) {
  const [loadedArticles, loadedEvents, loadedSkyNote] = await Promise.all([
    fetchJsonSafe(AURA_CONFIG.dataEndpoints.articles, fallbacks.articles || []),
    fetchJsonSafe(AURA_CONFIG.dataEndpoints.events, fallbacks.events || []),
    fetchJsonSafe(AURA_CONFIG.dataEndpoints.skyNote, fallbacks.skyNote || null)
  ]);

  if (Array.isArray(loadedArticles) && loadedArticles.length) {
    window.articles = loadedArticles;
    if (typeof renderArticles === 'function') renderArticles();
  }

  if (Array.isArray(loadedEvents) && loadedEvents.length) {
    window.events = loadedEvents;
    if (typeof renderEvents === 'function') renderEvents();
  }

  if (loadedSkyNote) {
    const tickerEl = document.getElementById('daily-sky-ticker');
    if (tickerEl && loadedSkyNote.ticker) {
      tickerEl.textContent = loadedSkyNote.ticker;
    }
    if (loadedSkyNote.tabs && typeof skyData === 'object') {
      Object.assign(skyData, loadedSkyNote.tabs);
      if (typeof switchSkyCard === 'function') switchSkyCard('target');
    }
  }
}

function buildMentorTxtSummary(payload) {
  return [
    'A.U.R.A. - MENTÖRLÜK ÖN BAŞVURU FORMU',
    '=====================================',
    `Başvuru ID      : ${payload.submissionId}`,
    `Tarih           : ${payload.submittedAt}`,
    `Ad Soyad        : ${payload.name}`,
    `E-posta         : ${payload.email}`,
    `Bölüm / Sınıf   : ${payload.department}`,
    `İlgi Duyulan Rota: ${payload.track}`,
    '',
    'Kısa Hedef / Soru:',
    payload.goal,
    '====================================='
  ].join('\n');
}

function triggerTxtDownload(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function submitMentorApplicationSecure(formEl, onSuccessToast) {
  const name = document.getElementById('app-name')?.value.trim() || '';
  const email = document.getElementById('app-email')?.value.trim() || '';
  const department = document.getElementById('app-dept')?.value.trim() || '';
  const track = document.getElementById('app-track-select')?.value || '';
  const goal = document.getElementById('app-goal')?.value.trim() || '';

  const payload = {
    submissionId: `AURA-${Date.now().toString(36).toUpperCase()}`,
    submittedAt: new Date().toISOString(),
    source: 'aura.web.tr',
    name,
    email,
    department,
    track,
    goal
  };

  let webhookDelivered = false;

  if (AURA_CONFIG.mentorWebhookUrl) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(AURA_CONFIG.mentorWebhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-AURA-Client': 'web-spa-v1'
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`Webhook HTTP ${response.status}`);
      webhookDelivered = true;
    } catch (err) {
      console.error('[A.U.R.A.] Webhook gönderimi başarısız:', err);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  if (AURA_CONFIG.downloadTxtBackup || !webhookDelivered) {
    const safeName = name.toLowerCase().replace(/[^a-z0-9ğüşıöç]+/gi, '_') || 'basvuru';
    triggerTxtDownload(`aura_mentorluk_${safeName}.txt`, buildMentorTxtSummary(payload));
  }

  formEl?.reset();
  if (typeof closeApplicationModal === 'function') closeApplicationModal();

  if (typeof onSuccessToast === 'function') {
    onSuccessToast(
      webhookDelivered
        ? 'Başvuru güvenli webhook’a iletildi ve .txt yedeği indirildi!'
        : 'Webhook ayarlı değil/erişilemedi; başvuru .txt olarak indirildi.'
    );
  }
}

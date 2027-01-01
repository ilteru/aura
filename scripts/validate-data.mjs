import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const errors = [];

function readJson(filename) {
  const fullPath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    errors.push(`[EKSİK] ${fullPath} bulunamadı.`);
    return null;
  }
  try {
    const raw = fs.readFileSync(fullPath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    errors.push(`[JSON HATASI] ${filename}: ${err.message}`);
    return null;
  }
}

function validateArticles(articles) {
  if (!Array.isArray(articles)) {
    errors.push('[ŞEMA] articles.json bir dizi (array) olmalıdır.');
    return;
  }

  const seenIds = new Set();
  const allowedCategories = new Set(['gunluk', 'haftalik', 'veri', 'gokyuzu']);

  articles.forEach((item, idx) => {
    const label = `articles.json[${idx}]`;
    if (typeof item.id !== 'number') {
      errors.push(`[ŞEMA] ${label}.id sayı olmalıdır.`);
    } else if (seenIds.has(item.id)) {
      errors.push(`[TEKRAR] ${label}.id (${item.id}) birden fazla kez kullanılmış.`);
    } else {
      seenIds.add(item.id);
    }

    for (const field of ['category', 'categoryLabel', 'cadence', 'readTime', 'title', 'summary']) {
      if (typeof item[field] !== 'string' || !item[field].trim()) {
        errors.push(`[ŞEMA] ${label}.${field} boş olmayan metin olmalıdır.`);
      }
    }

    if (item.category && !allowedCategories.has(item.category)) {
      errors.push(`[UYARI] ${label}.category geçersiz: "${item.category}"`);
    }

    if (!Array.isArray(item.content) || item.content.length === 0) {
      errors.push(`[ŞEMA] ${label}.content en az 1 paragraf içermelidir.`);
    }
  });
}

function validateEvents(events) {
  if (!Array.isArray(events)) {
    errors.push('[ŞEMA] events.json bir dizi (array) olmalıdır.');
    return;
  }

  events.forEach((ev, idx) => {
    const label = `events.json[${idx}]`;
    for (const field of ['day', 'month', 'type', 'title', 'loc']) {
      if (typeof ev[field] !== 'string' || !ev[field].trim()) {
        errors.push(`[ŞEMA] ${label}.${field} boş olmayan metin olmalıdır.`);
      }
    }
  });
}

function validateSkyNote(skyNote) {
  if (!skyNote || typeof skyNote !== 'object' || Array.isArray(skyNote)) {
    errors.push('[ŞEMA] sky-note.json bir nesne (object) olmalıdır.');
    return;
  }

  if (typeof skyNote.ticker !== 'string' || !skyNote.ticker.trim()) {
    errors.push('[ŞEMA] sky-note.json.ticker boş olmayan metin olmalıdır.');
  }

  if (!skyNote.tabs || typeof skyNote.tabs !== 'object') {
    errors.push('[ŞEMA] sky-note.json.tabs nesnesi eksik.');
    return;
  }

  for (const tabKey of ['target', 'pleiades', 'event']) {
    if (typeof skyNote.tabs[tabKey] !== 'string' || !skyNote.tabs[tabKey].trim()) {
      errors.push(`[ŞEMA] sky-note.json.tabs.${tabKey} eksik veya boş.`);
    }
  }
}

function validateCourses(courses) {
  if (!Array.isArray(courses)) {
    errors.push('[ŞEMA] courses.json bir dizi (array) olmalıdır.');
    return;
  }

  const seenIds = new Set();
  const allowedLevels = new Set(['temel', 'veri', 'ileri']);

  courses.forEach((course, idx) => {
    const label = `courses.json[${idx}]`;

    if (typeof course.id !== 'string' || !course.id.trim()) {
      errors.push(`[ŞEMA] ${label}.id boş olmayan metin olmalıdır.`);
    } else if (seenIds.has(course.id)) {
      errors.push(`[TEKRAR] ${label}.id (${course.id}) birden fazla kez kullanılmış.`);
    } else {
      seenIds.add(course.id);
    }

    if (typeof course.level !== 'string' || !allowedLevels.has(course.level)) {
      errors.push(`[ŞEMA] ${label}.level geçersiz: "${course.level}" (temel | veri | ileri olmalı).`);
    }

    for (const field of ['badge', 'title', 'desc']) {
      if (typeof course[field] !== 'string' || !course[field].trim()) {
        errors.push(`[ŞEMA] ${label}.${field} boş olmayan metin olmalıdır.`);
      }
    }

    if (!Array.isArray(course.modules) || course.modules.length === 0) {
      errors.push(`[ŞEMA] ${label}.modules en az 1 öğe içermelidir.`);
    } else {
      course.modules.forEach((mod, mIdx) => {
        if (typeof mod !== 'string' || !mod.trim()) {
          errors.push(`[ŞEMA] ${label}.modules[${mIdx}] boş olmayan metin olmalıdır.`);
        }
      });
    }
  });
}

const articles = readJson('articles.json');
const events = readJson('events.json');
const skyNote = readJson('sky-note.json');
const courses = readJson('courses.json');

if (articles) validateArticles(articles);
if (events) validateEvents(events);
if (skyNote) validateSkyNote(skyNote);
if (courses) validateCourses(courses);

if (errors.length > 0) {
  console.error('❌ A.U.R.A. veri doğrulaması başarısız:\n');
  for (const err of errors) console.error('  -', err);
  process.exit(1);
}

console.log('✅ A.U.R.A. tüm veri dosyaları (articles, events, sky-note, courses) geçerli!');
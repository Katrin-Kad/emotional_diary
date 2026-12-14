const path = require('node:path');
const PDFDocument = require('pdfkit');

const assets = path.join(__dirname, '../assets');
const emotions = import('../../../frontend/app/shared/helpers/emotions.js');
const pluralRules = new Intl.PluralRules('ru');
const summaryHeadings = { week: 'Итоги недели', month: 'Итоги месяца' };

// Match the morning theme in frontend/app/styles/tokens.css.
const colors = {
  accent: '#3F7CF0',
  accentSoft: '#E8EFFE',
  accentDeep: '#24427E',
  sky: '#E2EBFF',
  background: '#F6F8FD',
  panel: '#FFFFFF',
  text: '#171B29',
  muted: '#646B80',
  border: '#E3E6ED',
};

function csvCell(value) {
  const text = String(value ?? '');
  // Quoting preserves CSV structure. The prefix also prevents spreadsheet formulas.
  const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function renderCsv({ entries }) {
  const rows = [
    ['Дата', 'Время', 'Тег', 'Эмоция', 'Текст', 'Совет'],
    ...entries.map(({ date, time, tag, emotion, text, advice }) => [date, time, tag, emotion, text, advice]),
  ];
  return Buffer.from('\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n');
}

function paintPage(doc, panelTop) {
  const { width, height } = doc.page;
  const background = doc.linearGradient(0, 0, 0, 260)
    .stop(0, colors.sky).stop(1, colors.background);

  doc.save();
  doc.rect(0, 0, width, height).fill(background);
  doc.roundedRect(38, panelTop, width - 76, height - panelTop - 38, 20)
    .fillAndStroke(colors.panel, colors.border);
  doc.restore();
}

function writeHeader(doc, title) {
  const { left, right } = doc.page.margins;
  const width = doc.page.width - left - right;
  const brandSpacing = { characterSpacing: -.76, continued: true };
  doc.font('brand').fillColor(colors.accent).fontSize(36).text('Аффек', left, 57, brandSpacing);
  doc.font('brand-t').text('т', brandSpacing);
  doc.font('brand').text('а', { characterSpacing: -.76 });

  doc.font('body').fillColor(colors.muted).fontSize(13)
    .text(title, left + 180, 71, { width: width - 180, align: 'right' });
  doc.moveTo(left, 105).lineTo(left + width, 105).stroke(colors.border);
  doc.y = 123;
}

function repeatedPairs(entries, emotionByLabel) {
  const counts = new Map();
  for (const [index, entry] of entries.entries()) {
    const emotion = emotionByLabel.get(entry.emotion);
    if (!emotion) continue;
    for (const tag of entry.tags ?? []) {
      const key = JSON.stringify([tag, emotion.id]);
      const count = (counts.get(key)?.count ?? 0) + 1;
      counts.set(key, { tag, emotion, count, index });
    }
  }
  return [...counts.values()].filter(({ count }) => count >= 2)
    .sort((a, b) => b.count - a.count || b.index - a.index);
}

function writeEmphasis(doc, text, x, y, size) {
  doc.save().lineWidth(.35).strokeColor(colors.text).fillColor(colors.text).fontSize(size)
    .text(text, x, y, { fill: true, stroke: true, lineBreak: false }).restore();
}

function writeSummary(doc, period, entries, emotionByLabel) {
  const { left, right } = doc.page.margins;
  const width = doc.page.width - left - right;
  const pairs = repeatedPairs(entries, emotionByLabel);
  const days = new Set(entries.map(({ date }) => date));
  const metrics = [
    [entries.length, { one: 'запись', few: 'записи', many: 'записей' }],
    [days.size, { one: 'день', few: 'дня', many: 'дней' }],
    [pairs.length, { one: 'паттерн', few: 'паттерна', many: 'паттернов' }],
  ];
  const gap = 12;
  const cardWidth = (width - 2 * gap) / 3;
  const top = doc.y;

  writeEmphasis(doc, summaryHeadings[period] ?? 'Итоги за период', left, top, 20);
  for (const [index, [value, labels]] of metrics.entries()) {
    const x = left + index * (cardWidth + gap);
    doc.roundedRect(x, top + 36, cardWidth, 92, 14).fill(colors.background);
    writeEmphasis(doc, String(value), x + 14, top + 48, 30);
    doc.fillColor(colors.muted).fontSize(14)
      .text(labels[pluralRules.select(value)], x + 14, top + 92, { lineBreak: false });
  }
  doc.y = top + 151;
  if (!pairs.length) return;

  writeEmphasis(doc, 'Частые сочетания', left, doc.y, 20);
  let pairTop = doc.y + 33;
  for (const { tag, emotion } of pairs.slice(0, 2)) {
    const label = tag.charAt(0).toUpperCase() + tag.slice(1);
    doc.fontSize(14);
    const tagWidth = Math.min(210, doc.widthOfString(label) + 28);
    const emotionWidth = doc.widthOfString(emotion.label) + 39;
    const emotionLeft = left + tagWidth + 8;
    doc.roundedRect(left, pairTop, tagWidth, 30, 15).fill(colors.background);
    doc.fillColor(colors.text).text(label, left + 14, pairTop + 5, { width: tagWidth - 28, height: 20, ellipsis: true });
    const tint = doc.linearGradient(emotionLeft, 0, emotionLeft + emotionWidth, 0)
      .stop(0, emotion.color, .33).stop(1, emotion.color, .17);
    doc.roundedRect(emotionLeft, pairTop, emotionWidth, 30, 15).fill(tint);
    doc.circle(emotionLeft + 13, pairTop + 15, 4).fill(emotion.color);
    doc.fillColor(emotion.ink).text(emotion.label, emotionLeft + 24, pairTop + 5, { lineBreak: false });
    pairTop += 38;
  }
  doc.y = pairTop + 16;
}

function writeDay(doc, day) {
  const { left, right } = doc.page.margins;
  const top = doc.y;
  const width = doc.page.width - left - right;
  const padding = 12;
  doc.roundedRect(left - padding, top, width + 2 * padding, 31, 10).fill(colors.accentSoft);
  doc.fillColor(colors.accentDeep).fontSize(15).text(day, left, top + 6, { lineBreak: false });
  doc.y = top + 42;
}

function writeEntry(doc, entry, emotion, fillBody) {
  const { left, right } = doc.page.margins;
  const width = doc.page.width - left - right;
  const top = doc.y;
  let metadataWidth = width;
  doc.fontSize(10.5);
  if (emotion) {
    const chipWidth = doc.widthOfString(emotion.label) + 31;
    const chipLeft = left + width - chipWidth;
    const tint = doc.linearGradient(chipLeft, 0, chipLeft + chipWidth, 0)
      .stop(0, emotion.color, .33).stop(1, emotion.color, .14);
    doc.roundedRect(chipLeft, top, chipWidth, 22, 11).fill(tint);
    doc.circle(chipLeft + 11, top + 11, 3).fill(emotion.color);
    doc.fillColor(emotion.ink).text(emotion.label, chipLeft + 20, top + 5, { lineBreak: false });
    metadataWidth -= chipWidth + 12;
  }
  const metadata = [entry.time, entry.tag, emotion ? '' : entry.emotion].filter(Boolean).join(' · ');
  doc.fillColor(colors.muted).text(metadata, left, top + 5, { width: metadataWidth });

  fillBody(colors.text).fontSize(12).text(entry.text, left, Math.max(doc.y + 6, top + 30), { width, lineGap: 3 });
  if (entry.advice) {
    fillBody(colors.accentDeep).moveDown(.35).fontSize(11)
      .text('Совет: ' + entry.advice, { width, lineGap: 3 });
  }
  doc.y += 23;
}

async function renderPdf({ title, period, entries }) {
  const { EMOTIONS } = await emotions;
  const emotionByLabel = new Map(EMOTIONS.map((emotion) => [emotion.label, emotion]));
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 62, info: { Title: 'Аффекта' } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.once('error', reject);
    doc.once('end', () => resolve(Buffer.concat(chunks)));
    let bodyInk = colors.text;
    function fillBody(color) {
      bodyInk = color;
      return doc.fillColor(color);
    }

    doc.on('pageAdded', () => {
      paintPage(doc, 38);
      // PDFKit may be in the middle of wrapping a long entry or advice.
      doc.fillColor(bodyInk);
    });

    doc.registerFont('body', path.join(assets, 'onest', 'Onest.ttf'));
    doc.registerFont('brand', path.join(assets, 'montserrat', 'MontserratAlternates-Bold.ttf'));
    doc.registerFont('brand-t', path.join(assets, 'montserrat', 'Montserrat-Bold.ttf'));
    paintPage(doc, 38);
    writeHeader(doc, title);
    writeSummary(doc, period, entries, emotionByLabel);

    const { left, right, bottom } = doc.page.margins;
    if (!entries.length) doc.fillColor(colors.muted).fontSize(12).text('За этот период записей нет.', left);
    else {
      writeEmphasis(doc, 'Записи по дням', left, doc.y, 16);
      doc.y += 24;
    }

    let day;
    for (const entry of entries) {
      const newDay = entry.date !== day;
      const dayGap = newDay && day ? 8 : 0;
      const nextPage = doc.y + (newDay ? 110 + dayGap : 65) > doc.page.height - bottom;
      if (nextPage) doc.addPage();
      if (newDay || nextPage) {
        day = entry.date;
        if (!nextPage) doc.y += dayGap;
        writeDay(doc, day);
      } else {
        doc.moveTo(left, doc.y - 9).lineTo(doc.page.width - right, doc.y - 9).stroke(colors.border);
      }
      writeEntry(doc, entry, emotionByLabel.get(entry.emotion), fillBody);
    }
    doc.end();
  });
}

function renderExport(data, format) {
  return format === 'csv' ? renderCsv(data) : renderPdf(data);
}

module.exports = { renderExport };

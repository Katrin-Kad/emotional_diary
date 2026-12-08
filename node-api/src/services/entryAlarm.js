const phrases = require('../config/alarm.ru.json');

function normalizeAlarmText(text) {
  return text.toLowerCase().replaceAll('ё', 'е').replace(/\s+/gu, ' ').trim();
}

function normalizeClause(clause) {
  return normalizeAlarmText(clause.replaceAll(',', ' '));
}

const directRisk = new Set(phrases.map(normalizeClause));

function hasDirectRisk(text) {
  // Treat quoted material and indirect speech separately from standalone statements.
  const unquoted = text.replace(/«[^»]*(?:»|$)|“[^”]*(?:”|$)|"[^"]*(?:"|$)/gu, ' [\uFFFC] ');
  return unquoted.split(/[.!?;…]+/u).some((clause) => {
    const normalized = normalizeClause(clause);
    return directRisk.has(normalized)
      || (normalized.startsWith('сейчас ') && directRisk.has(normalized.slice('сейчас '.length)));
  });
}

module.exports = { normalizeAlarmText, hasDirectRisk };

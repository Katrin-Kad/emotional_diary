const { randomUUID } = require('node:crypto');
const db = require('../db');
const withDiaryExportLock = require('../db/withDiaryExportLock');
const { makeExport } = require('../services/diaryExportFiles');

const mimeTypes = {
  csv: 'text/csv; charset=utf-8',
  pdf: 'application/pdf',
};

function endpoint(handler) {
  return async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    try {
      return await handler(req, res);
    } catch {
      console.error('Diary export request failed');
      return res.status(500).json({ error: 'Не удалось подготовить выгрузку' });
    }
  };
}

function sendFile(res, format, file) {
  return res.set({
    'Content-Type': mimeTypes[format],
    'Content-Disposition': `attachment; filename="affecta-diary.${format}"`,
  }).send(file);
}

exports.create = endpoint(async (req, res) => {
  const { period, format } = req.body ?? {};
  if (!['week', 'month', 'quarter', 'all'].includes(period) || !['csv', 'pdf'].includes(format)) {
    return res.status(400).json({ error: 'Выбери период и формат выгрузки' });
  }
  if (period === 'week' || period === 'month') {
    const file = await makeExport(req.user.id, period, format, new Date());
    return file ? sendFile(res, format, file) : res.sendStatus(401);
  }

  const id = randomUUID();
  const { rowCount } = await withDiaryExportLock(req.user.id, (client) => client.query(
    `INSERT INTO diary_exports (id, user_id, period, format)
     SELECT $1, id, $3, $4 FROM users WHERE id = $2`,
    [id, req.user.id, period, format],
  ));
  return rowCount ? res.status(202).json({ id }) : res.sendStatus(401);
});

exports.list = endpoint(async (req, res) => {
  const { rows } = await db.query(
    `SELECT id, period, format, status, expires_at AS "expiresAt"
     FROM diary_exports WHERE user_id = $1 AND expires_at > NOW() ORDER BY created_at DESC, id`,
    [req.user.id],
  );
  return res.json(rows);
});

exports.download = endpoint(async (req, res) => {
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(req.params.id)) return res.sendStatus(404);
  const { rows: [job] } = await db.query(
    `SELECT format, file FROM diary_exports
     WHERE id = $1 AND user_id = $2 AND status = 'ready' AND expires_at > NOW()`,
    [req.params.id, req.user.id],
  );
  return job ? sendFile(res, job.format, job.file) : res.sendStatus(404);
});

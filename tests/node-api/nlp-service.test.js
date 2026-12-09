// Связь API с NLP. Проверяем передачу эмоций и оценок, а также обработку тайм-аута и недоступности модели.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createServer } = require('node:http');
const { performance } = require('node:perf_hooks');
const { test } = require('node:test');
const { requireApi } = require('./support');
const cookieParser = requireApi('cookie-parser');
const express = requireApi('express');
const jwt = requireApi('jsonwebtoken');
const request = requireApi('supertest');

test('emotion analysis passes through the model response and bounds outages', async (t) => {
  // Поднимаем подставной сервис, чтобы проверить успешный ответ, зависание и отключение.
  const scores = {
    грусть: 0.4,
    счастье: 0.2,
    нейтральный: 0.16,
    энтузиазм: 0.09,
    страх: 0.07,
    гнев: 0.05,
    отвращение: 0.03,
  };
  const payload = {
    emotion: 'грусть',
    score: 0.72,
    scores,
    top3: ['грусть', 'счастье', 'нейтральный'].map((emotion) => ({
      emotion,
      score: scores[emotion],
    })),
    model: 'test-model',
  };
  let stall = false;
  let redirect = false;
  let requestsReceived = 0;

  const upstream = createServer((req, res) => {
    requestsReceived += 1;
    req.resume();
    if (redirect && req.url === '/analyze') {
      res.writeHead(307, { Location: '/unexpected-destination' });
      res.end();
      return;
    }
    if (stall) return;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(payload));
  });
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');

  t.after(() => upstream.closeAllConnections());
  t.after(() => upstream.close());

  process.env.NO_PROXY = '127.0.0.1';
  process.env.NLP_SERVICE_URL = `http://127.0.0.1:${upstream.address().port}`;
  process.env.JWT_SECRET = 'test-secret';
  t.mock.method(console, 'error', () => {});

  const app = express();
  app.use(express.json(), cookieParser());
  app.use('/analyze-emotion', requireApi('./src/routes/analyzeEmotion'));
  const token = jwt.sign({ id: 1 }, process.env.JWT_SECRET);
  const analyze = () =>
    request(app)
      .post('/analyze-emotion')
      .set('Cookie', `token=${token}`)
      .send({ text: 'Синтетическая запись' })
      .timeout({ deadline: 10_000 });

  await t.test('passes through scores, ranked emotions, and model name', async () => {
    // API сохраняет формат ответа модели с оценками и тремя эмоциями с наибольшими оценками.
    await analyze().expect(200, payload);
    assert.equal(requestsReceived, 1);
  });

  await t.test('rejects a redirect without forwarding the diary text', async () => {
    // При перенаправлении запись не отправляется по новому адресу.
    redirect = true;
    await analyze().expect(503, { error: 'NLP service unavailable' });

    assert.equal(requestsReceived, 2);
    redirect = false;
  });

  const expectUnavailable = async () => {
    const started = performance.now();
    await analyze().expect(503, { error: 'NLP service unavailable' });
    t.diagnostic(`NLP unavailable response in ${Math.round(performance.now() - started)} ms`);
  };

  await t.test(
    'returns 503 within ten seconds when NLP accepts but never answers',
    async () => {
      // Если соединение открыто, а ответа нет, API возвращает 503 в пределах десяти секунд.
      stall = true;
      await expectUnavailable();
      assert.equal(requestsReceived, 3);
    },
  );

  await new Promise((resolve) => {
    upstream.close(resolve);
    upstream.closeAllConnections();
  });

  await t.test('returns 503 within ten seconds when NLP is off', async () => {
    // Выключенная модель также приводит к 503 в пределах десяти секунд.
    await expectUnavailable();
  });
});

const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./swagger');

const app = express();
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);

const secureCookies = process.env.COOKIE_SECURE === 'true';
app.use(helmet({
  strictTransportSecurity: secureCookies,
  contentSecurityPolicy: {
    directives: { upgradeInsecureRequests: secureCookies ? [] : null },
  },
}));

const rateLimitOptions = {
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Слишком много запросов. Попробуй позже.' },
};
app.use('/auth', rateLimit({ ...rateLimitOptions, windowMs: 15 * 60 * 1000, limit: 10 }));
app.use('/analyze-emotion', rateLimit({ ...rateLimitOptions, windowMs: 60 * 1000, limit: 30 }));

app.use(express.json({ limit: '20kb' }));
app.use((err, req, res, next) => {
  const { status } = err;
  const clientError = Number.isInteger(status) && status >= 400 && status < 500;
  console.error('Failed to parse JSON request');
  res.status(clientError ? status : 500).json({
    error: clientError ? 'Invalid request body' : 'Server error',
  });
});
app.use(cookieParser());

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use('/auth', require('./routes/auth'));
app.use('/me', require('./routes/me'));
app.use('/feedback', require('./routes/feedback'));
app.use('/try', require('./routes/try'));
app.use('/entries', require('./routes/entries'));
app.use('/advice', require('./routes/advice'));
app.use('/tags', require('./routes/tags'));
app.use('/recommendation', require('./routes/recommendation'));
app.use('/ui-reaction', require('./routes/uiReaction'));
app.use('/analyze-emotion', require('./routes/analyzeEmotion'));
app.use('/stats', require('./routes/stats'));
app.use('/strategies', require('./routes/strategies'));

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

module.exports = app;

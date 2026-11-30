const express = require('express');
const cookieParser = require('cookie-parser');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./swagger');

const app = express();
app.use(express.json());
app.use(cookieParser());

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use('/auth', require('./routes/auth'));
app.use('/entries', require('./routes/entries'));
app.use('/tags', require('./routes/tags'));
app.use('/recommendation', require('./routes/recommendation'));
app.use('/ui-reaction', require('./routes/uiReaction'));
app.use('/analyze-emotion', require('./routes/analyzeEmotion'));
app.use('/stats', require('./routes/stats'));
app.use('/strategies', require('./routes/strategies'));

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

module.exports = app;

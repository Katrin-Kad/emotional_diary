// Общая точка входа для исходников и зависимостей API без установки пакетов в папку тестов.
const { createRequire } = require('node:module');
const { join } = require('node:path');

const apiDirectory = join(__dirname, '../../node-api');
const requireApi = createRequire(join(apiDirectory, 'package.json'));

module.exports = { apiDirectory, requireApi };

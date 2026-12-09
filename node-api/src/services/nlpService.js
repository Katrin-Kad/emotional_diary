const axios = require('axios');

const NLP_URL = process.env.NLP_SERVICE_URL || 'http://localhost:8000';
const NLP_DEADLINE_MS = 9_500;

exports.analyzeEmotion = async (text) => {
  try {
    const response = await axios.post(`${NLP_URL}/analyze`, { text }, {
      signal: AbortSignal.timeout(NLP_DEADLINE_MS),
      proxy: false,
      maxRedirects: 0,
    });
    return response.data;
  } catch {
    throw new Error('NLP service unavailable');
  }
};

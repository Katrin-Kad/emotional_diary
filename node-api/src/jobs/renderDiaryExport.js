const { parentPort, workerData } = require('node:worker_threads');
const { renderExport } = require('../services/diaryExportRenderer');

async function run() {
  try {
    const file = await renderExport(workerData.data, workerData.format);
    parentPort.postMessage(file);
  } catch {
    // Surface a generic error to the queue without passing any diary content across.
    parentPort.postMessage(null);
  }
}

void run();

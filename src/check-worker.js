const { parentPort } = require('node:worker_threads');
const { diagnose } = require('./checker');
parentPort.on('message', ({ id, text }) => {
  try {
    parentPort.postMessage({ id, result: diagnose(text) });
  } catch (error) {
    parentPort.postMessage({ id, result: { offset: 0, message: 'Checker could not finish: ' + error.message } });
  }
});

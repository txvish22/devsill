const { Worker } = require('node:worker_threads');
const { join } = require('node:path');
const workload = JSON.stringify(Array.from({ length: 5000 }, (_, id) => ({ id, active: true })));

async function measure() {
  const trials = [];
  for (let i = 0; i < 12; i++) {
    const start = performance.now();
    await new Promise((resolve, reject) => {
      const worker = new Worker(join(__dirname, '../dist/worker.js'), { workerData: { kind: 'data', action: 'json', input: workload } });
      worker.once('message', message => {
        void worker.terminate();
        if (typeof message.result !== 'string') reject(new Error('Benchmark input failed to format.'));
        else resolve();
      });
      worker.once('error', reject);
    });
    trials.push(performance.now() - start);
  }
  trials.sort((a, b) => a - b);
  console.log(JSON.stringify({ node: process.version, platform: process.platform, trials: trials.length, inputBytes: Buffer.byteLength(workload), medianMs: (trials[5] + trials[6]) / 2, p95Ms: trials[Math.ceil(trials.length * .95) - 1] }, null, 2));
}
measure().catch(error => { console.error(error); process.exitCode = 1; });

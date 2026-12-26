import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const file = fileURLToPath(new URL('./flow/scenarios.mjs', import.meta.url));
const names = JSON.parse(spawnSync(process.execPath, ['-e', `import(${JSON.stringify(file)}).then(m=>process.stdout.write(JSON.stringify(m.names)))`], { encoding: 'utf8' }).stdout);
for (const n of names) test(`流程：${n}`, () => {
  const r = spawnSync(process.execPath, [file, n], { encoding: 'utf8', timeout: 30_000 });
  assert.equal(r.status, 0, r.stderr.slice(0, 600));
});

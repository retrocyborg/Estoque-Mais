import assert from 'node:assert/strict';
import { unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { loadLocalEnvironment } from '../src/env.js';

test('loads local environment values without overriding the process environment', async () => {
  const suffix = randomUUID().replaceAll('-', '').toUpperCase();
  const loadedName = `ESTOQUE_FILE_TEST_${suffix}`;
  const overrideName = `ESTOQUE_PROCESS_TEST_${suffix}`;
  const envFile = join(tmpdir(), `estoque-${randomUUID()}.env`);
  const originalLoaded = process.env[loadedName];
  const originalOverride = process.env[overrideName];
  delete process.env[loadedName];
  process.env[overrideName] = 'process-value';

  try {
    await writeFile(
      envFile,
      `${loadedName}=file-value\n${overrideName}=file-value\n`,
      { flag: 'wx' },
    );
    loadLocalEnvironment(envFile);
    assert.equal(process.env[loadedName], 'file-value');
    assert.equal(process.env[overrideName], 'process-value');
  } finally {
    if (originalLoaded === undefined) delete process.env[loadedName];
    else process.env[loadedName] = originalLoaded;
    if (originalOverride === undefined) delete process.env[overrideName];
    else process.env[overrideName] = originalOverride;
    await unlink(envFile).catch(() => undefined);
  }
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const StorageService = require('../src/services/storage/StorageService');

test('storage generates a safe filename and completes stream writes', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'openmusic-storage-'));
  try {
    const svc = new StorageService(folder);
    const filename = await svc.writeFile(Readable.from('example'), {
      filename: '../../outside.html',
      headers: { 'content-type': 'image/png' },
    });
    assert.match(filename, /^[a-f0-9-]+\.png$/);
    assert.equal(await readFile(join(folder, filename), 'utf8'), 'example');
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

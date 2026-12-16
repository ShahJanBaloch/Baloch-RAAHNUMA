const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { Readable } = require('node:stream');
const test = require('node:test');
const { createPrivateDocumentStorage } = require('../src/services/privateDocumentStorage');

async function streamBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

test('filesystem storage writes, reads, and removes local files', async () => {
  const storageRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'raahnumah-documents-'));
  const storage = createPrivateDocumentStorage({
    storageRoot,
    environment: {},
  });
  const contents = Buffer.from('local test document');

  try {
    const key = await storage.write('42/test.pdf', contents, 'application/pdf');
    const stored = await storage.open(key);

    assert.equal(storage.backend, 'filesystem');
    assert.deepEqual(await streamBuffer(stored.stream), contents);
    await storage.remove(key);
    assert.equal(await storage.open(key), null);
  } finally {
    await fs.rm(storageRoot, { recursive: true, force: true });
  }
});

test('Vercel storage uses private access for upload and download', async () => {
  const contents = Buffer.from('private test document');
  const stored = new Map();
  const calls = [];
  const storage = createPrivateDocumentStorage({
    environment: {
      VERCEL: '1',
      VERCEL_OIDC_TOKEN: 'test-oidc-token',
      BLOB_STORE_ID: 'test-store',
    },
    blobClient: {
      async put(pathname, body, options) {
        calls.push(['put', pathname, options]);
        stored.set(pathname, { contents: Buffer.from(body), contentType: options.contentType });
        return { pathname };
      },
      async get(pathname, options) {
        calls.push(['get', pathname, options]);
        const blob = stored.get(pathname);
        if (!blob) return null;
        return {
          statusCode: 200,
          stream: Readable.toWeb(Readable.from([blob.contents])),
          blob: { contentType: blob.contentType },
        };
      },
      async del(pathname) {
        calls.push(['del', pathname]);
        stored.delete(pathname);
      },
    },
  });

  const key = await storage.write('42/test.jpg', contents, 'image/jpeg');
  const file = await storage.open(key);

  assert.equal(storage.backend, 'vercel-blob');
  assert.deepEqual(await streamBuffer(file.stream), contents);
  assert.equal(file.contentType, 'image/jpeg');
  assert.deepEqual(calls[0], ['put', '42/test.jpg', {
    access: 'private',
    addRandomSuffix: false,
    contentType: 'image/jpeg',
  }]);
  assert.deepEqual(calls[1], ['get', '42/test.jpg', { access: 'private', useCache: false }]);

  await storage.remove(key);
  assert.deepEqual(calls[2], ['del', '42/test.jpg']);
  assert.equal(stored.has(key), false);
});

test('Vercel storage reports a clear error if the private store is not configured', async () => {
  const storage = createPrivateDocumentStorage({
    environment: { VERCEL: '1' },
    blobClient: {
      put() {
        assert.fail('Blob client should not run without credentials');
      },
    },
  });

  await assert.rejects(
    storage.write('42/test.pdf', Buffer.from('document'), 'application/pdf'),
    error => error.statusCode === 503 && error.code === 'DOCUMENT_STORAGE_UNAVAILABLE',
  );
});

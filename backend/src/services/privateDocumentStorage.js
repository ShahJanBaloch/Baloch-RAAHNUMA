const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');
const { Readable } = require('node:stream');
const { put, get, del } = require('@vercel/blob');
const ApiError = require('../utils/ApiError');

const isVercelRuntime = environment => ['1', 'true'].includes(String(environment.VERCEL || '').toLowerCase());
const hasBlobCredentials = environment =>
  Boolean(environment.BLOB_READ_WRITE_TOKEN || (environment.BLOB_STORE_ID && environment.VERCEL_OIDC_TOKEN));

function createPrivateDocumentStorage({
  storageRoot = path.resolve(__dirname, '../../storage/documents'),
  environment = process.env,
  blobClient = { put, get, del },
} = {}) {
  const useBlob = isVercelRuntime(environment) || hasBlobCredentials(environment);
  const root = path.resolve(storageRoot);

  function ensureConfigured() {
    if (useBlob && !hasBlobCredentials(environment)) {
      throw new ApiError(
        503,
        'Private document storage is not configured for this deployment.',
        'DOCUMENT_STORAGE_UNAVAILABLE',
      );
    }
  }

  function localPath(storageKey) {
    const resolved = path.resolve(root, storageKey);
    if (!resolved.startsWith(root + path.sep)) {
      throw ApiError.forbidden('Invalid document reference.', 'INVALID_STORAGE_KEY');
    }
    return resolved;
  }

  return {
    backend: useBlob ? 'vercel-blob' : 'filesystem',

    async write(storageKey, buffer, contentType) {
      ensureConfigured();
      if (useBlob) {
        const blob = await blobClient.put(storageKey, buffer, {
          access: 'private',
          addRandomSuffix: false,
          contentType,
        });
        return blob.pathname;
      }

      const target = localPath(storageKey);
      await fsPromises.mkdir(path.dirname(target), { recursive: true });
      await fsPromises.writeFile(target, buffer);
      return storageKey;
    },

    async open(storageKey) {
      ensureConfigured();
      if (useBlob) {
        const result = await blobClient.get(storageKey, { access: 'private', useCache: false });
        if (!result || result.statusCode !== 200 || !result.stream) return null;
        return {
          stream: Readable.fromWeb(result.stream),
          contentType: result.blob.contentType,
        };
      }

      const target = localPath(storageKey);
      if (!fs.existsSync(target)) return null;
      return { stream: fs.createReadStream(target) };
    },

    async remove(storageKey) {
      ensureConfigured();
      if (useBlob) {
        await blobClient.del(storageKey);
        return;
      }
      await fsPromises.unlink(localPath(storageKey));
    },
  };
}

module.exports = { createPrivateDocumentStorage };

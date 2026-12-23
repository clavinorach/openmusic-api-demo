const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { pipeline } = require('node:stream/promises');

const extensions = {
  'image/apng': 'png', 'image/avif': 'avif', 'image/gif': 'gif',
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
};

class StorageService {
  constructor(folder) {
    this._folder = folder;
    fs.mkdirSync(folder, { recursive: true });
  }

  async writeFile(file, meta) {
    const extension = extensions[meta.headers['content-type']];
    if (!extension) throw new Error('Unsupported image format');
    // Ignore the caller-controlled filename, including any directory or extension.
    const filename = randomUUID() + '.' + extension;
    await pipeline(file, fs.createWriteStream(path.join(this._folder, filename), { flags: 'wx' }));
    return filename;
  }
}

module.exports = StorageService;

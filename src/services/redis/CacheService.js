const redis = require('redis');

class CacheService {
  constructor() {
    const options = process.env.REDIS_URL
      ? { url: process.env.REDIS_URL }
      : { socket: { host: process.env.REDIS_SERVER || '127.0.0.1' } };
    this._client = redis.createClient(options);
    this._client.on('error', () => console.error('Redis connection error'));
  }

  async ready() {
    if (!this._client.isOpen) await this._client.connect();
  }

  async set(key, value, expirationInSecond = 3600) {
    await this.ready();
    await this._client.set(key, value, { EX: expirationInSecond });
  }

  async get(key) {
    await this.ready();
    const result = await this._client.get(key);
    if (result === null) throw new Error('Cache entry not found');
    return result;
  }

  async delete(key) {
    await this.ready();
    return this._client.del(key);
  }

  async close() {
    if (this._client.isOpen) await this._client.quit();
  }
}

module.exports = CacheService;

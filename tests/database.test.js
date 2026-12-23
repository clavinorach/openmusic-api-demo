const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { createServer } = require('../src/server');

test('catalogue, authentication, playlists, likes and export contract', { skip: process.env.RUN_DB_TESTS !== '1' }, async () => {
  assert.ok(process.env.PGDATABASE?.endsWith('_test'), 'Use a dedicated database ending with _test');
  process.env.ACCESS_TOKEN_KEY = randomBytes(32).toString('hex');
  process.env.REFRESH_TOKEN_KEY = randomBytes(32).toString('hex');
  process.env.PORT = '0';
  const cache = new Map();
  const messages = [];
  const server = await createServer({
    cacheService: {
      async get(key) { if (!cache.has(key)) throw new Error('cache miss'); return cache.get(key); },
      async set(key, value) { cache.set(key, value); },
      async delete(key) { cache.delete(key); },
    },
    producerService: { async sendMessage(queue, value) { messages.push({ queue, value }); } },
  });
  const req = (method, url, payload, token) => server.inject({
    method, url, ...(payload === undefined ? {} : { payload }),
    ...(token ? { headers: { Authorization: 'Bearer ' + token } } : {}),
  });
  async function status(method, path, expected, payload, token) {
    const r = await req(method, path, payload, token);
    assert.equal(r.statusCode, expected, method + ' ' + path + ': ' + JSON.stringify(r.result));
    return r.result;
  }
  try {
    const album = (await status('POST', '/albums', 201, { name: 'Synthetic album', year: 2025 })).data.albumId;
    assert.equal((await status('GET', '/albums/' + album, 200)).data.album.name, 'Synthetic album');
    const song = (await status('POST', '/songs', 201, { title: 'Synthetic tune', performer: 'Sample artist', genre: 'Test', year: 2025, albumId: album })).data.songId;
    assert.equal((await status('GET', '/songs/' + song, 200)).data.song.albumId, album);
    assert.ok((await status('GET', '/songs?title=tune', 200)).data.songs.some(x => x.id === song));
    await status('PUT', '/songs/' + song, 200, { title: 'Updated tune', performer: 'Sample artist', genre: 'Test', year: 2025, albumId: album });
    assert.equal((await status('GET', '/songs/' + song, 200)).data.song.title, 'Updated tune');
    await status('POST', '/albums', 400, { name: '' });
    await status('GET', '/albums/unknown', 404);
    await status('GET', '/playlists', 401);

    const username = 'demo-' + randomBytes(5).toString('hex');
    const pw = randomBytes(16).toString('hex');
    const user = (await status('POST', '/users', 201, { username, password: pw, fullname: 'Fictional User' })).data.userId;
    assert.equal((await status('GET', '/users/' + user, 200)).data.user.username, username);
    const tokens = (await status('POST', '/authentications', 201, { username, password: pw })).data;
    const access = tokens.accessToken;
    await status('POST', '/albums/' + album + '/likes', 201, undefined, access);
    assert.equal((await status('GET', '/albums/' + album + '/likes', 200)).data.likes, 1);
    assert.equal((await status('GET', '/albums/' + album + '/likes', 200)).data.likes, 1);
    await status('DELETE', '/albums/' + album + '/likes', 200, undefined, access);
    assert.equal((await status('GET', '/albums/' + album + '/likes', 200)).data.likes, 0);
    const playlist = (await status('POST', '/playlists', 201, { name: 'Synthetic playlist' }, access)).data.playlistId;
    await status('POST', '/playlists/' + playlist + '/songs', 201, { songId: song }, access);
    assert.ok((await status('GET', '/playlists/' + playlist + '/songs', 200, undefined, access)).data.playlist.songs.some(x => x.id === song));
    await status('GET', '/playlists/' + playlist + '/activities', 200, undefined, access);
    await status('POST', '/export/playlists/' + playlist, 201, { targetEmail: 'sample@example.com' }, access);
    assert.equal(messages[0].queue, 'export:playlists');
    assert.equal(JSON.parse(messages[0].value).playlistId, playlist);
    await status('DELETE', '/playlists/' + playlist + '/songs', 200, { songId: song }, access);
    await status('DELETE', '/playlists/' + playlist, 200, undefined, access);
    await status('PUT', '/authentications', 200, { refreshToken: tokens.refreshToken });
    await status('DELETE', '/authentications', 200, { refreshToken: tokens.refreshToken });
    await status('DELETE', '/songs/' + song, 200);
    await status('DELETE', '/albums/' + album, 200);
  } finally {
    await server.stop();
  }
});

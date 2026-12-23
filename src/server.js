require('dotenv').config();
const path = require('path');

const Hapi = require('@hapi/hapi');
const ClientError = require('./exceptions/ClientError');
const Jwt = require('@hapi/jwt');
const inert = require('@hapi/inert');

// Album
const albums = require('./api/albums');
const AlbumService = require('./services/postgres/AlbumService');
const AlbumValidator = require ('./validator/albums');

// Song
const songs = require('./api/songs');
const SongsService = require('./services/postgres/SongsService');
const SongsValidator = require ('./validator/songs');

// Users
const users = require('./api/users');
const UsersService = require('./services/postgres/UsersService');
const UsersValidator = require ('./validator/users');

// Authentications
const authentications = require('./api/authentications');
const AuthenticationsService = require('./services/postgres/AuthenticationsService');
const TokenManager = require('./tokenize/TokenManager');
const AuthenticationsValidator = require('./validator/authentications');

// Playlist
const playlist = require('./api/playlists');
const PlaylistService = require('./services/postgres/PlaylistsServices');
const PlaylistValidator = require('./validator/playlists');

// Playlist Songs
const playlistSongs = require('./api/playlistSongs');
const PlaylistSongsService = require('./services/postgres/PlaylistSongsService');
const PlaylistSongsValidator = require('./validator/playlistsSongs');

// playlist songs activities
const playlistSongActivities = require('./api/playlistSongActivities');
const PlaylistSongsActivitiesService = require('./services/postgres/PlaylistSongsActivitiesService');

// Collaborations
const collaborations = require('./api/collaborations');
const CollaborationsService = require('./services/postgres/CollaborationsService');
const CollaborationsValidator = require('./validator/collaborations');

// Exports
const _exports = require('./api/exports');
const ProducerService = require('./services/rabbitmq/ProducerService');
const ExportsValidator = require('./validator/exports');

// Uploads
const uploads = require('./api/uploads');
const StorageService = require('./services/storage/StorageService');
const UploadsValidator = require('./validator/uploads');

// User Album Like
const userAlbumLikes = require('./api/userAlbumLikes');
const UserAlbumLikesService = require('./services/postgres/UserAlbumLikesService');
const CacheService = require('./services/redis/CacheService');


const createServer = async ({ cacheService = new CacheService(), producerService = ProducerService } = {}) => {
    for (const name of ['ACCESS_TOKEN_KEY', 'REFRESH_TOKEN_KEY']) {
      const key = process.env[name];
      if (!key || key.length < 32 || key.startsWith('replace_')) throw new Error(name + ' must be a new random secret (32+ characters)');
    }
    if (process.env.ACCESS_TOKEN_KEY === process.env.REFRESH_TOKEN_KEY) throw new Error('Use different JWT keys');
    const tokenAge = Number(process.env.ACCESS_TOKEN_AGE || 1800);
    if (!Number.isInteger(tokenAge) || tokenAge <= 0) throw new Error('ACCESS_TOKEN_AGE must be a positive integer');
    const albumService = new AlbumService();
    const songsService = new SongsService();
    const usersService = new UsersService();
    const authenticationsService = new AuthenticationsService();
    const collaborationsService = new CollaborationsService();
    const playlistService = new PlaylistService(collaborationsService);
    const playlistSongService = new PlaylistSongsService();
    const playlistSongsActivitiesService = new PlaylistSongsActivitiesService();
    const storageService = new StorageService(path.resolve(__dirname, 'api/uploads/file/images'));

    const userAlbumLikesService = new UserAlbumLikesService(cacheService);

    const server = Hapi.server({
      port: Number(process.env.PORT ?? 5000),
      host: process.env.HOST || '127.0.0.1',
      routes: {
        cors: {
          origin: ['*'],
        },
      },
    });

    // registrasi plugin eksternal
    await server.register([
      {
        plugin: Jwt,
      },
      {
        plugin: inert,
      }
    ]);

    // mendefinisikan strategy autentikasi jwt

    server.auth.strategy('openmusic_jwt', 'jwt', {
        keys: process.env.ACCESS_TOKEN_KEY,
        verify: {
          aud: false,
          iss: false,
          sub: false,
          maxAgeSec: tokenAge,
        },
        validate: (artifacts) => ({
          isValid: true,
          credentials: {
            id: artifacts.decoded.payload.id,
          },
        }),
    });
    await server.register([
        {
            plugin : albums,
            options: {
                service: albumService,
                storageService,
                validator: AlbumValidator,
            },
        },
        {
            plugin : songs,
            options: {
                service: songsService,
                validator: SongsValidator,
            },
        },
        {
          plugin : users,
          options: {
            service: usersService,
            validator: UsersValidator,
          },
        },
        {
          plugin: authentications,
          options: {
            authenticationsService,
            usersService,
            tokenManager: TokenManager,
            validator: AuthenticationsValidator,
          },
        },
        {
          plugin: collaborations,
          options:{
            collaborationsService,
            playlistService,
            usersService,
            validator: CollaborationsValidator,
          },
        },

        {
          plugin: playlist,
          options: {
            service: playlistService,
            validator: PlaylistValidator,
          },
        },
        {
          plugin: playlistSongs,
          options: {
            playlistService,
            songsService,
            playlistSongService,
            playlistSongsActivitiesService,
            validator: PlaylistSongsValidator,
          },
        },
        {
          plugin: playlistSongActivities,
          options: {
            playlistService,
            playlistSongsActivitiesService,
          },
        },
        {
          plugin: _exports,
          options: {
            producerService,
            playlistService,
            validator: ExportsValidator
          }
        },
        {
          plugin: uploads,
          options: {
            storageService,
            albumService,
            validator: UploadsValidator,
          }
        },
        {
          plugin: userAlbumLikes,
          options: {
            userAlbumLikesService,
            albumService,
          }
        },

    ]);

    server.ext('onPreResponse', (request, h) => {
      // mendapatkan konteks response dari request
      const { response } = request;

      if (response instanceof Error) {

        // penanganan client error secara internal.
        if (response instanceof ClientError) {
          const newResponse = h.response({
            status: 'fail',
            message: response.message,
          });
          newResponse.code(response.statusCode);
          return newResponse;
        }

        // mempertahankan penanganan client error oleh hapi secara native.
        if (!response.isServer) {
          return h.continue;
        }

        // penanganan server error sesuai kebutuhan
        console.error(response.message)
        const newResponse = h.response({
          status: 'error',
          message: 'terjadi kegagalan pada server kami',
        });
        newResponse.code(500);
        return newResponse;
      }

      // jika bukan error, lanjutkan dengan response sebelumnya (tanpa terintervensi)
      return h.continue;
    });

    server.ext('onPostStop', async () => {
      const services = [albumService, songsService, usersService, authenticationsService, collaborationsService, playlistService, playlistSongService, playlistSongsActivitiesService, userAlbumLikesService];
      await Promise.all(services.map(service => service._pool.end()));
      if (cacheService.close) await cacheService.close();
    });
    await server.initialize();
    return server;
  };

  const start = async () => {
    const server = await createServer();
    await server.start();
    console.log(`Server berjalan pada ${server.info.uri}`);


  };

  if (require.main === module) start().catch(error => { console.error(error.message); process.exitCode = 1; });
  module.exports = { createServer };

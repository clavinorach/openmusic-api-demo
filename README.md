# OpenMusic API

A REST API for a music catalogue and collaborative playlists, developed in the Dicoding Fundamental Back-End Application course. Hapi handles requests, PostgreSQL stores music and user records, Redis caches album-like counts, and RabbitMQ queues export requests.

Users can browse and search songs, manage albums, sign in using JWTs, create playlists, grant collaborators access, view playlist activity, upload album covers and like albums. The server publishes playlist export requests to a queue; an email consumer is not included in this repository.

## Run locally

Requires Node.js 20+, PostgreSQL, Redis and RabbitMQ. Create an empty PostgreSQL database and run the other two services locally. Copy .env.example to .env; fill in the database credentials, and generate **two different new random JWT keys** (at least 32 characters each). Configure the Redis URL and RabbitMQ address as needed. Do not commit .env.

```bash
npm ci
npm run migrate -- up
npm start
```

The default server address is http://127.0.0.1:5000.

### Main routes

| Routes | Features |
| --- | --- |
| /albums, /songs | Catalogue management and search |
| /users, /authentications | Registration, access and refresh tokens |
| /playlists, /playlists/{id}/songs | User playlists and tracks |
| /collaborations | Sharing playlists |
| /playlists/{id}/activities | Playlist activity history |
| /albums/{id}/covers, /albums/{id}/likes | Local cover upload and likes |
| /export/playlists/{playlistId} | Queue an export for a separate consumer |

Authenticated routes expect an Authorization: Bearer access-token header.

## Tests

Run npm test for local storage tests. For PostgreSQL-backed integration tests, use a fresh database ending in _test (for example music_test), apply the migrations and set RUN_DB_TESTS=1. Run npm test again. The suite exercises catalogue CRUD and search, registration and JWT authentication, playlists and activity, likes and export-message behavior. Cache and queue operations are replaced by test doubles so the suite never sends email or contacts external services.

The public copy excludes historical local configuration, database credentials, private keys and uploaded files. This is an educational application, not production-hardened; for deployment, add appropriate access controls for catalogue writes and uploads, and review the storage and service configuration.

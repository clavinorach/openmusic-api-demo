const SongModel = ({
    id,
    title,
    year,
    genre,
    performer,
    duration,
    albumId
}) => ({
    id,
    title,
    year,
    genre,
    performer,
    duration,
    albumId,
});

const AlbumModel = ({
    id,
    name,
    year,
    songs,
    cover,
}) => ({
    id,
    name,
    year,
    songs,
    coverUrl: cover,
});

module.exports = { SongModel, AlbumModel};

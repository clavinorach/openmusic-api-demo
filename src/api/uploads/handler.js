class UploadsHandler {
    constructor(storageService, albumService, validator) {
        this._storageService = storageService;
        this._albumService = albumService;
        this._validator = validator;

        this._postUploadAlbumCoverHandler = this.postUploadAlbumCoverHandler.bind(this);
    }

    async postUploadAlbumCoverHandler(request, h) {
        const { id: albumId } = request.params;
        const { cover } = request.payload || {};
        if (!cover || !cover.hapi) { return h.response({ status: 'fail', message: 'Cover is required' }).code(400); }
        this._validator.validateImageHeaders(cover.hapi.headers);

        await this._albumService.verifyExistAlbum(albumId);
        const filename = await this._storageService.writeFile(cover, cover.hapi);
        const coverUrl = request.server.info.uri + '/upload/images/' + filename;
        await this._albumService.updateAlbumCover(albumId, coverUrl);

        const response = h.response({
            status: 'success',
            message: 'Sampul berhasil disimpan',
            data: {
                fileLocation: coverUrl,
            }
        });
        response.code(201);
        return response;

    }
}

module.exports = UploadsHandler;

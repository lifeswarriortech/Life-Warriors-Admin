'use strict';

const { v2: cloudinary } = require('cloudinary');
const env = require('./env');

if (env.cloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

function ensureConfigured() {
  if (!env.cloudinaryConfigured) {
    const err = new Error(
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
    err.statusCode = 503;
    throw err;
  }
}

/**
 * Streams an in-memory Buffer to Cloudinary without writing temporary files to disk.
 * Assets uploaded under the corporate archive are never deleted by the application.
 */
function uploadBuffer(buffer, { folder = 'documents', publicId, resourceType = 'auto', format, originalFilename } = {}) {
  ensureConfigured();

  const targetFolder = `${env.CLOUDINARY_ROOT_FOLDER}/${folder}`.replace(/\/+/g, '/');

  return new Promise((resolve, reject) => {
    const options = {
      folder: targetFolder,
      resource_type: resourceType,
      use_filename: true,
      unique_filename: true,
      overwrite: false,
      type: 'upload',
    };

    if (publicId) options.public_id = publicId;
    if (format) options.format = format;
    if (originalFilename) {
      options.context = { original_filename: originalFilename.slice(0, 120) };
    }

    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      return resolve({
        url: result.secure_url,
        publicId: result.public_id,
        resourceType: result.resource_type,
        format: result.format || format || '',
        bytes: result.bytes || buffer.length,
        version: result.version,
      });
    });

    stream.end(buffer);
  });
}

module.exports = {
  cloudinary,
  isConfigured: env.cloudinaryConfigured,
  uploadBuffer,
};

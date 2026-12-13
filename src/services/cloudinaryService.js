import cloudinary from '../config/cloudinary.js';
import ApiError from '../utils/ApiError.js';

/**
 * Uploads a buffer (from Multer memory storage) to Cloudinary using an
 * upload_stream, avoiding temp files on disk.
 */
const uploadBuffer = (buffer, folder = 'ecommerce') =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error) return reject(ApiError.internal('Image upload failed.'));
        return resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(buffer);
  });

const uploadMultiple = async (files = [], folder = 'ecommerce') => {
  const uploads = files.map((file) => uploadBuffer(file.buffer, folder));
  return Promise.all(uploads);
};

// Non-image files (resumes, etc.) must upload as `raw`, not `image` —
// Cloudinary otherwise rejects or mis-processes them.
const uploadRawBuffer = (buffer, folder = 'ecommerce') =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'raw' },
      (error, result) => {
        if (error) return reject(ApiError.internal('File upload failed.'));
        return resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(buffer);
  });

const deleteImage = async (publicId) => {
  if (!publicId) return null;
  try {
    return await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    // Non-fatal — log-worthy but shouldn't block the main operation
    return null;
  }
};

const deleteRaw = async (publicId) => {
  if (!publicId) return null;
  try {
    return await cloudinary.uploader.destroy(publicId, { resource_type: 'raw' });
  } catch (err) {
    return null;
  }
};

const deleteMultiple = async (publicIds = []) => {
  const validIds = publicIds.filter(Boolean);
  if (!validIds.length) return null;
  return Promise.all(validIds.map((id) => deleteImage(id)));
};

export { uploadBuffer, uploadRawBuffer, uploadMultiple, deleteImage, deleteRaw, deleteMultiple };

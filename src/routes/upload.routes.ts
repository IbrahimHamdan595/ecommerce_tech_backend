import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import uploadController from '../controllers/upload.controller';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { BadRequestError } from '../middleware/error';

const router = Router();

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed.'));
    }
  },
});

// GET /upload/url - Get direct upload URL from Cloudflare
router.get(
  '/url',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await uploadController.getUploadUrl();
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// POST /upload/image - Upload image to Cloudflare Images
router.post(
  '/image',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  upload.single('file'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new BadRequestError('No file uploaded');
      }

      const result = await uploadController.uploadImage(
        req.file.buffer,
        req.file.originalname
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /upload/image - Delete image from Cloudflare
router.delete(
  '/image',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { imageId } = req.body;

      if (!imageId) {
        throw new BadRequestError('Image ID is required');
      }

      const result = await uploadController.deleteImage(imageId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// GET /upload/variants/:imageId - Get image variants
router.get(
  '/variants/:imageId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const variants = uploadController.getImageVariant(req.params.imageId);
      res.json(variants);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
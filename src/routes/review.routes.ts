import { Router, Request, Response, NextFunction } from 'express';
import { body, param, validationResult } from 'express-validator';
import reviewController from '../controllers/review.controller';
import { authenticate, AuthRequest } from '../middleware/auth';
import { BadRequestError } from '../middleware/error';

const router = Router();

const validateRequest = (req: Request, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new BadRequestError(errors.array()[0].msg);
  }
  next();
};

// GET /reviews - Get all reviews (Admin)
router.get(
  '/',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const isApproved = req.query.isApproved === 'true' ? true : req.query.isApproved === 'false' ? false : undefined;
      const result = await reviewController.getAllReviews(page, limit, isApproved);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// GET /reviews/:id - Get single review
router.get(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // This would be implemented similarly
      res.status(501).json({ message: 'Not implemented' });
    } catch (error) {
      next(error);
    }
  }
);

// POST /reviews/:productId - Add review to product
router.post(
  '/:productId',
  authenticate,
  [
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
    body('title').optional().isString(),
    body('content').optional().isString(),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const review = await reviewController.createReview(
        req.user!.userId,
        req.params.productId,
        req.body.rating,
        req.body.title,
        req.body.content
      );
      res.status(201).json(review);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /reviews/:id - Update own review
router.put(
  '/:id',
  authenticate,
  [
    body('rating').optional().isInt({ min: 1, max: 5 }),
    body('title').optional().isString(),
    body('content').optional().isString(),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const review = await reviewController.updateReview(
        req.params.id,
        req.user!.userId,
        req.body.rating,
        req.body.title,
        req.body.content
      );
      res.json(review);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /reviews/:id - Delete own review
router.delete(
  '/:id',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await reviewController.deleteReview(req.params.id, req.user!.userId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// POST /reviews/:id/helpful - Mark review as helpful
router.post(
  '/:id/helpful',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await reviewController.markHelpful(req.params.id);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
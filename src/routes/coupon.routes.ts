import { Router, Request, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import couponController from '../controllers/coupon.controller';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { BadRequestError } from '../middleware/error';

const router = Router();

const validateRequest = (req: Request, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new BadRequestError(errors.array()[0].msg);
  }
  next();
};

// GET /coupons - Get all active coupons
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const coupons = await couponController.getAllActive();
    res.json(coupons);
  } catch (error) {
    next(error);
  }
});

// GET /coupons/all - Get all coupons (Admin)
router.get(
  '/all',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const result = await couponController.getAll(page, limit);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// GET /coupons/:code - Validate coupon
router.get(
  '/:code',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orderTotal = req.query.orderTotal ? parseFloat(req.query.orderTotal as string) : 0;
      const result = await couponController.validateCoupon(req.params.code, orderTotal);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// POST /coupons - Create coupon (Admin only)
router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  [
    body('code').notEmpty().withMessage('Code is required'),
    body('type').isIn(['PERCENTAGE', 'FIXED_AMOUNT', 'FREE_SHIPPING']).withMessage('Invalid coupon type'),
    body('value').isFloat({ min: 0 }).withMessage('Value must be positive'),
    body('startsAt').isISO8601().withMessage('Start date is required'),
    body('expiresAt').isISO8601().withMessage('Expiry date is required'),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const coupon = await couponController.create(req.body);
      res.status(201).json(coupon);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /coupons/:id - Update coupon (Admin only)
router.put(
  '/:id',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const coupon = await couponController.update(req.params.id, req.body);
      res.json(coupon);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /coupons/:id - Delete coupon (Admin only)
router.delete(
  '/:id',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await couponController.delete(req.params.id);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
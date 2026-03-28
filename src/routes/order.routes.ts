import { Router, Request, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import orderController from '../controllers/order.controller';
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

// GET /orders - Get current user's orders
router.get(
  '/',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      const status = req.query.status as string | undefined;
      const result = await orderController.getOrders(req.user!.userId, page, limit, status);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// GET /orders/:id - Get order by ID
router.get(
  '/:id',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const order = await orderController.getOrderById(req.params.id, req.user!.userId);
      res.json(order);
    } catch (error) {
      next(error);
    }
  }
);

// GET /orders/:id/tracking - Get order tracking
router.get(
  '/:id/tracking',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const tracking = await orderController.getOrderTracking(req.params.id, req.user!.userId);
      res.json(tracking);
    } catch (error) {
      next(error);
    }
  }
);

// POST /orders - Create new order (checkout)
router.post(
  '/',
  authenticate,
  [
    body('shippingAddressId').notEmpty().withMessage('Shipping address is required'),
    body('paymentMethod').notEmpty().withMessage('Payment method is required'),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const order = await orderController.createOrder(req.user!.userId, req.body);
      res.status(201).json(order);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /orders/:id/cancel - Cancel order
router.put(
  '/:id/cancel',
  authenticate,
  [body('reason').optional()],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const order = await orderController.cancelOrder(req.params.id, req.user!.userId, req.body.reason);
      res.json(order);
    } catch (error) {
      next(error);
    }
  }
);

// POST /orders/:id/return - Request order return
router.post(
  '/:id/return',
  authenticate,
  [
    body('reason').notEmpty().withMessage('Return reason is required'),
    body('items').isArray().withMessage('Items must be an array'),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const order = await orderController.requestReturn(
        req.params.id,
        req.user!.userId,
        req.body.items,
        req.body.reason
      );
      res.json(order);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
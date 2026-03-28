import { Router, Request, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import cartController from '../controllers/cart.controller';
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

// GET /cart - Get current user's cart
router.get(
  '/',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const cart = await cartController.getCart(req.user!.userId);
      res.json(cart);
    } catch (error) {
      next(error);
    }
  }
);

// GET /cart/count - Get cart item count
router.get(
  '/count',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await cartController.getCartCount(req.user!.userId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// POST /cart/items - Add item to cart
router.post(
  '/items',
  authenticate,
  [
    body('productId').notEmpty().withMessage('Product ID is required'),
    body('quantity').optional().isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const item = await cartController.addItem(
        req.user!.userId,
        req.body.productId,
        req.body.quantity || 1
      );
      res.status(201).json(item);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /cart/items/:id - Update cart item quantity
router.put(
  '/items/:id',
  authenticate,
  [
    body('quantity').isInt({ min: 0 }).withMessage('Quantity must be 0 or more'),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const item = await cartController.updateItem(
        req.user!.userId,
        req.params.id,
        req.body.quantity
      );
      res.json(item);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /cart/items/:id - Remove item from cart
router.delete(
  '/items/:id',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await cartController.removeItem(req.user!.userId, req.params.id);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /cart - Clear all items from cart
router.delete(
  '/',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await cartController.clearCart(req.user!.userId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
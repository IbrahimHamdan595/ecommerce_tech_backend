import { Router, Request, Response, NextFunction } from 'express';
import orderController from '../controllers/order.controller';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = Router();

// GET /admin/orders - Get all orders (Admin)
router.get(
  '/',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const status = req.query.status as string | undefined;
      const startDate = req.query.startDate as string;
      const endDate = req.query.endDate as string;
      const search = req.query.search as string;

      const result = await orderController.getAllOrders(page, limit, status, startDate, endDate, search);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// GET /admin/orders/:id - Get order details (Admin)
router.get(
  '/:id',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      // This would be a separate admin method to get any order
      res.status(501).json({ message: 'Not implemented' });
    } catch (error) {
      next(error);
    }
  }
);

// PUT /admin/orders/:id/status - Update order status (Admin)
router.put(
  '/:id/status',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { status, internalNote } = req.body;
      const order = await orderController.updateOrderStatus(req.params.id, status, internalNote);
      res.json(order);
    } catch (error) {
      next(error);
    }
  }
);

// POST /admin/orders/:id/ship - Create shipment (Admin)
router.post(
  '/:id/ship',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { carrier, trackingNumber } = req.body;
      const shipment = await orderController.createShipment(req.params.id, carrier, trackingNumber);
      res.status(201).json(shipment);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
import { Router, Request, Response, NextFunction } from 'express';
import dashboardController from '../controllers/dashboard.controller';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = Router();

// GET /admin/dashboard/stats - Get dashboard statistics
router.get(
  '/stats',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const stats = await dashboardController.getStats();
      res.json(stats);
    } catch (error) {
      next(error);
    }
  }
);

// GET /admin/dashboard/revenue - Get revenue data
router.get(
  '/revenue',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const period = req.query.period as string || 'month';
      const startDate = req.query.startDate as string;
      const endDate = req.query.endDate as string;
      const revenue = await dashboardController.getRevenue(period, startDate, endDate);
      res.json(revenue);
    } catch (error) {
      next(error);
    }
  }
);

// GET /admin/dashboard/top-products - Get top selling products
router.get(
  '/top-products',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      const period = req.query.period as string || 'month';
      const products = await dashboardController.getTopProducts(limit, period);
      res.json(products);
    } catch (error) {
      next(error);
    }
  }
);

// GET /admin/dashboard/top-categories - Get top categories
router.get(
  '/top-categories',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      const period = req.query.period as string || 'month';
      const categories = await dashboardController.getTopCategories(limit, period);
      res.json(categories);
    } catch (error) {
      next(error);
    }
  }
);

// GET /admin/dashboard/recent-orders - Get recent orders
router.get(
  '/recent-orders',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      const orders = await dashboardController.getRecentOrders(limit);
      res.json(orders);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
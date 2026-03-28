import { Router, Request, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import productController from '../controllers/product.controller';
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

// GET /products - Get all products with filtering and pagination
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const params = {
      page: req.query.page ? parseInt(req.query.page as string) : undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
      categoryId: req.query.categoryId as string | undefined,
      subCategoryId: req.query.subCategoryId as string | undefined,
      minPrice: req.query.minPrice ? parseFloat(req.query.minPrice as string) : undefined,
      maxPrice: req.query.maxPrice ? parseFloat(req.query.maxPrice as string) : undefined,
      search: req.query.search as string | undefined,
      manufacturer: req.query.manufacturer as string | undefined,
      brand: req.query.brand as string | undefined,
      inStock: req.query.inStock === 'true',
      isFeatured: req.query.isFeatured === 'true',
      sortBy: req.query.sortBy as any,
    };
    const result = await productController.getAll(params);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// GET /products/featured - Get featured products
router.get('/featured', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    const products = await productController.getFeatured(limit);
    res.json(products);
  } catch (error) {
    next(error);
  }
});

// GET /products/low-stock - Get low stock products (Admin only)
router.get(
  '/low-stock',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const threshold = req.query.threshold ? parseInt(req.query.threshold as string) : 10;
      const products = await productController.getLowStock(threshold);
      res.json(products);
    } catch (error) {
      next(error);
    }
  }
);

// GET /products/search - Advanced search
router.get('/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const params = {
      search: req.query.q as string,
      categoryId: req.query.categoryId as string | undefined,
      page: req.query.page ? parseInt(req.query.page as string) : undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
    };
    const result = await productController.getAll(params);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// GET /products/:id - Get product by ID
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const product = await productController.getById(req.params.id);
    res.json(product);
  } catch (error) {
    next(error);
  }
});

// GET /products/slug/:slug - Get product by slug
router.get('/slug/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const product = await productController.getBySlug(req.params.slug);
    res.json(product);
  } catch (error) {
    next(error);
  }
});

// GET /products/sku/:sku - Get product by SKU
router.get('/sku/:sku', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const product = await productController.getBySku(req.params.sku);
    res.json(product);
  } catch (error) {
    next(error);
  }
});

// POST /products - Create product (Admin only)
router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  [
    body('name').notEmpty().withMessage('Name is required'),
    body('slug').notEmpty().withMessage('Slug is required'),
    body('slug').matches(/^[a-z0-9-]+$/).withMessage('Slug must contain only lowercase letters, numbers, and hyphens'),
    body('sku').notEmpty().withMessage('SKU is required'),
    body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
    body('categoryId').notEmpty().withMessage('Category ID is required'),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const product = await productController.create(req.body);
      res.status(201).json(product);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /products/:id - Update product (Admin only)
router.put(
  '/:id',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const product = await productController.update(req.params.id, req.body);
      res.json(product);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /products/:id - Delete product (Admin only)
router.delete(
  '/:id',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await productController.delete(req.params.id);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// POST /products/:id/images - Add images to product (Admin only)
router.post(
  '/:id/images',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  [
    body('images').isArray().withMessage('Images must be an array'),
    body('images.*.url').notEmpty().withMessage('Image URL is required'),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const images = await productController.addImages(req.params.id, req.body.images);
      res.status(201).json(images);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /products/:id/images/:imageId - Delete product image (Admin only)
router.delete(
  '/:id/images/:imageId',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await productController.deleteImage(req.params.id, req.params.imageId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /products/:id/specifications - Update product specifications (Admin only)
router.put(
  '/:id/specifications',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  [
    body('specifications').isArray().withMessage('Specifications must be an array'),
    body('specifications.*.name').notEmpty().withMessage('Specification name is required'),
    body('specifications.*.value').notEmpty().withMessage('Specification value is required'),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const product = await productController.update(req.params.id, {
        specifications: req.body.specifications,
      });
      res.json(product);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
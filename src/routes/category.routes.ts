import { Router, Request, Response, NextFunction } from 'express';
import { body, query, validationResult } from 'express-validator';
import categoryController from '../controllers/category.controller';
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

// GET /categories - Get all categories
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parentId = req.query.parentId as string | null | undefined;
    const includeChildren = req.query.includeChildren === 'true';
    const categories = await categoryController.getAll(parentId, includeChildren);
    res.json(categories);
  } catch (error) {
    next(error);
  }
});

// GET /categories/:id - Get category by ID
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const category = await categoryController.getById(req.params.id);
    res.json(category);
  } catch (error) {
    next(error);
  }
});

// GET /categories/slug/:slug - Get category by slug
router.get('/slug/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const category = await categoryController.getBySlug(req.params.slug);
    res.json(category);
  } catch (error) {
    next(error);
  }
});

// POST /categories - Create category (Admin only)
router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  [
    body('name').notEmpty().withMessage('Name is required'),
    body('slug').notEmpty().withMessage('Slug is required'),
    body('slug').matches(/^[a-z0-9-]+$/).withMessage('Slug must contain only lowercase letters, numbers, and hyphens'),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const category = await categoryController.create(req.body);
      res.status(201).json(category);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /categories/:id - Update category (Admin only)
router.put(
  '/:id',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const category = await categoryController.update(req.params.id, req.body);
      res.json(category);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /categories/:id - Delete category (Admin only)
router.delete(
  '/:id',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await categoryController.delete(req.params.id);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// GET /categories/:id/subcategories - Get subcategories
router.get(
  '/:id/subcategories',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const subCategories = await categoryController.getSubCategories(req.params.id);
      res.json(subCategories);
    } catch (error) {
      next(error);
    }
  }
);

// POST /categories/:id/subcategories - Create subcategory (Admin only)
router.post(
  '/:id/subcategories',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  [
    body('name').notEmpty().withMessage('Name is required'),
    body('slug').notEmpty().withMessage('Slug is required'),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const subCategory = await categoryController.createSubCategory(
        req.params.id,
        req.body.name,
        req.body.slug
      );
      res.status(201).json(subCategory);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
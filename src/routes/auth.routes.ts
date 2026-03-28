import { Router, Request, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import authController from '../controllers/auth.controller';
import { authenticate, AuthRequest } from '../middleware/auth';
import { BadRequestError } from '../middleware/error';

const router = Router();

// Validation middleware
const validateRequest = (req: Request, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new BadRequestError(errors.array()[0].msg);
  }
  next();
};

// POST /auth/register - Register new user
router.post(
  '/register',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('firstName').optional().isString(),
    body('lastName').optional().isString(),
    body('phone').optional().isString(),
  ],
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await authController.register(req.body);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }
);

// POST /auth/login - Login user
router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await authController.login(req.body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// POST /auth/refresh - Refresh token
router.post(
  '/refresh',
  [body('refreshToken').notEmpty().withMessage('Refresh token is required')],
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await authController.refresh(req.body.refreshToken);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// POST /auth/logout - Logout user
router.post('/logout', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    // In a real app, you might want to blacklist the token
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
});

// POST /auth/forgot-password - Forgot password
router.post(
  '/forgot-password',
  [body('email').isEmail().withMessage('Valid email is required')],
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await authController.forgotPassword(req.body.email);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// POST /auth/reset-password - Reset password
router.post(
  '/reset-password',
  [
    body('token').notEmpty().withMessage('Token is required'),
    body('newPassword').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await authController.resetPassword(req.body.token, req.body.newPassword);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// GET /auth/me - Get current user
router.get('/me', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await authController.getProfile(req.user!.userId);
    res.json(user);
  } catch (error) {
    next(error);
  }
});

// PUT /auth/me - Update current user
router.put(
  '/me',
  authenticate,
  [
    body('firstName').optional().isString(),
    body('lastName').optional().isString(),
    body('phone').optional().isString(),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const user = await authController.updateProfile(req.user!.userId, req.body);
      res.json(user);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /auth/password - Change password
router.put(
  '/password',
  authenticate,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await authController.changePassword(
        req.user!.userId,
        req.body.currentPassword,
        req.body.newPassword
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
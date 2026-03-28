import { Router, Request, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import addressController from '../controllers/address.controller';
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

// GET /addresses - Get user's addresses
router.get(
  '/',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const addresses = await addressController.getAddresses(req.user!.userId);
      res.json(addresses);
    } catch (error) {
      next(error);
    }
  }
);

// GET /addresses/:id - Get address by ID
router.get(
  '/:id',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const address = await addressController.getAddressById(req.params.id, req.user!.userId);
      res.json(address);
    } catch (error) {
      next(error);
    }
  }
);

// POST /addresses - Create address
router.post(
  '/',
  authenticate,
  [
    body('firstName').notEmpty().withMessage('First name is required'),
    body('lastName').notEmpty().withMessage('Last name is required'),
    body('address1').notEmpty().withMessage('Address is required'),
    body('city').notEmpty().withMessage('City is required'),
    body('postalCode').notEmpty().withMessage('Postal code is required'),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const address = await addressController.createAddress(req.user!.userId, req.body);
      res.status(201).json(address);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /addresses/:id - Update address
router.put(
  '/:id',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const address = await addressController.updateAddress(req.params.id, req.user!.userId, req.body);
      res.json(address);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /addresses/:id - Delete address
router.delete(
  '/:id',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await addressController.deleteAddress(req.params.id, req.user!.userId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /addresses/:id/default - Set address as default
router.put(
  '/:id/default',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const address = await addressController.setDefaultAddress(req.params.id, req.user!.userId);
      res.json(address);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
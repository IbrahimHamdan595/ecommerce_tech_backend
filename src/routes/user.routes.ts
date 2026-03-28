import { Router } from 'express';

const router = Router();

// GET /users - Get all users (Admin)
// GET /users/:id - Get user by ID
// PUT /users/:id - Update user (Admin)
// DELETE /users/:id - Delete user (Admin)

router.get('/', (req, res) => {
  res.status(501).json({ message: 'Not implemented yet' });
});

export default router;
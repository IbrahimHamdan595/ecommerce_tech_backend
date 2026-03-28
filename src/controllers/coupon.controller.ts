import prisma from '../config/database';
import { NotFoundError, BadRequestError } from '../middleware/error';

class CouponController {
  async getAllActive() {
    const now = new Date();
    const coupons = await prisma.coupon.findMany({
      where: {
        isActive: true,
        startsAt: { lte: now },
        expiresAt: { gte: now },
      },
      orderBy: { createdAt: 'desc' },
    });

    return coupons;
  }

  async validateCoupon(code: string, orderTotal: number) {
    const now = new Date();
    const coupon = await prisma.coupon.findUnique({
      where: { code: code.toUpperCase() },
    });

    if (!coupon) {
      throw new NotFoundError('Coupon not found');
    }

    if (!coupon.isActive) {
      throw new BadRequestError('Coupon is not active');
    }

    if (coupon.startsAt > now) {
      throw new BadRequestError('Coupon is not yet active');
    }

    if (coupon.expiresAt < now) {
      throw new BadRequestError('Coupon has expired');
    }

    if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
      throw new BadRequestError('Coupon usage limit reached');
    }

    if (coupon.minOrderAmount && orderTotal < Number(coupon.minOrderAmount)) {
      throw new BadRequestError(`Minimum order amount of $${coupon.minOrderAmount} required`);
    }

    // Calculate discount
    let discount = 0;
    if (coupon.type === 'PERCENTAGE') {
      discount = (orderTotal * Number(coupon.value)) / 100;
    } else if (coupon.type === 'FIXED_AMOUNT') {
      discount = Number(coupon.value);
    } else if (coupon.type === 'FREE_SHIPPING') {
      discount = 5.99; // Free shipping value
    }

    return {
      valid: true,
      coupon: {
        code: coupon.code,
        type: coupon.type,
        value: coupon.value,
      },
      discount: Math.min(discount, orderTotal),
      message: 'Coupon applied successfully',
    };
  }

  async create(data: {
    code: string;
    description?: string;
    type: string;
    value: number;
    maxUses?: number;
    maxUsesPerUser?: number;
    startsAt: Date;
    expiresAt: Date;
    minOrderAmount?: number;
  }) {
    const existingCoupon = await prisma.coupon.findUnique({
      where: { code: data.code.toUpperCase() },
    });

    if (existingCoupon) {
      throw new BadRequestError('Coupon with this code already exists');
    }

    const coupon = await prisma.coupon.create({
      data: {
        ...data,
        type: data.type as any,
        code: data.code.toUpperCase(),
      },
    });

    return coupon;
  }

  async update(id: string, data: Partial<{
    description: string;
    value: number;
    maxUses: number;
    maxUsesPerUser: number;
    startsAt: Date;
    expiresAt: Date;
    minOrderAmount: number;
    isActive: boolean;
  }>) {
    const coupon = await prisma.coupon.findUnique({
      where: { id },
    });

    if (!coupon) {
      throw new NotFoundError('Coupon not found');
    }

    const updatedCoupon = await prisma.coupon.update({
      where: { id },
      data,
    });

    return updatedCoupon;
  }

  async delete(id: string) {
    const coupon = await prisma.coupon.findUnique({
      where: { id },
    });

    if (!coupon) {
      throw new NotFoundError('Coupon not found');
    }

    await prisma.coupon.delete({
      where: { id },
    });

    return { message: 'Coupon deleted successfully' };
  }

  // Admin: get all coupons
  async getAll(page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;

    const [coupons, total] = await Promise.all([
      prisma.coupon.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.coupon.count(),
    ]);

    return {
      coupons,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

export default new CouponController();
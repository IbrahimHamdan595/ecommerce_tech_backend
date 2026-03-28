import prisma from '../config/database';
import { NotFoundError, BadRequestError } from '../middleware/error';

class ReviewController {
  async getProductReviews(productId: string, page: number = 1, limit: number = 10, rating?: number) {
    const where: any = {
      productId,
      isApproved: true,
    };
    if (rating) where.rating = rating;

    const skip = (page - 1) * limit;

    const [reviews, total] = await Promise.all([
      prisma.review.findMany({
        where,
        include: {
          user: {
            select: { firstName: true, lastName: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.review.count({ where }),
    ]);

    // Calculate average rating
    const allRatings = await prisma.review.findMany({
      where: { productId, isApproved: true },
      select: { rating: true },
    });

    const avgRating = allRatings.length > 0
      ? allRatings.reduce((sum, r) => sum + r.rating, 0) / allRatings.length
      : 0;

    return {
      reviews,
      averageRating: avgRating,
      totalReviews: allRatings.length,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async createReview(userId: string, productId: string, rating: number, title?: string, content?: string) {
    // Check if product exists
    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      throw new NotFoundError('Product not found');
    }

    // Check if user already reviewed this product
    const existingReview = await prisma.review.findFirst({
      where: {
        userId,
        productId,
      },
    });

    if (existingReview) {
      throw new BadRequestError('You have already reviewed this product');
    }

    // Check if user purchased the product (for verified badge)
    const hasPurchased = await prisma.orderItem.findFirst({
      where: {
        productId,
        order: {
          userId,
          status: { in: ['DELIVERED'] },
        },
      },
    });

    const review = await prisma.review.create({
      data: {
        userId,
        productId,
        rating,
        title,
        content,
        isVerified: !!hasPurchased,
      },
      include: {
        user: {
          select: { firstName: true, lastName: true },
        },
      },
    });

    return review;
  }

  async updateReview(reviewId: string, userId: string, rating?: number, title?: string, content?: string) {
    const review = await prisma.review.findFirst({
      where: {
        id: reviewId,
        userId,
      },
    });

    if (!review) {
      throw new NotFoundError('Review not found');
    }

    const updatedReview = await prisma.review.update({
      where: { id: reviewId },
      data: {
        ...(rating && { rating }),
        ...(title !== undefined && { title }),
        ...(content !== undefined && { content }),
        isApproved: false, // Re-require approval after edit
      },
      include: {
        user: {
          select: { firstName: true, lastName: true },
        },
      },
    });

    return updatedReview;
  }

  async deleteReview(reviewId: string, userId: string) {
    const review = await prisma.review.findFirst({
      where: {
        id: reviewId,
        userId,
      },
    });

    if (!review) {
      throw new NotFoundError('Review not found');
    }

    await prisma.review.delete({
      where: { id: reviewId },
    });

    return { message: 'Review deleted successfully' };
  }

  async markHelpful(reviewId: string) {
    const review = await prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundError('Review not found');
    }

    const updatedReview = await prisma.review.update({
      where: { id: reviewId },
      data: { helpfulCount: { increment: 1 } },
    });

    return { message: 'Marked as helpful', helpfulCount: updatedReview.helpfulCount };
  }

  // Admin methods
  async getAllReviews(page: number = 1, limit: number = 20, isApproved?: boolean) {
    const where: any = {};
    if (isApproved !== undefined) where.isApproved = isApproved;

    const skip = (page - 1) * limit;

    const [reviews, total] = await Promise.all([
      prisma.review.findMany({
        where,
        include: {
          user: {
            select: { email: true, firstName: true, lastName: true },
          },
          product: {
            select: { id: true, name: true, slug: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.review.count({ where }),
    ]);

    return {
      reviews,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async approveReview(reviewId: string, approved: boolean) {
    const review = await prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundError('Review not found');
    }

    const updatedReview = await prisma.review.update({
      where: { id: reviewId },
      data: { isApproved: approved },
    });

    return updatedReview;
  }
}

export default new ReviewController();
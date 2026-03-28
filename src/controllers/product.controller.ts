import prisma from '../config/database';
import { NotFoundError, BadRequestError } from '../middleware/error';

export interface ProductInput {
  name: string;
  slug: string;
  sku: string;
  description?: string;
  shortDescription?: string;
  price: number;
  compareAtPrice?: number;
  costPerItem?: number;
  quantity?: number;
  lowStockThreshold?: number;
  trackInventory?: boolean;
  manufacturer?: string;
  mpn?: string;
  brand?: string;
  categoryId: string;
  subCategoryId?: string;
  isFeatured?: boolean;
  isActive?: boolean;
  metaTitle?: string;
  metaDescription?: string;
  images?: { url: string; altText?: string; isPrimary?: boolean }[];
  specifications?: { name: string; value: string; unit?: string }[];
}

export interface ProductQueryParams {
  page?: number;
  limit?: number;
  categoryId?: string;
  subCategoryId?: string;
  minPrice?: number;
  maxPrice?: number;
  search?: string;
  manufacturer?: string;
  brand?: string;
  inStock?: boolean;
  isFeatured?: boolean;
  sortBy?: 'price_asc' | 'price_desc' | 'newest' | 'name_asc' | 'name_desc';
}

class ProductController {
  async getAll(params: ProductQueryParams = {}) {
    const {
      page = 1,
      limit = 20,
      categoryId,
      subCategoryId,
      minPrice,
      maxPrice,
      search,
      manufacturer,
      brand,
      inStock,
      isFeatured,
      sortBy = 'newest',
    } = params;

    const where: any = {
      isActive: true,
    };

    if (categoryId) where.categoryId = categoryId;
    if (subCategoryId) where.subCategoryId = subCategoryId;
    if (minPrice || maxPrice) {
      where.price = {};
      if (minPrice) where.price.gte = minPrice;
      if (maxPrice) where.price.lte = maxPrice;
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { mpn: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (manufacturer) where.manufacturer = { contains: manufacturer, mode: 'insensitive' };
    if (brand) where.brand = { contains: brand, mode: 'insensitive' };
    if (inStock) where.quantity = { gt: 0 };
    if (isFeatured) where.isFeatured = true;

    let orderBy: any = { createdAt: 'desc' };
    switch (sortBy) {
      case 'price_asc':
        orderBy = { price: 'asc' };
        break;
      case 'price_desc':
        orderBy = { price: 'desc' };
        break;
      case 'name_asc':
        orderBy = { name: 'asc' };
        break;
      case 'name_desc':
        orderBy = { name: 'desc' };
        break;
    }

    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          category: true,
          images: { where: { isPrimary: true } },
          reviews: {
            where: { isApproved: true },
            select: { rating: true },
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    // Calculate average rating for each product
    const productsWithRating = products.map(product => {
      const ratings = product.reviews.map(r => r.rating);
      const avgRating = ratings.length > 0
        ? ratings.reduce((a, b) => a + b, 0) / ratings.length
        : 0;

      return {
        ...product,
        averageRating: avgRating,
        reviewCount: ratings.length,
        primaryImage: product.images[0]?.url || null,
      };
    });

    return {
      products: productsWithRating,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getById(id: string) {
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        subCategory: true,
        images: { orderBy: { sortOrder: 'asc' } },
        specifications: { orderBy: { sortOrder: 'asc' } },
        reviews: {
          where: { isApproved: true },
          include: {
            user: {
              select: { firstName: true, lastName: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!product) {
      throw new NotFoundError('Product not found');
    }

    // Calculate average rating
    const ratings = product.reviews.map(r => r.rating);
    const avgRating = ratings.length > 0
      ? ratings.reduce((a, b) => a + b, 0) / ratings.length
      : 0;

    return {
      ...product,
      averageRating: avgRating,
      reviewCount: ratings.length,
    };
  }

  async getBySlug(slug: string) {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        category: true,
        subCategory: true,
        images: { orderBy: { sortOrder: 'asc' } },
        specifications: { orderBy: { sortOrder: 'asc' } },
        reviews: {
          where: { isApproved: true },
          include: {
            user: {
              select: { firstName: true, lastName: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!product) {
      throw new NotFoundError('Product not found');
    }

    const ratings = product.reviews.map(r => r.rating);
    const avgRating = ratings.length > 0
      ? ratings.reduce((a, b) => a + b, 0) / ratings.length
      : 0;

    return {
      ...product,
      averageRating: avgRating,
      reviewCount: ratings.length,
    };
  }

  async getBySku(sku: string) {
    const product = await prisma.product.findUnique({
      where: { sku },
      include: {
        category: true,
        images: true,
        specifications: true,
      },
    });

    if (!product) {
      throw new NotFoundError('Product not found');
    }

    return product;
  }

  async getFeatured(limit: number = 10) {
    const products = await prisma.product.findMany({
      where: {
        isFeatured: true,
        isActive: true,
        quantity: { gt: 0 },
      },
      include: {
        category: true,
        images: { where: { isPrimary: true } },
      },
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    return products.map(product => ({
      ...product,
      primaryImage: product.images[0]?.url || null,
    }));
  }

  async getLowStock(threshold: number = 10) {
    const products = await prisma.product.findMany({
      where: {
        quantity: { lte: threshold },
        trackInventory: true,
      },
      include: {
        category: true,
      },
      orderBy: { quantity: 'asc' },
    });

    return products;
  }

  async create(input: ProductInput) {
    const {
      name,
      slug,
      sku,
      description,
      shortDescription,
      price,
      compareAtPrice,
      costPerItem,
      quantity = 0,
      lowStockThreshold = 10,
      trackInventory = true,
      manufacturer,
      mpn,
      brand,
      categoryId,
      subCategoryId,
      isFeatured = false,
      isActive = true,
      metaTitle,
      metaDescription,
      images,
      specifications,
    } = input;

    // Check if slug exists
    const existingSlug = await prisma.product.findUnique({ where: { slug } });
    if (existingSlug) {
      throw new BadRequestError('Product with this slug already exists');
    }

    // Check if SKU exists
    const existingSku = await prisma.product.findUnique({ where: { sku } });
    if (existingSku) {
      throw new BadRequestError('Product with this SKU already exists');
    }

    // Check if category exists
    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) {
      throw new NotFoundError('Category not found');
    }

    const product = await prisma.product.create({
      data: {
        name,
        slug,
        sku,
        description,
        shortDescription,
        price,
        compareAtPrice,
        costPerItem,
        quantity,
        lowStockThreshold,
        trackInventory,
        manufacturer,
        mpn,
        brand,
        categoryId,
        subCategoryId,
        isFeatured,
        isActive,
        metaTitle,
        metaDescription,
        images: images ? {
          create: images.map((img, index) => ({
            url: img.url,
            altText: img.altText,
            isPrimary: img.isPrimary ?? index === 0,
            sortOrder: index,
          })),
        } : undefined,
        specifications: specifications ? {
          create: specifications.map((spec, index) => ({
            name: spec.name,
            value: spec.value,
            unit: spec.unit,
            sortOrder: index,
          })),
        } : undefined,
      },
      include: {
        category: true,
        images: true,
        specifications: true,
      },
    });

    return product;
  }

  async update(id: string, input: Partial<ProductInput>) {
    const existingProduct = await prisma.product.findUnique({ where: { id } });
    if (!existingProduct) {
      throw new NotFoundError('Product not found');
    }

    // Check slug uniqueness if being changed
    if (input.slug && input.slug !== existingProduct.slug) {
      const slugExists = await prisma.product.findUnique({ where: { slug: input.slug } });
      if (slugExists) {
        throw new BadRequestError('Product with this slug already exists');
      }
    }

    // Check SKU uniqueness if being changed
    if (input.sku && input.sku !== existingProduct.sku) {
      const skuExists = await prisma.product.findUnique({ where: { sku: input.sku } });
      if (skuExists) {
        throw new BadRequestError('Product with this SKU already exists');
      }
    }

    const { images, specifications, ...data } = input;

    const product = await prisma.product.update({
      where: { id },
      data: {
        ...data,
        images: images ? {
          deleteMany: {},
          create: images.map((img, index) => ({
            url: img.url,
            altText: img.altText,
            isPrimary: img.isPrimary ?? index === 0,
            sortOrder: index,
          })),
        } : undefined,
        specifications: specifications ? {
          deleteMany: {},
          create: specifications.map((spec, index) => ({
            name: spec.name,
            value: spec.value,
            unit: spec.unit,
            sortOrder: index,
          })),
        } : undefined,
      },
      include: {
        category: true,
        images: true,
        specifications: true,
      },
    });

    return product;
  }

  async delete(id: string) {
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundError('Product not found');
    }

    await prisma.product.delete({ where: { id } });
    return { message: 'Product deleted successfully' };
  }

  async addImages(productId: string, images: { url: string; altText?: string; isPrimary?: boolean }[]) {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new NotFoundError('Product not found');
    }

    const createdImages = await prisma.productImage.createMany({
      data: images.map((img, index) => ({
        productId,
        url: img.url,
        altText: img.altText,
        isPrimary: img.isPrimary ?? false,
        sortOrder: index,
      })),
    });

    return createdImages;
  }

  async deleteImage(productId: string, imageId: string) {
    const image = await prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });

    if (!image) {
      throw new NotFoundError('Image not found');
    }

    await prisma.productImage.delete({ where: { id: imageId } });
    return { message: 'Image deleted successfully' };
  }
}

export default new ProductController();
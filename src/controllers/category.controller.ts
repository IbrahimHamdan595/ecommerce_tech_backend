import prisma from '../config/database';
import { NotFoundError, BadRequestError } from '../middleware/error';

export interface CategoryInput {
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  isActive?: boolean;
  sortOrder?: number;
}

class CategoryController {
  async getAll(parentId?: string | null, includeChildren: boolean = false) {
    const where = parentId !== undefined ? { parentId } : {};

    const categories = await prisma.category.findMany({
      where,
      include: {
        parent: includeChildren,
        children: includeChildren,
        products: {
          select: { id: true },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });

    return categories.map(cat => ({
      ...cat,
      productCount: cat.products.length,
    }));
  }

  async getById(id: string) {
    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        parent: true,
        children: true,
        products: {
          include: {
            images: true,
          },
        },
      },
    });

    if (!category) {
      throw new NotFoundError('Category not found');
    }

    return category;
  }

  async getBySlug(slug: string) {
    const category = await prisma.category.findUnique({
      where: { slug },
      include: {
        parent: true,
        children: true,
        products: {
          include: {
            images: true,
          },
        },
      },
    });

    if (!category) {
      throw new NotFoundError('Category not found');
    }

    return category;
  }

  async create(input: CategoryInput) {
    const { name, slug, description, imageUrl, parentId, isActive, sortOrder } = input;

    // Check if slug already exists
    const existingCategory = await prisma.category.findUnique({
      where: { slug },
    });

    if (existingCategory) {
      throw new BadRequestError('Category with this slug already exists');
    }

    // Validate parentId if provided
    if (parentId) {
      const parentCategory = await prisma.category.findUnique({
        where: { id: parentId },
      });

      if (!parentCategory) {
        throw new BadRequestError('Parent category not found');
      }
    }

    const category = await prisma.category.create({
      data: {
        name,
        slug,
        description,
        imageUrl,
        parentId,
        isActive: isActive ?? true,
        sortOrder: sortOrder ?? 0,
      },
    });

    return category;
  }

  async update(id: string, input: Partial<CategoryInput>) {
    // Check if category exists
    const existingCategory = await prisma.category.findUnique({
      where: { id },
    });

    if (!existingCategory) {
      throw new NotFoundError('Category not found');
    }

    // Check if slug is being changed and if it's unique
    if (input.slug && input.slug !== existingCategory.slug) {
      const slugExists = await prisma.category.findUnique({
        where: { slug: input.slug },
      });

      if (slugExists) {
        throw new BadRequestError('Category with this slug already exists');
      }
    }

    const category = await prisma.category.update({
      where: { id },
      data: input,
    });

    return category;
  }

  async delete(id: string) {
    // Check if category exists
    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        products: true,
        children: true,
      },
    });

    if (!category) {
      throw new NotFoundError('Category not found');
    }

    // Check if category has products
    if (category.products.length > 0) {
      throw new BadRequestError('Cannot delete category with products');
    }

    // Check if category has children
    if (category.children.length > 0) {
      throw new BadRequestError('Cannot delete category with subcategories');
    }

    await prisma.category.delete({
      where: { id },
    });

    return { message: 'Category deleted successfully' };
  }

  async getSubCategories(categoryId: string) {
    const subCategories = await prisma.subCategory.findMany({
      where: { categoryId },
      orderBy: { name: 'asc' },
    });

    return subCategories;
  }

  async createSubCategory(categoryId: string, name: string, slug: string) {
    // Check if category exists
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
    });

    if (!category) {
      throw new NotFoundError('Category not found');
    }

    // Check if slug exists
    const existingSubCategory = await prisma.subCategory.findUnique({
      where: { slug },
    });

    if (existingSubCategory) {
      throw new BadRequestError('Subcategory with this slug already exists');
    }

    const subCategory = await prisma.subCategory.create({
      data: {
        name,
        slug,
        categoryId,
      },
    });

    return subCategory;
  }
}

export default new CategoryController();
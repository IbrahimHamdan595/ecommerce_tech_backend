import prisma from '../config/database';
import { NotFoundError, BadRequestError } from '../middleware/error';

class CartController {
  async getCart(userId: string) {
    let cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: {
              include: {
                images: { where: { isPrimary: true } },
              },
            },
          },
        },
      },
    });

    // If no cart exists, create one
    if (!cart) {
      cart = await prisma.cart.create({
        data: { userId },
        include: {
          items: {
            include: {
              product: {
                include: {
                  images: { where: { isPrimary: true } },
                },
              },
            },
          },
        },
      });
    }

    // Calculate totals
    const items = cart.items.map(item => ({
      id: item.id,
      productId: item.productId,
      quantity: item.quantity,
      product: {
        id: item.product.id,
        name: item.product.name,
        slug: item.product.slug,
        sku: item.product.sku,
        price: item.product.price,
        quantity: item.product.quantity,
        images: item.product.images,
      },
      total: Number(item.product.price) * item.quantity,
    }));

    const subtotal = items.reduce((sum, item) => sum + item.total, 0);
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

    return {
      id: cart.id,
      items,
      subtotal,
      itemCount,
    };
  }

  async addItem(userId: string, productId: string, quantity: number = 1) {
    // Find or create cart
    let cart = await prisma.cart.findUnique({
      where: { userId },
    });

    if (!cart) {
      cart = await prisma.cart.create({
        data: { userId },
      });
    }

    // Check if product exists and is available
    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      throw new NotFoundError('Product not found');
    }

    if (!product.isAvailable || product.quantity < quantity) {
      throw new BadRequestError('Product is not available in requested quantity');
    }

    // Check if item already in cart
    const existingItem = await prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        productId,
      },
    });

    if (existingItem) {
      // Update quantity
      const newQuantity = existingItem.quantity + quantity;

      if (product.quantity < newQuantity) {
        throw new BadRequestError('Not enough stock available');
      }

      const updatedItem = await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: newQuantity },
        include: {
          product: {
            include: {
              images: { where: { isPrimary: true } },
            },
          },
        },
      });

      return updatedItem;
    } else {
      // Add new item
      const newItem = await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId,
          quantity,
        },
        include: {
          product: {
            include: {
              images: { where: { isPrimary: true } },
            },
          },
        },
      });

      return newItem;
    }
  }

  async updateItem(userId: string, itemId: string, quantity: number) {
    // Find user's cart
    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: true,
      },
    });

    if (!cart) {
      throw new NotFoundError('Cart not found');
    }

    // Find the item
    const item = cart.items.find(i => i.id === itemId);

    if (!item) {
      throw new NotFoundError('Cart item not found');
    }

    // Check stock availability
    const product = await prisma.product.findUnique({
      where: { id: item.productId },
    });

    if (!product || product.quantity < quantity) {
      throw new BadRequestError('Not enough stock available');
    }

    if (quantity <= 0) {
      // Remove item
      await prisma.cartItem.delete({
        where: { id: itemId },
      });

      return { message: 'Item removed from cart' };
    }

    // Update quantity
    const updatedItem = await prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
      include: {
        product: {
          include: {
            images: { where: { isPrimary: true } },
          },
        },
      },
    });

    return updatedItem;
  }

  async removeItem(userId: string, itemId: string) {
    // Find user's cart
    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: true,
      },
    });

    if (!cart) {
      throw new NotFoundError('Cart not found');
    }

    // Check if item exists in cart
    const item = cart.items.find(i => i.id === itemId);

    if (!item) {
      throw new NotFoundError('Cart item not found');
    }

    await prisma.cartItem.delete({
      where: { id: itemId },
    });

    return { message: 'Item removed from cart' };
  }

  async clearCart(userId: string) {
    const cart = await prisma.cart.findUnique({
      where: { userId },
    });

    if (!cart) {
      throw new NotFoundError('Cart not found');
    }

    await prisma.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    return { message: 'Cart cleared successfully' };
  }

  async getCartCount(userId: string) {
    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: true,
      },
    });

    if (!cart) {
      return { count: 0 };
    }

    const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
    return { count };
  }
}

export default new CartController();
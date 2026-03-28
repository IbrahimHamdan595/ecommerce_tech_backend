import prisma from '../config/database';
import { NotFoundError, BadRequestError } from '../middleware/error';
import { v4 as uuidv4 } from 'uuid';

const TAX_RATE = 0.1; // 10% tax
const SHIPPING_COST = 5.99; // Flat shipping rate

export interface CreateOrderInput {
  shippingAddressId: string;
  billingAddressId?: string;
  paymentMethod: string;
  couponCode?: string;
  customerNote?: string;
}

class OrderController {
  private generateOrderNumber(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = uuidv4().split('-')[0].toUpperCase();
    return `ORD-${timestamp}-${random}`;
  }

  async getOrders(userId: string, page: number = 1, limit: number = 10, status?: string) {
    const where: any = { userId };
    if (status) where.status = status;

    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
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
          shippingAddress: true,
          payment: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    return {
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getOrderById(orderId: string, userId: string) {
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        userId,
      },
      include: {
        items: {
          include: {
            product: {
              include: {
                images: true,
              },
            },
          },
        },
        shippingAddress: true,
        billingAddress: true,
        payment: true,
        shipments: true,
      },
    });

    if (!order) {
      throw new NotFoundError('Order not found');
    }

    return order;
  }

  async getOrderTracking(orderId: string, userId: string) {
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        userId,
      },
      include: {
        shipments: true,
      },
    });

    if (!order) {
      throw new NotFoundError('Order not found');
    }

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      shipments: order.shipments,
    };
  }

  async createOrder(userId: string, input: CreateOrderInput) {
    const { shippingAddressId, billingAddressId, paymentMethod, couponCode, customerNote } = input;

    // Get user's cart
    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new BadRequestError('Cart is empty');
    }

    // Validate addresses
    const shippingAddress = await prisma.address.findFirst({
      where: {
        id: shippingAddressId,
        userId,
      },
    });

    if (!shippingAddress) {
      throw new NotFoundError('Shipping address not found');
    }

    let billingAddress = billingAddressId
      ? await prisma.address.findFirst({
          where: {
            id: billingAddressId,
            userId,
          },
        })
      : shippingAddress;

    // Calculate order totals
    let subtotal = 0;
    const orderItems = [];

    for (const item of cart.items) {
      const product = item.product;
      const itemTotal = Number(product.price) * item.quantity;
      subtotal += itemTotal;

      orderItems.push({
        productId: product.id,
        productName: product.name,
        productSku: product.sku,
        productImage: (product as any).images?.[0]?.url || null,
        quantity: item.quantity,
        price: product.price,
        totalPrice: itemTotal,
      });
    }

    // Apply coupon if provided
    let discountAmount = 0;
    if (couponCode) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: couponCode },
      });

      if (coupon && coupon.isActive) {
        const now = new Date();
        if (coupon.startsAt <= now && coupon.expiresAt >= now) {
          if (!coupon.maxUses || coupon.usedCount < coupon.maxUses) {
            if (!coupon.minOrderAmount || subtotal >= Number(coupon.minOrderAmount)) {
              if (coupon.type === 'PERCENTAGE') {
                discountAmount = (subtotal * Number(coupon.value)) / 100;
              } else if (coupon.type === 'FIXED_AMOUNT') {
                discountAmount = Number(coupon.value);
              }

              // Update coupon usage
              await prisma.coupon.update({
                where: { id: coupon.id },
                data: { usedCount: { increment: 1 } },
              });
            }
          }
        }
      }
    }

    const taxAmount = (subtotal - discountAmount) * TAX_RATE;
    const shippingAmount = subtotal > 50 ? 0 : SHIPPING_COST; // Free shipping over $50
    const totalAmount = subtotal - discountAmount + taxAmount + shippingAmount;

    // Create order
    const order = await prisma.order.create({
      data: {
        orderNumber: this.generateOrderNumber(),
        userId,
        status: 'PENDING',
        subtotal,
        taxAmount,
        shippingAmount,
        discountAmount,
        totalAmount,
        customerNote,
        shippingAddressId: shippingAddress.id,
        billingAddressId: billingAddress?.id,
        items: {
          create: orderItems,
        },
        payment: {
          create: {
            method: paymentMethod as any,
            status: 'PENDING',
            amount: totalAmount,
          },
        },
      },
      include: {
        items: true,
        shippingAddress: true,
        payment: true,
      },
    });

    // Clear cart after order
    await prisma.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    // Decrease inventory
    for (const item of cart.items) {
      await prisma.product.update({
        where: { id: item.productId },
        data: {
          quantity: { decrement: item.quantity },
        },
      });

      // Record inventory change
      await prisma.inventory.create({
        data: {
          productId: item.productId,
          quantity: -item.quantity,
          type: 'SALE',
          reference: order.id,
        },
      });
    }

    return order;
  }

  async cancelOrder(orderId: string, userId: string, reason?: string) {
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        userId,
      },
      include: {
        items: true,
        payment: true,
      },
    });

    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (!['PENDING', 'CONFIRMED'].includes(order.status)) {
      throw new BadRequestError('Order cannot be cancelled');
    }

    // Update order status
    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        internalNote: reason,
      },
      include: {
        items: true,
        payment: true,
      },
    });

    // Restore inventory
    for (const item of order.items) {
      await prisma.product.update({
        where: { id: item.productId },
        data: {
          quantity: { increment: item.quantity },
        },
      });

      await prisma.inventory.create({
        data: {
          productId: item.productId,
          quantity: item.quantity,
          type: 'RETURN',
          reference: orderId,
          notes: 'Order cancelled',
        },
      });
    }

    // Update payment status
    if (order.payment) {
      await prisma.payment.update({
        where: { id: order.payment.id },
        data: { status: 'REFUNDED' },
      });
    }

    return updatedOrder;
  }

  async requestReturn(orderId: string, userId: string, items: { orderItemId: string; quantity: number; reason: string }[], reason: string) {
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        userId,
      },
      include: {
        items: true,
      },
    });

    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (order.status !== 'DELIVERED') {
      throw new BadRequestError('Can only return delivered orders');
    }

    // Validate return items
    for (const returnItem of items) {
      const orderItem = order.items.find(i => i.id === returnItem.orderItemId);
      if (!orderItem) {
        throw new BadRequestError('Order item not found');
      }
      if (returnItem.quantity > orderItem.quantity) {
        throw new BadRequestError('Return quantity exceeds ordered quantity');
      }
    }

    // Update order status
    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: {
        status: 'RETURNED',
        internalNote: `Return requested: ${reason}`,
      },
    });

    // Note: In a real app, you'd create a return request record and process it

    return updatedOrder;
  }

  // Admin methods
  async getAllOrders(page: number = 1, limit: number = 20, status?: string, startDate?: string, endDate?: string, search?: string) {
    const where: any = {};

    if (status) where.status = status;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }
    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: 'insensitive' } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          user: {
            select: { id: true, email: true, firstName: true, lastName: true },
          },
          items: true,
          shippingAddress: true,
          payment: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    return {
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async updateOrderStatus(orderId: string, status: string, internalNote?: string) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new NotFoundError('Order not found');
    }

    const updateData: any = { status };
    if (internalNote) updateData.internalNote = internalNote;
    if (status === 'COMPLETED') updateData.completedAt = new Date();

    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: updateData,
      include: {
        items: true,
        payment: true,
      },
    });

    return updatedOrder;
  }

  async createShipment(orderId: string, carrier: string, trackingNumber?: string) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (!['CONFIRMED', 'PROCESSING'].includes(order.status)) {
      throw new BadRequestError('Cannot create shipment for this order');
    }

    const shipment = await prisma.shipment.create({
      data: {
        orderId,
        carrier,
        trackingNumber,
        status: 'LABEL_CREATED',
      },
    });

    // Update order status
    await prisma.order.update({
      where: { id: orderId },
      data: { status: 'SHIPPED' },
    });

    return shipment;
  }
}

export default new OrderController();
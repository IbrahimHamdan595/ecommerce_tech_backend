import prisma from '../config/database';
import { NotFoundError } from '../middleware/error';

class DashboardController {
  async getStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get counts
    const [
      totalOrders,
      totalCustomers,
      totalProducts,
      pendingOrders,
      completedOrders,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.product.count({ where: { isActive: true } }),
      prisma.order.count({ where: { status: 'PENDING' } }),
      prisma.order.count({ where: { status: 'DELIVERED' } }),
    ]);

    // Get revenue
    const totalRevenue = await prisma.order.aggregate({
      where: { status: { in: ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] } },
      _sum: { totalAmount: true },
    });

    // Get today's stats
    const [ordersToday, revenueToday] = await Promise.all([
      prisma.order.count({
        where: {
          createdAt: { gte: today, lt: tomorrow },
        },
      }),
      prisma.order.aggregate({
        where: {
          createdAt: { gte: today, lt: tomorrow },
          status: { in: ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] },
        },
        _sum: { totalAmount: true },
      }),
    ]);

    // Get low stock products
    const lowStockProducts = await prisma.product.count({
      where: {
        isActive: true,
        trackInventory: true,
        quantity: { lte: prisma.product.fields.lowStockThreshold },
      },
    });

    return {
      totalRevenue: totalRevenue._sum.totalAmount || 0,
      totalOrders,
      totalCustomers,
      totalProducts,
      pendingOrders,
      completedOrders,
      revenueToday: revenueToday._sum.totalAmount || 0,
      ordersToday,
      lowStockProducts,
    };
  }

  async getRevenue(period: string = 'month', startDate?: string, endDate?: string) {
    const now = new Date();
    let startDateObj: Date;
    let endDateObj: Date = now;

    // Calculate date range based on period
    switch (period) {
      case 'today':
        startDateObj = new Date(now.setHours(0, 0, 0, 0));
        break;
      case 'week':
        startDateObj = new Date(now);
        startDateObj.setDate(startDateObj.getDate() - 7);
        break;
      case 'month':
        startDateObj = new Date(now);
        startDateObj.setMonth(startDateObj.getMonth() - 1);
        break;
      case 'year':
        startDateObj = new Date(now);
        startDateObj.setFullYear(startDateObj.getFullYear() - 1);
        break;
      default:
        startDateObj = startDate ? new Date(startDate) : new Date(now.setMonth(now.getMonth() - 1));
        endDateObj = endDate ? new Date(endDate) : now;
    }

    const orders = await prisma.order.findMany({
      where: {
        createdAt: { gte: startDateObj, lte: endDateObj },
        status: { in: ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] },
      },
      select: {
        createdAt: true,
        totalAmount: true,
      },
    });

    // Group by date
    const revenueByDate: { [key: string]: number } = {};
    for (const order of orders) {
      const dateKey = order.createdAt.toISOString().split('T')[0];
      revenueByDate[dateKey] = (revenueByDate[dateKey] || 0) + Number(order.totalAmount);
    }

    return Object.entries(revenueByDate).map(([date, revenue]) => ({
      date,
      revenue,
    }));
  }

  async getTopProducts(limit: number = 10, period: string = 'month') {
    const now = new Date();
    let startDateObj: Date;

    switch (period) {
      case 'week':
        startDateObj = new Date(now.setDate(now.getDate() - 7));
        break;
      case 'month':
        startDateObj = new Date(now.setMonth(now.getMonth() - 1));
        break;
      case 'year':
        startDateObj = new Date(now.setFullYear(now.getFullYear() - 1));
        break;
      default:
        startDateObj = new Date(now.setMonth(now.getMonth() - 1));
    }

    const orderItems = await prisma.orderItem.findMany({
      where: {
        order: {
          createdAt: { gte: startDateObj },
          status: { in: ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] },
        },
      },
      include: {
        product: {
          include: {
            images: { where: { isPrimary: true } },
          },
        },
      },
    });

    // Group by product and calculate totals
    const productStats: { [key: string]: { product: any; quantity: number; revenue: number } } = {};

    for (const item of orderItems) {
      if (!productStats[item.productId]) {
        productStats[item.productId] = {
          product: item.product,
          quantity: 0,
          revenue: 0,
        };
      }
      productStats[item.productId].quantity += item.quantity;
      productStats[item.productId].revenue += Number(item.totalPrice);
    }

    // Sort by revenue and take top products
    const topProducts = Object.values(productStats)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, limit)
      .map(item => ({
        ...item.product,
        totalQuantity: item.quantity,
        totalRevenue: item.revenue,
      }));

    return topProducts;
  }

  async getTopCategories(limit: number = 10, period: string = 'month') {
    const now = new Date();
    let startDateObj: Date;

    switch (period) {
      case 'week':
        startDateObj = new Date(now.setDate(now.getDate() - 7));
        break;
      case 'month':
        startDateObj = new Date(now.setMonth(now.getMonth() - 1));
        break;
      case 'year':
        startDateObj = new Date(now.setFullYear(now.getFullYear() - 1));
        break;
      default:
        startDateObj = new Date(now.setMonth(now.getMonth() - 1));
    }

    const orderItems = await prisma.orderItem.findMany({
      where: {
        order: {
          createdAt: { gte: startDateObj },
          status: { in: ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] },
        },
      },
      include: {
        product: {
          include: {
            category: true,
          },
        },
      },
    });

    // Group by category
    const categoryStats: { [key: string]: { category: any; quantity: number; revenue: number } } = {};

    for (const item of orderItems) {
      const categoryId = item.product.categoryId;
      if (!categoryStats[categoryId]) {
        categoryStats[categoryId] = {
          category: item.product.category,
          quantity: 0,
          revenue: 0,
        };
      }
      categoryStats[categoryId].quantity += item.quantity;
      categoryStats[categoryId].revenue += Number(item.totalPrice);
    }

    // Sort by revenue and take top categories
    const topCategories = Object.values(categoryStats)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, limit)
      .map(item => ({
        ...item.category,
        totalQuantity: item.quantity,
        totalRevenue: item.revenue,
      }));

    return topCategories;
  }

  async getRecentOrders(limit: number = 10) {
    const orders = await prisma.order.findMany({
      include: {
        user: {
          select: { email: true, firstName: true, lastName: true },
        },
        items: true,
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return orders;
  }
}

export default new DashboardController();
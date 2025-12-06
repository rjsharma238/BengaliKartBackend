const express = require('express');
const router = express.Router();
const Order = require('../models/order');
const User = require('../models/user');
const Product = require('../models/product');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// GET dashboard stats
router.get('/dashboard', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    // Total orders
    const totalOrders = await Order.countDocuments();

    // Total revenue
    const revenueResult = await Order.aggregate([
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    const totalRevenue = revenueResult.length > 0 ? revenueResult[0].total : 0;

    // Total customers
    const totalCustomers = await User.countDocuments({ role: 'user' });

    // Pending orders
    const pendingOrders = await Order.countDocuments({ orderStatus: 'Pending' });

    // Delivered orders
    const deliveredOrders = await Order.countDocuments({ orderStatus: 'Delivered' });

    // Total products
    const totalProducts = await Product.countDocuments();

    // In-stock products
    const inStockProducts = await Product.countDocuments({ inStock: true });

    // Recent orders (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentOrders = await Order.countDocuments({ createdAt: { $gte: sevenDaysAgo } });

    // Sales data for chart (last 7 days)
    const salesData = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const startOfDay = new Date(date.setHours(0, 0, 0, 0));
      const endOfDay = new Date(date.setHours(23, 59, 59, 999));

      const dayOrders = await Order.find({
        createdAt: { $gte: startOfDay, $lte: endOfDay }
      });

      const dayRevenue = dayOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0);
      const dayOrderCount = dayOrders.length;

      salesData.push({
        date: startOfDay.toISOString().split('T')[0],
        sales: dayRevenue,
        orders: dayOrderCount
      });
    }

    // Product distribution by category
    const productDistribution = await Product.aggregate([
      {
        $lookup: {
          from: 'categories',
          localField: 'category',
          foreignField: '_id',
          as: 'categoryInfo'
        }
      },
      {
        $unwind: { path: '$categoryInfo', preserveNullAndEmptyArrays: true }
      },
      {
        $group: {
          _id: '$categoryInfo.name' || 'Uncategorized',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      },
      {
        $limit: 5
      }
    ]);

    res.status(200).json({
      message: 'Dashboard stats fetched successfully',
      data: {
        totalOrders,
        totalRevenue,
        totalCustomers,
        pendingOrders,
        deliveredOrders,
        totalProducts,
        inStockProducts,
        recentOrders,
        salesData,
        productDistribution: productDistribution.map(item => ({
          name: item._id,
          value: item.count
        }))
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Error fetching dashboard stats', error: err.message });
  }
});

// GET analytics data
router.get('/analytics', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    // Monthly sales data (last 12 months)
    const monthlySales = [];
    for (let i = 11; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);

      const monthOrders = await Order.find({
        createdAt: { $gte: startOfMonth, $lte: endOfMonth }
      });

      const monthRevenue = monthOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0);
      const monthOrderCount = monthOrders.length;

      monthlySales.push({
        month: startOfMonth.toLocaleString('default', { month: 'short', year: 'numeric' }),
        sales: monthRevenue,
        orders: monthOrderCount
      });
    }

    // Customer growth (last 12 months)
    const customerGrowth = [];
    for (let i = 11; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);

      const monthCustomers = await User.countDocuments({
        createdAt: { $gte: startOfMonth, $lte: endOfMonth },
        role: 'user'
      });

      customerGrowth.push({
        month: startOfMonth.toLocaleString('default', { month: 'short', year: 'numeric' }),
        customers: monthCustomers
      });
    }

    // Order status distribution
    const orderStatusDistribution = await Order.aggregate([
      {
        $group: {
          _id: '$orderStatus',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);

    res.status(200).json({
      message: 'Analytics data fetched successfully',
      data: {
        monthlySales,
        customerGrowth,
        orderStatusDistribution: orderStatusDistribution.map(item => ({
          status: item._id,
          count: item.count
        }))
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Error fetching analytics data', error: err.message });
  }
});

module.exports = router;
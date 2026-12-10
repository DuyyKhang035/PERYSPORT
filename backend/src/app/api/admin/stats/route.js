import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/database';
import Product from '@/lib/models/Product';
import Brand from '@/lib/models/Brand';
import Order from '@/lib/models/Order';
import { getAdminSession } from '@/lib/auth';

const TIMEZONE = 'Asia/Ho_Chi_Minh';
const REVENUE_STATUSES = ['confirmed', 'ready_to_ship', 'shipping', 'delivered', 'completed'];

function getVnTodayKey() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function buildDailySeries(dailyDocs, todayKey) {
  const byDay = new Map(dailyDocs.map((d) => [d._id, { revenue: d.revenue || 0, orders: d.orders || 0 }]));
  const [y, m, d] = todayKey.split('-').map(Number);
  const baseUtc = Date.UTC(y, m - 1, d);
  const keySet = new Set([todayKey]);

  for (let i = 13; i >= 0; i--) {
    const dt = new Date(baseUtc - i * 86400000);
    keySet.add(dt.toISOString().slice(0, 10));
  }
  for (const doc of dailyDocs) {
    if (doc._id) keySet.add(doc._id);
  }

  return Array.from(keySet)
    .sort()
    .slice(-15)
    .map((key) => {
      const [, mm, dd] = key.split('-');
      const item = byDay.get(key) || { revenue: 0, orders: 0 };
      return {
        key,
        label: `${dd}/${mm}`,
        revenue: item.revenue,
        orders: item.orders,
      };
    });
}

function buildMonthlySeries(monthlyDocs, yearKey) {
  const byMonth = new Map(monthlyDocs.map((d) => [d._id, { revenue: d.revenue || 0, orders: d.orders || 0 }]));
  const result = [];
  for (let month = 1; month <= 12; month++) {
    const key = `${yearKey}-${String(month).padStart(2, '0')}`;
    const item = byMonth.get(key) || { revenue: 0, orders: 0 };
    result.push({
      key,
      label: `T${month}`,
      revenue: item.revenue,
      orders: item.orders,
    });
  }
  return result;
}

function buildYearlySeries(yearlyDocs, yearKey) {
  const byYear = new Map(yearlyDocs.map((d) => [d._id, { revenue: d.revenue || 0, orders: d.orders || 0 }]));
  const years = new Set([yearKey, ...byYear.keys()]);
  return Array.from(years)
    .filter(Boolean)
    .sort()
    .map((key) => {
      const item = byYear.get(key) || { revenue: 0, orders: 0 };
      return {
        key,
        label: `Năm ${key}`,
        revenue: item.revenue,
        orders: item.orders,
      };
    });
}

function toProductSummary(product, totalStock) {
  return {
    _id: product._id,
    name: product.name,
    slug: product.slug,
    brand: product.brand || null,
    image: product.images?.[0] || '',
    salePrice: product.salePrice || product.originalPrice || 0,
    originalPrice: product.originalPrice || 0,
    soldCount: product.soldCount || 0,
    totalStock,
    createdAt: product.createdAt,
  };
}

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Không có quyền truy cập' }, { status: 401 });
    }

    await connectToDatabase();

    const [totalProducts, totalBrands, totalOrders, revenueFacet, recentOrders, allProducts] = await Promise.all([
      Product.countDocuments({}),
      Brand.countDocuments({}),
      Order.countDocuments({}),
      Order.aggregate([
        { $match: { orderStatus: { $in: REVENUE_STATUSES } } },
        {
          $facet: {
            totals: [
              { $group: { _id: null, totalRevenue: { $sum: '$totalAmount' }, totalOrders: { $sum: 1 } } },
            ],
            daily: [
              {
                $group: {
                  _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TIMEZONE } },
                  revenue: { $sum: '$totalAmount' },
                  orders: { $sum: 1 },
                },
              },
              { $sort: { _id: 1 } },
            ],
            monthly: [
              {
                $group: {
                  _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: TIMEZONE } },
                  revenue: { $sum: '$totalAmount' },
                  orders: { $sum: 1 },
                },
              },
              { $sort: { _id: 1 } },
            ],
            yearly: [
              {
                $group: {
                  _id: { $dateToString: { format: '%Y', date: '$createdAt', timezone: TIMEZONE } },
                  revenue: { $sum: '$totalAmount' },
                  orders: { $sum: 1 },
                },
              },
              { $sort: { _id: 1 } },
            ],
          },
        },
      ]),
      Order.find({}).sort({ createdAt: -1 }).limit(5).lean(),
      Product.find({}).populate('brand', 'name').sort({ createdAt: -1 }).lean(),
    ]);

    const facet = revenueFacet[0] || {};
    const totalRevenue = facet.totals?.[0]?.totalRevenue || 0;
    const todayKey = getVnTodayKey();
    const monthKey = todayKey.slice(0, 7);
    const yearKey = todayKey.slice(0, 4);

    const dailyMap = new Map((facet.daily || []).map((d) => [d._id, d]));
    const monthlyMap = new Map((facet.monthly || []).map((d) => [d._id, d]));
    const yearlyMap = new Map((facet.yearly || []).map((d) => [d._id, d]));

    const revenueSummary = {
      today: {
        revenue: dailyMap.get(todayKey)?.revenue || 0,
        orders: dailyMap.get(todayKey)?.orders || 0,
      },
      thisMonth: {
        revenue: monthlyMap.get(monthKey)?.revenue || 0,
        orders: monthlyMap.get(monthKey)?.orders || 0,
      },
      thisYear: {
        revenue: yearlyMap.get(yearKey)?.revenue || 0,
        orders: yearlyMap.get(yearKey)?.orders || 0,
      },
      total: totalRevenue,
    };

    const revenueSeries = {
      day: buildDailySeries(facet.daily || [], todayKey),
      month: buildMonthlySeries(facet.monthly || [], yearKey),
      year: buildYearlySeries(facet.yearly || [], yearKey),
    };

    const summarizedProducts = allProducts.map((p) => {
      const totalStock = p.variants ? p.variants.reduce((sum, v) => sum + (v.stock || 0), 0) : 0;
      return toProductSummary(p, totalStock);
    });

    const lowStockProducts = summarizedProducts
      .filter((p) => p.totalStock <= 10)
      .sort((a, b) => a.totalStock - b.totalStock)
      .slice(0, 5);

    const outOfStockAll = summarizedProducts.filter((p) => p.totalStock <= 0);
    const inStockAll = summarizedProducts
      .filter((p) => p.totalStock > 0)
      .sort((a, b) => b.totalStock - a.totalStock);

    const totalStockUnits = summarizedProducts.reduce((sum, p) => sum + p.totalStock, 0);

    const newProducts = summarizedProducts.slice(0, 5);
    const bestSellingProducts = [...summarizedProducts]
      .sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0))
      .slice(0, 5);

    return NextResponse.json({
      success: true,
      data: {
        totalProducts,
        totalBrands,
        totalOrders,
        totalRevenue,
        revenueSummary,
        revenueSeries,
        recentOrders,
        lowStockProducts,
        inventorySummary: {
          outOfStockCount: outOfStockAll.length,
          inStockCount: inStockAll.length,
          totalStockUnits,
        },
        outOfStockProducts: outOfStockAll.slice(0, 5),
        inStockProducts: inStockAll.slice(0, 5),
        newProducts,
        bestSellingProducts,
      },
    });
  } catch (error) {
    console.error('Fetch stats error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi máy chủ' }, { status: 500 });
  }
}

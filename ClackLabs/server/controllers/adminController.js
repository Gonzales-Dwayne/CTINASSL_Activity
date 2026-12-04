const bcrypt = require('bcryptjs');
const { getPasswordValidationError } = require('../utils/passwordValidation');
const { ObjectId } = require('mongodb');
const { normalizeEmail, slugify } = require('../utils/helpers');
const {
  parseProductInput,
} = require('../models/productModel');
const { refreshCategories } = require('../models/categoryModel');
const {
  ORDER_STATUSES,
  orderLookup,
} = require('../models/orderModel');
const {
  collection,
  users,
  products,
  categories,
  orders,
} = require('../models/collections');
const { recordAdminAudit } = require('../utils/adminAudit');
const { withAdminAccountLock } = require('../utils/adminLock');
const { getStoreSettings, saveStoreSettings } = require('../models/storeSettingsModel');

function pageOptions(req) {
  const page = Math.max(1, Math.min(10000, Number.parseInt(req.query.page, 10) || 1));
  const pageSize = Math.max(10, Math.min(100, Number.parseInt(req.query.pageSize, 10) || 50));
  return { page, pageSize, skip: (page - 1) * pageSize };
}
function safeRegex(value) { return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

async function stats(req, res, next) {
  try {
    const [productCount, categoryCount, userCount, orderCount, revenue, lowStock] =
      await Promise.all([
        products().countDocuments({ archived: { $ne: true } }),
        categories().countDocuments(),
        users().countDocuments(),
        orders().countDocuments(),
        orders()
          .aggregate([{ $match: { status: { $in: ['paid', 'packed', 'shipped', 'delivered'] } } }, { $group: { _id: null, total: { $sum: '$totalCents' } } }])
          .toArray(),
        products()
          .aggregate([
            { $match: { archived: { $ne: true } } },
            {
              $match: {
                $expr: {
                  $lte: ['$stock', { $ifNull: ['$lowStockThreshold', 5] }],
                },
              },
            },
            { $count: 'count' },
          ])
          .toArray(),
      ]);

    const from = req.query.from ? new Date(`${req.query.from}T00:00:00.000Z`) : null;
    const to = req.query.to ? new Date(`${req.query.to}T23:59:59.999Z`) : null;
    const match = { status: { $in: ['paid', 'packed', 'shipped', 'delivered'] } };
    if (from && Number.isFinite(from.getTime())) match.placedAt = { ...(match.placedAt || {}), $gte: from };
    if (to && Number.isFinite(to.getTime())) match.placedAt = { ...(match.placedAt || {}), $lte: to };
    const revenueByDay = await orders().aggregate([
      { $match: match },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$placedAt' } }, revenueCents: { $sum: '$totalCents' }, orderCount: { $sum: 1 } } },
      { $sort: { _id: 1 } }, { $limit: 366 },
    ]).toArray();

    return res.json({
      products: productCount,
      categories: categoryCount,
      users: userCount,
      orders: orderCount,
      lowStock: lowStock[0]?.count || 0,
      revenueCents: revenue[0]?.total || 0,
      revenueByDay,
    });
  } catch (error) {
    return next(error);
  }
}

async function readSettings(req, res, next) {
  try { return res.json(await getStoreSettings()); } catch (error) { return next(error); }
}

async function updateSettings(req, res, next) {
  try {
    const storeName = String(req.body?.storeName || '').trim();
    const taxRate = Number(req.body?.taxRate);
    const source = req.body?.shippingMethods || {};
    if (storeName.length < 2 || storeName.length > 80) return res.status(400).json({ error: 'Store name must be 2 to 80 characters.' });
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 0.25) return res.status(400).json({ error: 'Tax rate must be between 0% and 25%.' });
    const shippingMethods = {};
    for (const key of ['standard', 'express']) {
      const method = source[key] || {};
      const priceCents = Number(method.priceCents);
      const threshold = method.freeThresholdCents === '' || method.freeThresholdCents == null ? null : Number(method.freeThresholdCents);
      if (!Number.isInteger(priceCents) || priceCents < 0 || priceCents > 100000000 || (threshold !== null && (!Number.isInteger(threshold) || threshold < 0 || threshold > 100000000))) {
        return res.status(400).json({ error: `Enter valid centavo amounts for ${key} shipping.` });
      }
      shippingMethods[key] = { label: String(method.label || (key === 'standard' ? 'Standard delivery' : 'Express delivery')).trim().slice(0, 60), priceCents, freeThresholdCents: threshold };
    }
    const settings = await saveStoreSettings({ storeName, currency: 'PHP', taxRate, shippingMethods });
    await recordAdminAudit(req, 'settings.updated', 'settings', 'store', { storeName, taxRate, shippingMethods });
    return res.json(settings);
  } catch (error) { return next(error); }
}

async function listAudit(req, res, next) {
  try {
    const page = Math.max(1, Math.min(10000, Number.parseInt(req.query.page, 10) || 1));
    const pageSize = Math.max(10, Math.min(100, Number.parseInt(req.query.pageSize, 10) || 50));
    const term = String(req.query.q || '').trim().slice(0, 80);
    const filter = term ? { $or: [
      { action: { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { targetType: { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { targetId: { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { actorEmail: { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
    ] } : {};
    const [total, items] = await Promise.all([
      collection('admin_audit').countDocuments(filter),
      collection('admin_audit').find(filter, { projection: { _id: 0 } }).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
    ]);
    return res.json({ items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
  } catch (error) { return next(error); }
}

async function listProducts(req, res, next) {
  try {
    const { page, pageSize, skip } = pageOptions(req);
    const term = String(req.query.q || '').trim().slice(0, 100);
    const filter = term ? { $or: ['name', 'category', 'description', 'sku', 'barcode'].map((field) => ({ [field]: { $regex: safeRegex(term), $options: 'i' } })) } : {};
    const [total, list] = await Promise.all([
      products().countDocuments(filter),
      products().find(filter).sort({ sortOrder: 1, name: 1 }).skip(skip).limit(pageSize).toArray(),
    ]);
    return res.json({ items: list, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
  } catch (error) {
    return next(error);
  }
}

async function listCategories(req, res, next) {
  try {
    const { page, pageSize, skip } = pageOptions(req);
    const term = String(req.query.q || '').trim().slice(0, 80);
    const filter = term ? { $or: ['name', 'description'].map((field) => ({ [field]: { $regex: safeRegex(term), $options: 'i' } })) } : {};
    const [total, list] = await Promise.all([
      categories().countDocuments(filter),
      categories().find(filter).sort({ sortOrder: 1, name: 1 }).skip(skip).limit(pageSize).toArray(),
    ]);
    return res.json({ items: list, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
  } catch (error) {
    return next(error);
  }
}

async function createCategory(req, res, next) {
  try {
    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim();
    const image = String(req.body?.image || '').trim();
    const sortOrder = Number(req.body?.sortOrder ?? 0);

    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({ error: 'Category name must be between 2 and 60 characters.' });
    }
    if (description.length > 500) {
      return res.status(400).json({ error: 'Category description must be 500 characters or fewer.' });
    }
    if (!Number.isInteger(sortOrder)) {
      return res.status(400).json({ error: 'Sort order must be a whole number.' });
    }
    if (await categories().findOne({ name })) {
      return res.status(409).json({ error: 'A category with that name already exists.' });
    }

    const category = {
      _id: slugify(name) || `category-${Date.now()}`,
      name,
      description,
      image: image
        ? /^https?:\/\//i.test(image)
          ? image
          : image.startsWith('/')
            ? image
            : `/${image}`
        : '',
      productCount: 0,
      sortOrder,
      updatedAt: new Date().toISOString(),
    };
    await categories().insertOne(category);
    await recordAdminAudit(req, 'category.created', 'category', category._id, { name: category.name });
    return res.status(201).json(category);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'A category with that name already exists.' });
    }
    return next(error);
  }
}

async function updateCategory(req, res, next) {
  try {
    const category = await categories().findOne({ _id: req.params.id });
    if (!category) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    const name = String(req.body?.name ?? category.name).trim();
    const description = String(req.body?.description ?? category.description ?? '').trim();
    const image = String(req.body?.image ?? category.image ?? '').trim();
    const sortOrder = Number(req.body?.sortOrder ?? category.sortOrder ?? 0);

    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({ error: 'Category name must be between 2 and 60 characters.' });
    }
    if (description.length > 500) {
      return res.status(400).json({ error: 'Category description must be 500 characters or fewer.' });
    }
    if (!Number.isInteger(sortOrder)) {
      return res.status(400).json({ error: 'Sort order must be a whole number.' });
    }
    const duplicate = await categories().findOne({ name, _id: { $ne: category._id } });
    if (duplicate) {
      return res.status(409).json({ error: 'A category with that name already exists.' });
    }

    if (name !== category.name) {
      await products().updateMany({ category: category.name }, { $set: { category: name } });
    }
    await categories().updateOne(
      { _id: category._id },
      {
        $set: {
          name,
          description,
          image: image
            ? /^https?:\/\//i.test(image)
              ? image
              : image.startsWith('/')
                ? image
                : `/${image}`
            : '',
          sortOrder,
          updatedAt: new Date().toISOString(),
        },
      },
    );
    await refreshCategories();
    await recordAdminAudit(req, 'category.updated', 'category', category._id, { name });
    return res.json(await categories().findOne({ _id: category._id }));
  } catch (error) {
    return next(error);
  }
}

async function deleteCategory(req, res, next) {
  try {
    const category = await categories().findOne({ _id: req.params.id });
    if (!category) {
      return res.status(404).json({ error: 'Category not found.' });
    }
    const productCount = await products().countDocuments({ category: category.name });
    if (productCount > 0) {
      return res.status(400).json({
        error: `Move or archive the ${productCount} product${productCount === 1 ? '' : 's'} in this category first.`,
      });
    }
    await categories().deleteOne({ _id: category._id });
    await recordAdminAudit(req, 'category.deleted', 'category', category._id, { name: category.name });
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
}

async function createProduct(req, res, next) {
  try {
    const input = await parseProductInput(req.body);
    const base = slugify(input.name) || `product-${Date.now()}`;
    let id = base;
    let suffix = 2;
    while (await products().findOne({ _id: id })) {
      id = `${base}-${suffix}`;
      suffix += 1;
    }

    const now = new Date().toISOString();
    const last = await products()
      .find({}, { projection: { sortOrder: 1 } })
      .sort({ sortOrder: -1 })
      .limit(1)
      .toArray();

    const product = {
      _id: id,
      id,
      slug: id,
      ...input,
      currency: 'PHP',
      archived: false,
      sourceUrl: null,
      detailsUpdatedAt: now,
      sortOrder: (last[0]?.sortOrder || 0) + 1,
      createdAt: now,
      updatedAt: now,
    };

    await products().insertOne(product);
    await recordAdminAudit(req, 'product.created', 'product', product._id, { name: product.name });
    await refreshCategories();
    return res.status(201).json(product);
  } catch (error) {
    if (
      error.message.includes('Product name') ||
      error.message.includes('category') ||
      error.message.includes('Price') ||
      error.message.includes('Stock') ||
      error.message.includes('Description') ||
      error.message.includes('Low-stock') ||
      error.message.includes('SKU')
    ) {
      return res.status(400).json({ error: error.message });
    }
    return next(error);
  }
}

async function updateProduct(req, res, next) {
  try {
    const existing = await products().findOne({
      $or: [{ _id: req.params.id }, { slug: req.params.id }],
    });
    if (!existing) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const input = await parseProductInput(req.body, existing);
    const update = {
      ...input,
      updatedAt: new Date().toISOString(),
    };
    await products().updateOne({ _id: existing._id }, { $set: update });
    await recordAdminAudit(req, 'product.updated', 'product', existing._id, { name: input.name });
    await refreshCategories();
    return res.json(await products().findOne({ _id: existing._id }));
  } catch (error) {
    if (
      error.message.includes('Product name') ||
      error.message.includes('category') ||
      error.message.includes('Price') ||
      error.message.includes('Stock') ||
      error.message.includes('Description') ||
      error.message.includes('Low-stock') ||
      error.message.includes('SKU')
    ) {
      return res.status(400).json({ error: error.message });
    }
    return next(error);
  }
}

function uploadImage(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'Choose an image to upload.' });
  }
  return res.status(201).json({
    url: `/uploads/${req.file.filename}`,
    filename: req.file.filename,
  });
}

async function bulkArchive(req, res, next) {
  try {
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.map((value) => String(value)).filter(Boolean)
      : [];
    const archived = Boolean(req.body?.archived);
    if (ids.length === 0) {
      return res.status(400).json({ error: 'Select at least one product.' });
    }
    const result = await products().updateMany(
      { _id: { $in: ids } },
      { $set: { archived, updatedAt: new Date().toISOString() } },
    );
    await refreshCategories();
    await recordAdminAudit(req, 'products.bulk_archive', 'product', ids.join(','), { archived, count: result.modifiedCount });
    return res.json({ ok: true, updated: result.modifiedCount, archived });
  } catch (error) {
    return next(error);
  }
}

async function archiveProduct(req, res, next) {
  try {
    const result = await products().updateOne(
      { $or: [{ _id: req.params.id }, { slug: req.params.id }] },
      { $set: { archived: true, updatedAt: new Date().toISOString() } },
    );
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    await recordAdminAudit(req, 'product.archived', 'product', req.params.id, {});
    await refreshCategories();
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
}

async function restoreProduct(req, res, next) {
  try {
    const result = await products().updateOne(
      { $or: [{ _id: req.params.id }, { slug: req.params.id }] },
      { $set: { archived: false, updatedAt: new Date().toISOString() } },
    );
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    await recordAdminAudit(req, 'product.restored', 'product', req.params.id, {});
    await refreshCategories();
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
}

async function duplicateProduct(req, res, next) {
  try {
    const product = await products().findOne({
      $or: [{ _id: req.params.id }, { slug: req.params.id }],
    });
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const base = slugify(`${product.name} copy`) || `product-copy-${Date.now()}`;
    let id = base;
    let suffix = 2;
    while (await products().findOne({ _id: id })) {
      id = `${base}-${suffix}`;
      suffix += 1;
    }

    const now = new Date().toISOString();
    const last = await products()
      .find({}, { projection: { sortOrder: 1 } })
      .sort({ sortOrder: -1 })
      .limit(1)
      .toArray();
    const copy = {
      ...product,
      _id: id,
      id,
      slug: id,
      name: `${product.name} Copy`,
      stock: 0,
      featured: false,
      archived: false,
      sku: '',
      barcode: '',
      sortOrder: (last[0]?.sortOrder || 0) + 1,
      createdAt: now,
      updatedAt: now,
    };
    await products().insertOne(copy);
    await recordAdminAudit(req, 'product.duplicated', 'product', copy._id, { sourceId: product._id, name: copy.name });
    await refreshCategories();
    return res.status(201).json(copy);
  } catch (error) {
    return next(error);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const result = await products().deleteOne({
      $or: [{ _id: req.params.id }, { slug: req.params.id }],
    });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    await recordAdminAudit(req, 'product.deleted', 'product', req.params.id, {});
    await refreshCategories();
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
}

async function listOrders(req, res, next) {
  try {
    const { page, pageSize, skip } = pageOptions(req);
    const term = String(req.query.q || '').trim().slice(0, 100);
    const match = {};
    if (term) match.$or = ['orderNumber', 'contactEmail', 'status'].map((field) => ({ [field]: { $regex: safeRegex(term), $options: 'i' } }));
    const from = req.query.from ? new Date(`${req.query.from}T00:00:00.000Z`) : null;
    const to = req.query.to ? new Date(`${req.query.to}T23:59:59.999Z`) : null;
    if ((from && Number.isFinite(from.getTime())) || (to && Number.isFinite(to.getTime()))) match.placedAt = { ...(from && Number.isFinite(from.getTime()) ? { $gte: from } : {}), ...(to && Number.isFinite(to.getTime()) ? { $lte: to } : {}) };
    const [total, list] = await Promise.all([
      orders().countDocuments(match),
      orders().aggregate([
      { $match: match },
      { $sort: { placedAt: -1 } },
      { $skip: skip }, { $limit: pageSize },
      { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'customer' } },
      { $unwind: { path: '$customer', preserveNullAndEmptyArrays: true } },
      { $project: { 'customer.passwordHash': 0, 'customer.cart': 0, 'customer.wishlist': 0, 'customer.emailVerificationTokenHash': 0, 'customer.emailVerificationExpiresAt': 0, 'customer.sessionVersion': 0 } },
      { $set: { customerName: '$customer.name', customerEmail: { $ifNull: ['$customer.email', '$contactEmail'] } } },
      { $unset: 'customer' },
    ]).toArray(),
    ]);
    return res.json({ items: list, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
  } catch (error) {
    return next(error);
  }
}

async function updateOrder(req, res, next) {
  try {
    const order = await orders().findOne(orderLookup(req.params.id));
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const changes = {};
    const currentStatus = order.status || 'pending';
    const status = req.body?.status === undefined ? currentStatus : String(req.body.status).toLowerCase();
    if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ error: 'Choose a valid order status.' });
    const transitions = {
      pending: ['paid', 'cancelled'], paid: ['packed'], packed: ['shipped'],
      shipped: ['delivered'], delivered: [], cancelled: [],
    };
    if (status !== currentStatus && !transitions[currentStatus]?.includes(status)) {
      return res.status(400).json({ error: `Order cannot move from ${currentStatus} to ${status}.` });
    }
    if (status !== currentStatus) changes.status = status;
    for (const [field, maxLength] of [['internalNote', 2000], ['fulfillmentNote', 2000], ['trackingNumber', 120], ['carrier', 80]]) {
      if (req.body?.[field] === undefined) continue;
      const value = String(req.body[field]).trim();
      if (value.length > maxLength) return res.status(400).json({ error: `${field} must be ${maxLength} characters or fewer.` });
      changes[field] = value;
    }
    if (Object.keys(changes).length > 0) {
      const now = new Date();
      changes.updatedAt = now.toISOString();
      const update = { $set: changes };
      if (status !== currentStatus) {
        update.$push = { statusHistory: { $each: [{ from: currentStatus, to: status, by: req.user._id, at: now }], $slice: -50 } };
      }
      const saved = await orders().updateOne({ _id: order._id, status: order.status ?? null }, update);
      if (saved.matchedCount === 0) return res.status(409).json({ error: 'The order changed while you were editing it. Refresh and try again.' });
      if (status === 'cancelled' && currentStatus !== 'cancelled') {
        for (const item of order.items || []) {
          const productId = String(item.productId || '');
          const quantity = Number(item.qty || item.quantity || 0);
          if (productId && quantity > 0) await products().updateOne({ _id: productId }, { $inc: { stock: quantity } });
        }
      }
      await recordAdminAudit(req, status !== currentStatus ? 'order.status' : 'order.updated', 'order', order.orderNumber || order._id, {
        status: status !== currentStatus ? { from: currentStatus, to: status } : undefined,
        fields: Object.keys(changes).filter((field) => field !== 'updatedAt'),
      });
    }
    return res.json(await orders().findOne({ _id: order._id }));
  } catch (error) {
    return next(error);
  }
}

async function deleteOrder(req, res, next) {
  try {
    const target = await orders().findOne(orderLookup(req.params.id));
    if (!target) return res.status(404).json({ error: 'Order not found.' });
    const result = await orders().deleteOne({ _id: target._id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    await recordAdminAudit(req, 'order.deleted', 'order', target.orderNumber || target._id, {});
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
}

async function listUsers(req, res, next) {
  try {
    const { page, pageSize, skip } = pageOptions(req);
    const term = String(req.query.q || '').trim().slice(0, 100);
    const filter = term ? { $or: ['name', 'email', 'role'].map((field) => ({ [field]: { $regex: safeRegex(term), $options: 'i' } })) } : {};
    const [total, list] = await Promise.all([
      users().countDocuments(filter),
      users().aggregate([
      { $match: filter },
      { $set: {
        cartCount: { $size: { $ifNull: ['$cart', []] } },
        wishlistCount: { $size: { $ifNull: ['$wishlist', []] } },
      } },
      { $project: {
        passwordHash: 0, cart: 0, wishlist: 0, sessionVersion: 0,
        emailVerificationTokenHash: 0, emailVerificationExpiresAt: 0,
      } },
      { $sort: { name: 1 } },
      { $skip: skip }, { $limit: pageSize },
    ]).toArray(),
    ]);
    const enriched = await Promise.all(list.map(async (user) => {
      const [summary, recentOrders, auditHistory] = await Promise.all([
        orders().aggregate([
          { $match: { userId: user._id } },
          { $group: { _id: null, count: { $sum: 1 }, lifetimeValueCents: { $sum: { $cond: [{ $in: ['$status', ['paid', 'packed', 'shipped', 'delivered']] }, '$totalCents', 0] } } } },
        ]).toArray(),
        orders().find({ userId: user._id }, { projection: { orderNumber: 1, totalCents: 1, status: 1, placedAt: 1 } }).sort({ placedAt: -1 }).limit(5).toArray(),
        collection('admin_audit').find({ targetType: 'customer', targetId: user._id.toString() }, { projection: { actorEmail: 1, action: 1, details: 1, createdAt: 1 } }).sort({ createdAt: -1 }).limit(20).toArray(),
      ]);
      return {
        ...user,
        id: user._id.toString(),
        cartCount: user.cartCount || 0,
        wishlistCount: user.wishlistCount || 0,
        orderCount: summary[0]?.count || 0,
        lifetimeValueCents: summary[0]?.lifetimeValueCents || 0,
        recentOrders,
        auditHistory,
        accountStatus: user.disabledAt ? 'suspended' : 'active',
      };
    }));
    return res.json({ items: enriched, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
  } catch (error) {
    return next(error);
  }
}

async function createCustomer(req, res, next) {
  try {
    const name = String(req.body?.name || '').trim();
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || '');
    if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    const passwordError = getPasswordValidationError(password);
    if (passwordError) return res.status(400).json({ error: passwordError });
    const now = new Date();
    const user = {
      name, email, passwordHash: await bcrypt.hash(password, 10), role: 'customer',
      sessionVersion: 0, cart: [], wishlist: [], addresses: [], emailVerifiedAt: now,
      createdAt: now, updatedAt: now,
    };
    const result = await users().insertOne(user);
    await recordAdminAudit(req, 'customer.created', 'customer', result.insertedId, { email });
    const { passwordHash, sessionVersion, cart, wishlist, ...safe } = user;
    return res.status(201).json({ ...safe, _id: result.insertedId, id: result.insertedId.toString(), cartCount: 0, wishlistCount: 0, orderCount: 0, lifetimeValueCents: 0, recentOrders: [], auditHistory: [], accountStatus: 'active' });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'Another account already uses that email.' });
    return next(error);
  }
}

async function updateUser(req, res, next) {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid customer id.' });
    }

    const target = await users().findOne({ _id: new ObjectId(req.params.id) });
    if (!target) {
      return res.status(404).json({ error: 'Customer not found.' });
    }

    const isSelf = target._id.equals(req.user._id);
    const role = req.body?.role ?? target.role;
    if (!['customer', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Choose a valid account role.' });
    }
    if (isSelf && role !== target.role) {
      return res.status(400).json({ error: 'You cannot change your own role.' });
    }
    const requestedStatus = req.body?.status ?? (target.disabledAt ? 'suspended' : 'active');
    if (!['active', 'suspended'].includes(requestedStatus)) return res.status(400).json({ error: 'Choose a valid account status.' });
    const willDisable = requestedStatus === 'suspended';
    if (isSelf && willDisable) return res.status(400).json({ error: 'You cannot suspend your own account.' });

    const name = String(req.body?.name ?? target.name).trim();
    const email = normalizeEmail(req.body?.email ?? target.email);
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const duplicate = await users().findOne({
      email,
      _id: { $ne: target._id },
    });
    if (duplicate) {
      return res.status(409).json({ error: 'Another account already uses that email.' });
    }

    const changes = { name, email, role, updatedAt: new Date().toISOString() };
    if (willDisable) changes.disabledAt = target.disabledAt || new Date();
    const applyUpdate = async () => {
      const current = await users().findOne({ _id: target._id });
      if (!current) return { error: 'Customer not found.' };
      if (current.role === 'admin' && (role !== 'admin' || willDisable) && !current.disabledAt) {
        const adminCount = await users().countDocuments({ role: 'admin', disabledAt: null });
        if (adminCount <= 1) return { error: 'The last active administrator cannot be demoted or suspended.' };
      }
      const update = { $set: changes };
      if (!willDisable) update.$unset = { disabledAt: '' };
      if (current.role !== role || Boolean(current.disabledAt) !== willDisable) update.$inc = { sessionVersion: 1 };
      await users().updateOne({ _id: target._id }, update);
      return { ok: true };
    };
    const result = await withAdminAccountLock(applyUpdate);
    if (result.error) return res.status(400).json({ error: result.error });
    await recordAdminAudit(req, 'customer.updated', 'customer', target._id, { name, email, role, accountStatus: requestedStatus });
    const updated = await users().findOne({ _id: target._id });
    const { passwordHash, emailVerificationTokenHash, emailVerificationExpiresAt, sessionVersion, cart, wishlist, ...safeUser } = updated;
    return res.json({
      ...safeUser,
      id: updated._id.toString(),
      cartCount: Array.isArray(updated.cart) ? updated.cart.length : 0,
      wishlistCount: Array.isArray(updated.wishlist) ? updated.wishlist.length : 0,
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteUser(req, res, next) {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid customer id.' });
    }

    const target = await users().findOne({ _id: new ObjectId(req.params.id) });
    if (!target) {
      return res.status(404).json({ error: 'Customer not found.' });
    }
    if (target._id.equals(req.user._id)) {
      return res.status(400).json({ error: 'You cannot delete your own account.' });
    }
    const performDelete = async () => {
      const current = await users().findOne({ _id: target._id });
      if (current?.role === 'admin') {
        const adminCount = await users().countDocuments({ role: 'admin', disabledAt: null });
        if (adminCount <= 1) return false;
      }
      await users().deleteOne({ _id: target._id });
      return true;
    };
    const deleted = await withAdminAccountLock(performDelete);
    if (!deleted) return res.status(400).json({ error: 'The last active administrator cannot be deleted.' });
    await recordAdminAudit(req, 'customer.deleted', 'customer', target._id, { email: target.email });
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
}

async function resetUserPassword(req, res, next) {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid customer id.' });
    }

    const password = String(req.body?.password || '');
    const passwordError = getPasswordValidationError(password);
    if (passwordError) return res.status(400).json({ error: passwordError });

    const target = await users().findOne({ _id: new ObjectId(req.params.id) });
    if (!target) {
      return res.status(404).json({ error: 'Customer not found.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await users().updateOne(
      { _id: target._id },
      {
        $set: {
          passwordHash,
          passwordChangedAt: new Date(),
          updatedAt: new Date().toISOString(),
        },
        $inc: { sessionVersion: 1 },
      },
    );
    await recordAdminAudit(req, 'customer.password_reset', 'customer', target._id, {});
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  stats,
  readSettings,
  updateSettings,
  listAudit,
  listProducts,
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  createProduct,
  updateProduct,
  uploadImage,
  bulkArchive,
  archiveProduct,
  restoreProduct,
  duplicateProduct,
  deleteProduct,
  listOrders,
  updateOrder,
  deleteOrder,
  listUsers,
  createCustomer,
  updateUser,
  deleteUser,
  resetUserPassword,
};

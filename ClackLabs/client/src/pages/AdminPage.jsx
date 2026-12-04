import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE_URL } from '../config';
import { useProfile } from '../context/ProfileContext';
import styles from './AdminPage.module.css';
import { getPasswordValidationError, PASSWORD_REQUIREMENTS } from '../utils/passwordValidation';
import { formatPesos } from '../utils/money';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'products', label: 'Products' },
  { id: 'categories', label: 'Categories' },
  { id: 'orders', label: 'Orders' },
  { id: 'customers', label: 'Customers' },
  { id: 'settings', label: 'Settings' },
  { id: 'audit', label: 'Activity log' },
];

const TAB_ICONS = {
  overview: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  products: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9" /></>,
  categories: <><path d="M4 5h16M4 12h16M4 19h16" /><circle cx="8" cy="5" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="10" cy="19" r="1" /></>,
  orders: <><path d="M6 3h12v18l-6-3-6 3V3Z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  customers: <><circle cx="9" cy="8" r="4" /><path d="M2 21v-2a7 7 0 0 1 14 0v2m1-16a4 4 0 0 1 0 7m2 2a5 5 0 0 1 3 5v2" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19 13.5a7.5 7.5 0 0 0 0-3l2-1.5-2-3.5-2.4 1a8 8 0 0 0-2.6-1.5L13.6 2h-3.2L10 5a8 8 0 0 0-2.6 1.5L5 5.5 3 9l2 1.5a7.5 7.5 0 0 0 0 3L3 15l2 3.5 2.4-1A8 8 0 0 0 10 19l.4 3h3.2l.4-3a8 8 0 0 0 2.6-1.5l2.4 1 2-3.5-2-1.5Z" transform="translate(0 -1) scale(.94)" /></>,
  audit: <><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></>,
};

const EMPTY_CATEGORY = {
  name: '',
  description: '',
  image: '',
  sortOrder: 0,
};

const EMPTY_FORM = {
  name: '',
  category: 'Keyboards',
  price: '',
  stock: '',
  image: '/images/Flow84.webp',
  imageAlt: '',
  galleryText: '',
  description: '',
  featured: false,
  detailsText: '',
  specsText: '',
  sku: '',
  barcode: '',
  lowStockThreshold: '5',
  restockNote: '',
};

const ORDER_TRANSITIONS = {
  pending: ['paid', 'cancelled'],
  paid: ['packed'],
  packed: ['shipped'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

const money = (value) =>
  formatPesos(value);

const imageUrl = (image) => {
  const value = image || '/images/Flow84.webp';
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_BASE_URL}${value.startsWith('/') ? value : `/${value}`}`;
};

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
};

function AdminPasswordInput({ value, onChange, ...inputProps }) {
  const [visible, setVisible] = useState(false);

  return (
    <span className={styles.passwordInputWrap}>
      <input {...inputProps} type={visible ? 'text' : 'password'} value={value} onChange={onChange} />
      <button
        className={styles.passwordToggle}
        type="button"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8" />
            <path d="M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 8.7 4.2 9.5 6-.3.7-1.2 2-2.7 3.5M6.2 6.2C3.9 7.6 2.8 9.6 2.5 11c.8 1.8 4.3 6 9.5 6 1 0 1.9-.2 2.8-.5" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </span>
  );
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (character !== '\r') {
      field += character;
    }
  }
  if (field || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((entry) => entry.some((value) => value.trim()));
}

function AdminPage({ onNavigate }) {
  const { profile, token, authLoading, signOut } = useProfile();
  const [tab, setTab] = useState('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [busy, setBusy] = useState('');
  const [orderEditor, setOrderEditor] = useState(null);
  const [orderForm, setOrderForm] = useState({ internalNote: '', fulfillmentNote: '', trackingNumber: '', carrier: '' });
  const [orderFrom, setOrderFrom] = useState('');
  const [orderTo, setOrderTo] = useState('');
  const [customerEditor, setCustomerEditor] = useState(null);
  const [customerForm, setCustomerForm] = useState({ name: '', email: '', role: 'customer' });
  const [customerSaving, setCustomerSaving] = useState(false);
  const [customerError, setCustomerError] = useState('');
  const [newCustomerPassword, setNewCustomerPassword] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ password: '', confirm: '' });
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [categoryEditor, setCategoryEditor] = useState(null);
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY);
  const [categorySaving, setCategorySaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [storeSettings, setStoreSettings] = useState({ storeName: 'ClackLabs', currency: 'PHP', taxRate: 0.08, shippingMethods: { standard: { label: 'Standard delivery', priceCents: 51168, freeThresholdCents: 639600 }, express: { label: 'Express delivery', priceCents: 115128, freeThresholdCents: null } } });
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [analyticsFrom, setAnalyticsFrom] = useState('');
  const [analyticsTo, setAnalyticsTo] = useState('');
  const [auditData, setAuditData] = useState({ items: [], total: 0, page: 1, totalPages: 0 });
  const [auditQuery, setAuditQuery] = useState('');
  const [page, setPage] = useState({ products: 1, categories: 1, orders: 1, customers: 1 });
  const [pageInfo, setPageInfo] = useState({ products: { total: 0, totalPages: 1 }, categories: { total: 0, totalPages: 1 }, orders: { total: 0, totalPages: 1 }, customers: { total: 0, totalPages: 1 } });
  const [orderQuery, setOrderQuery] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');
  const [categoryQuery, setCategoryQuery] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const confirmationResolver = useRef(null);

  const askConfirmation = (message) => new Promise((resolve) => {
    confirmationResolver.current = resolve;
    setConfirmation(message);
  });
  const resolveConfirmation = (accepted) => {
    confirmationResolver.current?.(accepted);
    confirmationResolver.current = null;
    setConfirmation(null);
  };

  const refreshStoreActivity = useCallback(async () => {
    if (!token) return;
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [ordersResponse, productsResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/api/admin/orders?page=${page.orders}&pageSize=25&q=${encodeURIComponent(orderQuery)}&from=${orderFrom}&to=${orderTo}`, { headers }),
        fetch(`${API_BASE_URL}/api/admin/products?page=${page.products}&pageSize=25&q=${encodeURIComponent(query)}`, { headers }),
      ]);
      if (!ordersResponse.ok || !productsResponse.ok) return;
      const [nextOrders, nextProducts] = await Promise.all([
        ordersResponse.json(),
        productsResponse.json(),
      ]);
      setOrders(nextOrders.items || nextOrders);
      setProducts(nextProducts.items || nextProducts);
    } catch {
      // Keep the current list visible if a background refresh fails.
    }
  }, [token, page, query, orderFrom, orderTo, orderQuery]);

  const loadData = useCallback(async () => {
    if (!token) return;

    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [statsResponse, productsResponse, ordersResponse, usersResponse, categoriesResponse, settingsResponse] =
        await Promise.all([
          fetch(`${API_BASE_URL}/api/admin/stats`, { headers }),
          fetch(`${API_BASE_URL}/api/admin/products?page=${page.products}&pageSize=25&q=${encodeURIComponent(query)}`, { headers }),
          fetch(`${API_BASE_URL}/api/admin/orders?page=${page.orders}&pageSize=25&q=${encodeURIComponent(orderQuery)}&from=${orderFrom}&to=${orderTo}`, { headers }),
          fetch(`${API_BASE_URL}/api/admin/users?page=${page.customers}&pageSize=25&q=${encodeURIComponent(customerQuery)}`, { headers }),
          fetch(`${API_BASE_URL}/api/admin/categories?page=${page.categories}&pageSize=25&q=${encodeURIComponent(categoryQuery)}`, { headers }),
          fetch(`${API_BASE_URL}/api/admin/settings`, { headers }),
        ]);

      const responses = [
        statsResponse,
        productsResponse,
        ordersResponse,
        usersResponse,
        categoriesResponse,
        settingsResponse,
      ];
      if (responses.some((response) => !response.ok)) {
        const failed = responses.find((response) => !response.ok);
        const payload = await failed.json().catch(() => ({}));
        throw new Error(payload.error || 'Unable to load the admin dashboard.');
      }

      const [statsData, productsData, ordersData, usersData, categoriesData, settingsData] =
        await Promise.all(responses.map((response) => response.json()));

      setStats(statsData);
      const unpack = (value) => Array.isArray(value) ? { items: value, total: value.length, totalPages: 1 } : value;
      const productPageData = unpack(productsData);
      const orderPageData = unpack(ordersData);
      const customerPageData = unpack(usersData);
      const categoryPageData = unpack(categoriesData);
      setProducts(productPageData.items);
      setOrders(orderPageData.items);
      setCustomers(customerPageData.items);
      setCategories(categoryPageData.items);
      setPageInfo({ products: productPageData, orders: orderPageData, customers: customerPageData, categories: categoryPageData });
      setStoreSettings(settingsData);
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [token, page, query, orderFrom, orderTo, orderQuery, customerQuery, categoryQuery]);

  const loadAnalytics = useCallback(async () => {
    if (!token) return;
    const params = new URLSearchParams();
    if (analyticsFrom) params.set('from', analyticsFrom);
    if (analyticsTo) params.set('to', analyticsTo);
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/stats?${params}`, { headers: { Authorization: `Bearer ${token}` } });
      if (response.ok) setStats(await response.json());
    } catch { /* retain the last chart while offline */ }
  }, [token, analyticsFrom, analyticsTo]);

  const saveStoreSettings = async (event) => {
    event.preventDefault();
    setSettingsSaving(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/settings`, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(storeSettings) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Could not save store settings.');
      setStoreSettings(payload);
      setNotice('Store settings saved.');
    } catch (saveError) { setError(saveError.message); }
    finally { setSettingsSaving(false); }
  };

  const loadAudit = useCallback(async (page = 1) => {
    if (!token) return;
    const params = new URLSearchParams({ page: String(page), pageSize: '50' });
    if (auditQuery.trim()) params.set('q', auditQuery.trim());
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/audit?${params}`, { headers: { Authorization: `Bearer ${token}` } });
      if (response.ok) setAuditData(await response.json());
    } catch { /* the dashboard remains usable if logs cannot load */ }
  }, [token, auditQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadAnalytics(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAnalytics]);
  useEffect(() => {
    if (tab !== 'audit') return undefined;
    const timer = window.setTimeout(() => { void loadAudit(1); }, 0);
    return () => window.clearTimeout(timer);
  }, [tab, loadAudit]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!token) return undefined;
    const timer = window.setTimeout(loadData, 180);
    return () => window.clearTimeout(timer);
  }, [token, loadData]);

  useEffect(() => {
    if (!token) return undefined;
    const timer = window.setInterval(refreshStoreActivity, 15000);
    return () => window.clearInterval(timer);
  }, [token, refreshStoreActivity]);

  const filteredProducts = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return products;
    return products.filter((product) =>
      [product.name, product.category, product.description]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(term)),
    );
  }, [products, query]);

  const filteredOrders = useMemo(() => orders.filter((order) => {
    const day = order.placedAt ? new Date(order.placedAt).toISOString().slice(0, 10) : '';
    return (!orderFrom || day >= orderFrom) && (!orderTo || day <= orderTo);
  }), [orders, orderFrom, orderTo]);

  const checkoutNotifications = useMemo(
    () => [...orders]
      .sort((left, right) => new Date(right.placedAt).getTime() - new Date(left.placedAt).getTime())
      .slice(0, 8)
      .map((order) => ({
        id: String(order._id),
        orderNumber: order.orderNumber || String(order._id).slice(-8),
        totalCents: order.totalCents || 0,
        status: order.status || 'pending',
        paymentMethod: order.paymentMethod || '—',
        contactEmail: order.contactEmail || '—',
        itemCount: Array.isArray(order.items)
          ? order.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0)
          : 0,
        placedAt: order.placedAt,
      })),
    [orders],
  );

  const stockAlerts = useMemo(
    () => products
      .map((product) => ({
        ...product,
        stock: Number.isInteger(product.stock) ? product.stock : 0,
        threshold: Number.isInteger(product.lowStockThreshold) ? product.lowStockThreshold : 5,
      }))
      .filter((product) => product.archived !== true && product.stock <= product.threshold)
      .sort((left, right) => left.stock - right.stock)
      .slice(0, 12),
    [products],
  );

  const openCreate = () => {
    setForm({
      ...EMPTY_FORM,
      category: categories[0]?.name || 'Keyboards',
    });
    setEditor({ mode: 'create', product: null });
    setError('');
  };

  const openEdit = (product) => {
    setForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      stock: String(product.stock),
      image: product.image || EMPTY_FORM.image,
      imageAlt: product.imageAlt || product.name,
      galleryText: Array.isArray(product.gallery) ? product.gallery.join('\n') : '',
      description: product.description || '',
      featured: Boolean(product.featured),
      detailsText: Array.isArray(product.details) ? product.details.join('\n') : '',
      specsText:
        product.specs && typeof product.specs === 'object'
          ? Object.entries(product.specs)
              .map(([key, value]) => `${key}: ${value}`)
              .join('\n')
          : '',
      sku: product.sku || '',
      barcode: product.barcode || '',
      lowStockThreshold: String(product.lowStockThreshold ?? 5),
      restockNote: product.restockNote || '',
    });
    setEditor({ mode: 'edit', product });
    setError('');
  };

  const closeEditor = () => {
    if (!saving) setEditor(null);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!editor) return;

    setSaving(true);
    setError('');
    setNotice('');

    try {
      const editing = editor.mode === 'edit';
      const url = editing
        ? `${API_BASE_URL}/api/admin/products/${encodeURIComponent(editor.product.id || editor.product._id)}`
        : `${API_BASE_URL}/api/admin/products`;

      const response = await fetch(url, {
        method: editing ? 'PUT' : 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: form.name,
          category: form.category,
          price: Number(form.price),
          stock: Number(form.stock),
          image: form.image,
          imageAlt: form.imageAlt,
          gallery: [form.image, ...(form.galleryText || '').split('\n').map((entry) => entry.trim()).filter(Boolean)],
          description: form.description,
          featured: form.featured,
          sku: form.sku,
          barcode: form.barcode,
          lowStockThreshold: Number(form.lowStockThreshold),
          restockNote: form.restockNote,
          details: form.detailsText
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean),
          specs: Object.fromEntries(
            form.specsText
              .split('\n')
              .map((line) => {
                const separator = line.indexOf(':');
                if (separator === -1) return null;
                const key = line.slice(0, separator).trim();
                const value = line.slice(separator + 1).trim();
                return key && value ? [key, value] : null;
              })
              .filter(Boolean),
          ),
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to save the product.');
      }

      setEditor(null);
      setNotice(editing ? 'Product updated.' : 'Product created.');
      await loadData();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product) => {
    const confirmed = await askConfirmation(`Archive “${product.name}”? It will be hidden from the storefront.`);
    if (!confirmed) return;

    setDeletingId(product.id || product._id);
    setError('');
    setNotice('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/products/${encodeURIComponent(product.id || product._id)}/${product.archived ? 'restore' : 'archive'}`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to update the product.');
      }
      setNotice(product.archived ? 'Product restored.' : 'Product archived.');
      await loadData();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setDeletingId(null);
    }
  };

  const duplicateProduct = async (product) => {
    setBusy(`duplicate-${product.id || product._id}`);
    setError('');
    setNotice('');
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/products/${encodeURIComponent(product.id || product._id)}/duplicate`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to duplicate the product.');
      }
      setNotice('Product duplicated. Update the copy before publishing.');
      await loadData();
    } catch (duplicateError) {
      setError(duplicateError.message);
    } finally {
      setBusy('');
    }
  };

  const uploadImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');

    try {
      const body = new FormData();
      body.append('image', file);
      const response = await fetch(`${API_BASE_URL}/api/admin/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to upload the image.');
      }
      setForm((current) => ({ ...current, image: payload.url }));
      setNotice('Image uploaded.');
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setUploading(false);
    }
  };

  const openCategoryCreate = () => {
    setCategoryForm(EMPTY_CATEGORY);
    setCategoryEditor({ mode: 'create', category: null });
    setError('');
  };

  const openCategoryEdit = (category) => {
    setCategoryForm({
      name: category.name,
      description: category.description || '',
      image: category.image || '',
      sortOrder: category.sortOrder ?? 0,
    });
    setCategoryEditor({ mode: 'edit', category });
    setError('');
  };

  const closeCategoryEditor = () => {
    if (!categorySaving) setCategoryEditor(null);
  };

  const saveCategory = async (event) => {
    event.preventDefault();
    if (!categoryEditor) return;
    setCategorySaving(true);
    setError('');
    setNotice('');

    try {
      const editing = categoryEditor.mode === 'edit';
      const url = editing
        ? `${API_BASE_URL}/api/admin/categories/${encodeURIComponent(categoryEditor.category._id)}`
        : `${API_BASE_URL}/api/admin/categories`;
      const response = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...categoryForm,
          sortOrder: Number(categoryForm.sortOrder),
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to save the category.');
      }
      setCategoryEditor(null);
      setNotice(editing ? 'Category updated.' : 'Category created.');
      await loadData();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setCategorySaving(false);
    }
  };

  const deleteCategory = async (category) => {
    if (!await askConfirmation(`Delete the “${category.name}” category?`)) return;
    setBusy(`category-${category._id}`);
    setError('');
    setNotice('');
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/categories/${encodeURIComponent(category._id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to delete the category.');
      }
      setNotice('Category deleted.');
      await loadData();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy('');
    }
  };

  const exportProductsCsv = () => {
    const columns = [
      'id',
      'name',
      'category',
      'price',
      'stock',
      'sku',
      'barcode',
      'featured',
      'archived',
      'lowStockThreshold',
      'restockNote',
      'description',
    ];
    const escape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const rows = [
      columns.join(','),
      ...products.map((product) =>
        columns.map((column) => escape(product[column])).join(','),
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'clacklabs-products.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const toggleSelected = (id) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllSelected = () => {
    setSelected((current) => {
      const allSelected =
        filteredProducts.length > 0 &&
        filteredProducts.every((product) => current.has(product.id || product._id));
      return allSelected
        ? new Set()
        : new Set(filteredProducts.map((product) => product.id || product._id));
    });
  };

  const bulkArchive = async (archived) => {
    if (selected.size === 0) return;
    setBusy('bulk');
    setError('');
    setNotice('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/products/bulk`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ids: [...selected], archived }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to update the selected products.');
      }
      setSelected(new Set());
      setNotice(
        `${payload.updated} product${payload.updated === 1 ? '' : 's'} ${
          archived ? 'archived' : 'restored'
        }.`,
      );
      await loadData();
    } catch (bulkError) {
      setError(bulkError.message);
    } finally {
      setBusy('');
    }
  };

  const importProductsCsv = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setImporting(true);
    setError('');
    setNotice('');
    try {
      const rows = parseCsv(await file.text());
      if (rows.length < 2) throw new Error('The CSV file has no product rows.');
      const headers = rows[0].map((header) => header.trim());
      let imported = 0;
      const failures = [];

      for (const row of rows.slice(1)) {
        const record = Object.fromEntries(
          headers.map((header, index) => [header, row[index] ?? '']),
        );
        const response = await fetch(`${API_BASE_URL}/api/admin/products`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: record.name,
            category: record.category,
            price: Number(record.price),
            stock: Number(record.stock),
            description: record.description,
            image: record.image || '/images/Flow84.webp',
            sku: record.sku || '',
            barcode: record.barcode || '',
            featured: ['true', '1', 'yes'].includes(String(record.featured).toLowerCase()),
            lowStockThreshold: Number(record.lowStockThreshold || 5),
            restockNote: record.restockNote || '',
          }),
        });
        if (response.ok) imported += 1;
        else {
          const payload = await response.json().catch(() => ({}));
          failures.push(`${record.name}: ${payload.error || 'failed'}`);
        }
      }

      setNotice(
        `${imported} product${imported === 1 ? '' : 's'} imported${
          failures.length ? `; ${failures.length} failed` : ''
        }.`,
      );
      if (failures.length) setError(failures.slice(0, 3).join(' '));
      await loadData();
    } catch (importError) {
      setError(importError.message);
    } finally {
      setImporting(false);
    }
  };

  const handleSignOut = () => {
    signOut();
    onNavigate('#/login');
  };

  const updateOrderStatus = async (order, status) => {
    if (!status || status === order.status) return;
    setBusy(`order-${order._id}`);
    setError('');
    setNotice('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/orders/${encodeURIComponent(order._id)}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ status }),
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to update the order.');
      }
      setNotice('Order status updated.');
      await loadData();
    } catch (updateError) {
      setError(updateError.message);
    } finally {
      setBusy('');
    }
  };

  const openOrderEditor = (order) => {
    setOrderEditor(order);
    setOrderForm({
      internalNote: order.internalNote || '',
      fulfillmentNote: order.fulfillmentNote || '',
      trackingNumber: order.trackingNumber || '',
      carrier: order.carrier || '',
    });
  };

  const saveOrderDetails = async (event) => {
    event.preventDefault();
    if (!orderEditor) return;
    setBusy(`order-${orderEditor._id}`);
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/orders/${encodeURIComponent(orderEditor._id)}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(orderForm),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to save order details.');
      setNotice('Order details saved.');
      setOrderEditor(payload);
      await loadData();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy('');
    }
  };

  const exportOrdersCsv = () => {
    const escape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const header = ['Order', 'Customer', 'Email', 'Status', 'Payment', 'Subtotal PHP', 'Shipping PHP', 'Tax PHP', 'Total PHP', 'Placed', 'Carrier', 'Tracking'];
    const rows = filteredOrders.map((order) => [
      order.orderNumber || order._id, order.customerName || '', order.customerEmail || order.contactEmail || '',
      order.status || '', order.paymentMethod || '', (order.subtotalCents || 0) / 100,
      (order.shippingCents || 0) / 100, (order.taxCents || 0) / 100, (order.totalCents || 0) / 100,
      order.placedAt || '', order.carrier || '', order.trackingNumber || '',
    ]);
    const content = [header, ...rows].map((row) => row.map(escape).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'clacklabs-orders.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const deleteOrder = async (order) => {
    if (!await askConfirmation(`Delete order ${order.orderNumber || order._id}?`)) return;
    setBusy(`order-${order._id}`);
    setError('');
    setNotice('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/orders/${encodeURIComponent(order._id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to delete the order.');
      }
      setNotice('Order deleted.');
      await loadData();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy('');
    }
  };

  const deleteCustomer = async (customer) => {
    if (!await askConfirmation(`Delete ${customer.name} (${customer.email})?`)) return;
    setBusy(`user-${customer.id}`);
    setError('');
    setNotice('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/users/${encodeURIComponent(customer.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to delete the customer.');
      }
      setNotice('Customer deleted.');
      await loadData();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy('');
    }
  };

  const openCustomerEditor = (customer) => {
    setCustomerEditor(customer);
    setCustomerForm({
      name: customer.name || '',
      email: customer.email || '',
      role: customer.role || 'customer',
    });
    setPasswordForm({ password: '', confirm: '' });
    setPasswordError('');
    setCustomerError('');
    setNewCustomerPassword('');
  };

  const openNewCustomer = () => {
    setCustomerEditor({ id: null, name: '', email: '', role: 'customer', addresses: [], recentOrders: [] });
    setCustomerForm({ name: '', email: '', role: 'customer' });
    setNewCustomerPassword('');
    setPasswordForm({ password: '', confirm: '' });
    setPasswordError('');
    setCustomerError('');
  };

  const setCustomerStatus = async (customer) => {
    const status = customer.disabledAt ? 'active' : 'suspended';
    setBusy(`user-${customer.id}`);
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/users/${encodeURIComponent(customer.id)}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || `Unable to ${status} this account.`);
      setNotice(`Account ${status === 'active' ? 're-enabled' : 'suspended'}.`);
      await loadData();
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setBusy('');
    }
  };

  const openCheckoutNotification = () => {
    setNotificationsOpen(false);
    setTab('orders');
  };

  const openStockNotification = (productName) => {
    setNotificationsOpen(false);
    setQuery(productName);
    setTab('products');
  };

  const closeCustomerEditor = () => {
    if (!passwordSaving && !customerSaving) setCustomerEditor(null);
  };

  const handleCustomerSave = async (event) => {
    event.preventDefault();
    if (!customerEditor) return;

    setCustomerSaving(true);
    setCustomerError('');
    try {
      const creating = !customerEditor.id;
      if (creating) {
        const passwordError = getPasswordValidationError(newCustomerPassword);
        if (passwordError) throw new Error(passwordError);
      }
      const response = await fetch(
        creating ? `${API_BASE_URL}/api/admin/users` : `${API_BASE_URL}/api/admin/users/${encodeURIComponent(customerEditor.id)}`,
        {
          method: creating ? 'POST' : 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(creating ? { ...customerForm, password: newCustomerPassword } : customerForm),
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to update this user.');
      }
      const mergedPayload = creating
        ? payload
        : { ...(customers.find((customer) => customer.id === payload.id) || customerEditor), ...payload };
      setCustomerEditor(mergedPayload);
      setCustomers((current) => creating
        ? [mergedPayload, ...current]
        : current.map((customer) => customer.id === payload.id ? mergedPayload : customer));
      setNewCustomerPassword('');
      setNotice(creating ? 'Customer account created.' : 'User information updated.');
    } catch (updateError) {
      setCustomerError(updateError.message);
    } finally {
      setCustomerSaving(false);
    }
  };

  const handlePasswordSave = async (event) => {
    event.preventDefault();
    if (!customerEditor) return;

    const passwordError = getPasswordValidationError(passwordForm.password);
    if (passwordError) {
      setPasswordError(passwordError);
      return;
    }
    if (passwordForm.password !== passwordForm.confirm) {
      setPasswordError('The passwords do not match.');
      return;
    }

    setPasswordSaving(true);
    setPasswordError('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/users/${encodeURIComponent(customerEditor.id)}/password`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ password: passwordForm.password }),
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to update the password.');
      }
      setPasswordForm({ password: '', confirm: '' });
      setNotice(`Password updated for ${customerEditor.name}.`);
    } catch (updateError) {
      setPasswordError(updateError.message);
    } finally {
      setPasswordSaving(false);
    }
  };

  if (authLoading) {
    return (
      <main className={styles.gate}>
        <p>Checking your admin session…</p>
      </main>
    );
  }

  if (!profile || profile.role !== 'admin' || !token) {
    return (
      <main className={styles.gate}>
        <p className={styles.eyebrow}>Admin</p>
        <h1>Administrator access required.</h1>
        <p>
          {profile
            ? 'This account does not have administrator access.'
            : 'Sign in with an administrator account to manage the store.'}
        </p>
        <div className={styles.gateActions}>
          <button
            className={styles.primaryButton}
            type="button"
            onClick={() => onNavigate('#/login')}
          >
            Go to sign in
          </button>
        </div>
      </main>
    );
  }

  const statCards = [
    { label: 'Products', value: stats?.products ?? '—' },
    { label: 'Orders', value: stats?.orders ?? '—' },
    { label: 'Customers', value: stats?.users ?? '—' },
    { label: 'Revenue', value: money((stats?.revenueCents || 0) / 100) },
    { label: 'Low stock', value: stats?.lowStock ?? '—' },
  ];

  const previewImage = form.image?.trim()
    ? imageUrl(form.image.trim())
    : imageUrl('/images/Flow84.webp');
  const notificationCount = checkoutNotifications.length + stockAlerts.length;
  const renderPager = (key) => <div className={styles.auditPagination} aria-label={`${key} table pages`}><button type="button" className={styles.secondaryButton} disabled={page[key] <= 1} onClick={() => setPage((current) => ({ ...current, [key]: current[key] - 1 }))}>Previous</button><span>{pageInfo[key]?.total || 0} records · page {page[key]} of {pageInfo[key]?.totalPages || 1}</span><button type="button" className={styles.secondaryButton} disabled={page[key] >= (pageInfo[key]?.totalPages || 1)} onClick={() => setPage((current) => ({ ...current, [key]: current[key] + 1 }))}>Next</button></div>;

  return (
    <main className={sidebarCollapsed ? `${styles.page} ${styles.pageCollapsed}` : styles.page}>
      <aside className={sidebarCollapsed ? `${styles.sidebar} ${styles.sidebarCollapsed}` : styles.sidebar} aria-label="Admin sections">
        <div className={styles.brand}>
          <div className={styles.brandIdentity}>
            <span className={styles.brandMark}>CL</span>
            <span className={styles.brandName}>ClackLabs</span>
          </div>
          <div className={styles.brandControls}>
            <small>Admin</small>
            <button
              className={styles.sidebarToggle}
              type="button"
              aria-label={sidebarCollapsed ? 'Expand admin sidebar' : 'Collapse admin sidebar'}
              aria-expanded={!sidebarCollapsed}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m14 6-6 6 6 6M20 12H8" />
              </svg>
            </button>
          </div>
        </div>

        <nav className={styles.nav}>
          <span
            className={styles.navIndicator}
            aria-hidden="true"
            style={{
              transform: `translateY(${
                Math.max(0, TABS.findIndex((item) => item.id === tab)) * 40
              }px)`,
            }}
          />
          {TABS.map((item) => (
            <button
              className={tab === item.id ? styles.tabActive : styles.tab}
              type="button"
              key={item.id}
              title={sidebarCollapsed ? item.label : undefined}
              aria-label={item.label}
              onClick={() => setTab(item.id)}
            >
              <svg className={styles.navIcon} viewBox="0 0 24 24" aria-hidden="true">
                {TAB_ICONS[item.id]}
              </svg>
              <span className={styles.tabLabel}>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <span>{profile.email}</span>
          <button
            className={styles.signOut}
            type="button"
            aria-label="Sign out"
            onClick={handleSignOut}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 17l5-5-5-5M15 12H3m9-9h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
            </svg>
            <span className={styles.signOutLabel}>Sign out</span>
          </button>
        </div>
      </aside>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <div>
            <p className={styles.eyebrow}>Admin workspace</p>
            <h1>{TABS.find((item) => item.id === tab)?.label}</h1>
          </div>
          <div className={styles.topbarActions}>
            <div className={styles.notificationControl}>
              <button
                className={styles.notificationButton}
                type="button"
                aria-label={`Notifications, ${notificationCount} store alerts`}
                aria-expanded={notificationsOpen}
                aria-haspopup="menu"
                onClick={() => setNotificationsOpen((open) => !open)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M18 8a6 6 0 00-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                  <path d="M10 21h4" />
                </svg>
                {notificationCount > 0 ? (
                  <span className={styles.notificationCount}>
                    {notificationCount > 9 ? '9+' : notificationCount}
                  </span>
                ) : null}
              </button>
              {notificationsOpen ? (
                <div className={styles.notificationMenu} role="menu" aria-label="Store notifications">
                  <div className={styles.notificationMenuHeader}>
                    <strong>Store activity</strong>
                    <span>{notificationCount}</span>
                  </div>
                  {checkoutNotifications.length ? (
                    <>
                      <p className={styles.notificationSectionTitle}>Recent checkouts and orders</p>
                      {checkoutNotifications.map((checkout) => (
                        <button
                          className={styles.notificationItem}
                          type="button"
                          role="menuitem"
                          key={checkout.id}
                          onClick={openCheckoutNotification}
                        >
                          <span>
                            <strong>Order {checkout.orderNumber} · {checkout.status}</strong>
                            <small>{checkout.contactEmail} · {checkout.itemCount} items · {checkout.paymentMethod}</small>
                          </span>
                          <span className={styles.notificationMeta}>
                            <strong>{money((checkout.totalCents || 0) / 100)}</strong>
                            <time>{formatDate(checkout.placedAt)}</time>
                          </span>
                        </button>
                      ))}
                    </>
                  ) : null}
                  {stockAlerts.length ? (
                    <>
                      <p className={styles.notificationSectionTitle}>Stock availability</p>
                      {stockAlerts.map((product) => (
                        <button
                          className={styles.notificationItem}
                          type="button"
                          role="menuitem"
                          key={product.id}
                          onClick={() => openStockNotification(product.name)}
                        >
                          <span>
                            <strong>{product.stock === 0 ? 'Out of stock' : 'Low stock'} · {product.name}</strong>
                            <small>{product.stock} available · alert at {product.threshold} or fewer</small>
                          </span>
                        </button>
                      ))}
                    </>
                  ) : null}
                  {notificationCount === 0 ? (
                    <p className={styles.notificationEmpty}>No recent orders or stock alerts.</p>
                  ) : null}
                </div>
              ) : null}
            </div>
            <span className={styles.roleBadge}>Administrator</span>
          </div>
        </header>

        <section className={styles.content}>
          {error ? (
            <div className={styles.error} role="alert">
              {error}
              <button type="button" onClick={() => setError('')} aria-label="Dismiss error">
                ×
              </button>
            </div>
          ) : null}
          {notice ? (
            <div className={styles.notice} role="status">
              {notice}
            </div>
          ) : null}

          {loading ? (
            <div className={styles.skeletonGrid} aria-busy="true" aria-label="Loading admin dashboard">
              {[0, 1, 2, 3, 4, 5].map((item) => <div className={styles.skeletonCard} key={item}><span /><strong /></div>)}
            </div>
          ) : (
            <>
              {tab === 'overview' ? (
                <>
                  <div className={styles.statsGrid}>
                    {statCards.map((card) => (
                      <div className={styles.statCard} key={card.label}>
                        <span>{card.label}</span>
                        <strong>{card.value}</strong>
                      </div>
                    ))}
                  </div>

                  <div className={styles.overviewColumns}>
                    <section className={styles.panel}>
                      <div className={styles.panelHeader}>
                        <h2>Recent products</h2>
                        <button
                          className={styles.textButton}
                          type="button"
                          onClick={() => setTab('products')}
                        >
                          Manage products
                        </button>
                      </div>
                      <div className={styles.compactList}>
                        {products.slice(0, 5).map((product) => (
                          <div className={styles.compactRow} key={product.id || product._id}>
                            <img src={imageUrl(product.image)} alt="" />
                            <span>
                              <strong>{product.name}</strong>
                              <small>{product.category}</small>
                            </span>
                            <span>{money(product.price)}</span>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className={styles.panel}>
                      <div className={styles.panelHeader}>
                        <h2>Recent orders</h2>
                        <button
                          className={styles.textButton}
                          type="button"
                          onClick={() => setTab('orders')}
                        >
                          View orders
                        </button>
                      </div>
                      <div className={styles.compactList}>
                        {orders.slice(0, 5).map((order) => (
                          <div className={styles.compactRow} key={order._id}>
                            <span>
                              <strong>{order.orderNumber || order._id.slice(-6)}</strong>
                              <small>{formatDate(order.placedAt)}</small>
                            </span>
                            <span className={styles.status}>{order.status || '—'}</span>
                            <span>{money((order.totalCents || 0) / 100)}</span>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>
                  <section className={styles.panel} aria-label="Revenue analytics">
                    <div className={styles.panelHeader}><div><h2>Paid revenue</h2><p className={styles.muted}>Date range totals shown by day</p></div>
                      <div className={styles.dateFilters}><label>From <input type="date" value={analyticsFrom} onChange={(event) => setAnalyticsFrom(event.target.value)} /></label><label>To <input type="date" value={analyticsTo} onChange={(event) => setAnalyticsTo(event.target.value)} /></label></div>
                    </div>
                    {stats?.revenueByDay?.length ? <div className={styles.revenueChart} role="img" aria-label={`Paid revenue chart with ${stats.revenueByDay.length} days`}>
                      {stats.revenueByDay.map((day) => <div className={styles.revenueBarGroup} key={day._id} title={`${day._id}: ${money(day.revenueCents / 100)}`}><span className={styles.revenueBar} style={{ height: `${Math.max(4, (day.revenueCents / Math.max(...stats.revenueByDay.map((entry) => entry.revenueCents), 1)) * 140)}px` }} /><small>{day._id.slice(5)}</small></div>)}
                    </div> : <p className={styles.empty}>No paid revenue in this date range.</p>}
                  </section>
                </>
              ) : null}

              {tab === 'products' ? (
                <>
                  <div className={styles.toolbar}>
                    <input
                      className={styles.search}
                      type="search"
                      value={query}
                      onChange={(event) => { setQuery(event.target.value); setPage((current) => ({ ...current, products: 1 })); }}
                      placeholder="Search products…"
                      aria-label="Search products"
                    />
                    <div className={styles.toolbarActions}>
                      {selected.size > 0 ? (
                        <>
                          <button
                            className={styles.secondaryButton}
                            type="button"
                            disabled={busy === 'bulk'}
                            onClick={() => bulkArchive(true)}
                          >
                            Archive selected ({selected.size})
                          </button>
                          <button
                            className={styles.secondaryButton}
                            type="button"
                            disabled={busy === 'bulk'}
                            onClick={() => bulkArchive(false)}
                          >
                            Restore selected
                          </button>
                        </>
                      ) : null}
                      <button
                        className={styles.secondaryButton}
                        type="button"
                        onClick={exportProductsCsv}
                      >
                        Export CSV
                      </button>
                      <label className={`${styles.secondaryButton} ${styles.fileButton}`}>
                        {importing ? 'Importing...' : 'Import CSV'}
                        <input
                          className={styles.fileInput}
                          type="file"
                          accept=".csv,text/csv"
                          onChange={importProductsCsv}
                          disabled={importing}
                        />
                      </label>
                      <button className={styles.primaryButton} type="button" onClick={openCreate}>
                        + New product
                      </button>
                    </div>
                  </div>

                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th className={styles.selectColumn}>
                            <input
                              type="checkbox"
                              checked={
                                filteredProducts.length > 0 &&
                                filteredProducts.every((product) =>
                                  selected.has(product.id || product._id),
                                )
                              }
                              onChange={toggleAllSelected}
                              aria-label="Select all products"
                            />
                          </th>
                          <th>Product</th>
                          <th>Category</th>
                          <th>Price</th>
                          <th>Stock</th>
                          <th>Status</th>
                          <th>Featured</th>
                          <th aria-label="Actions" />
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProducts.map((product) => (
                          <tr key={product.id || product._id}>
                            <td className={styles.selectColumn}>
                              <input
                                type="checkbox"
                                checked={selected.has(product.id || product._id)}
                                onChange={() => toggleSelected(product.id || product._id)}
                                aria-label={`Select ${product.name}`}
                              />
                            </td>
                            <td>
                              <div className={styles.productCell}>
                                <img src={imageUrl(product.image)} alt="" />
                                <span>
                                  {product.name}
                                  {product.sku ? <small>SKU {product.sku}</small> : null}
                                </span>
                              </div>
                            </td>
                            <td>{product.category}</td>
                            <td>{money(product.price)}</td>
                            <td>
                              <span
                                className={
                                  product.stock <= (product.lowStockThreshold ?? 5)
                                    ? styles.lowStock
                                    : undefined
                                }
                                title={product.restockNote || undefined}
                              >
                                {product.stock}
                              </span>
                            </td>
                            <td>
                              <span className={styles.status}>
                                {product.archived ? 'archived' : 'active'}
                              </span>
                            </td>
                            <td>{product.featured ? 'Yes' : '—'}</td>
                            <td>
                              <div className={styles.rowActions}>
                                <button
                                  className={styles.textButton}
                                  type="button"
                                  onClick={() => openEdit(product)}
                                >
                                  Edit
                                </button>
                                <button
                                  className={styles.textButton}
                                  type="button"
                                  disabled={busy === `duplicate-${product.id || product._id}`}
                                  onClick={() => duplicateProduct(product)}
                                >
                                  Duplicate
                                </button>
                                <button
                                  className={styles.deleteButton}
                                  type="button"
                                  disabled={deletingId === (product.id || product._id)}
                                  onClick={() => handleDelete(product)}
                                >
                                  {deletingId === (product.id || product._id)
                                    ? 'Saving…'
                                    : product.archived
                                      ? 'Restore'
                                      : 'Archive'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {filteredProducts.length === 0 ? (
                      <p className={styles.empty}>No products match your search.</p>
                    ) : null}
                  </div>
                  {renderPager('products')}
                </>
              ) : null}

              {tab === 'categories' ? (
                <>
                  <div className={styles.toolbar}>
                    <label className={styles.field}><span>Search categories</span><input type="search" value={categoryQuery} onChange={(event) => { setCategoryQuery(event.target.value); setPage((current) => ({ ...current, categories: 1 })); }} placeholder="Category or description" /></label>
                    <p className={styles.toolbarNote}>
                      Categories power the storefront navigation and product filters.
                    </p>
                    <button
                      className={styles.primaryButton}
                      type="button"
                      onClick={openCategoryCreate}
                    >
                      + New category
                    </button>
                  </div>

                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Category</th>
                          <th>Description</th>
                          <th>Products</th>
                          <th>Order</th>
                          <th aria-label="Actions" />
                        </tr>
                      </thead>
                      <tbody>
                        {categories.map((category) => (
                          <tr key={category._id}>
                            <td>
                              <div className={styles.productCell}>
                                {category.image ? (
                                  <img src={imageUrl(category.image)} alt="" />
                                ) : null}
                                <span>{category.name}</span>
                              </div>
                            </td>
                            <td>{category.description || '—'}</td>
                            <td>{category.productCount || 0}</td>
                            <td>{category.sortOrder ?? 0}</td>
                            <td>
                              <div className={styles.rowActions}>
                                <button
                                  className={styles.textButton}
                                  type="button"
                                  onClick={() => openCategoryEdit(category)}
                                >
                                  Edit
                                </button>
                                <button
                                  className={styles.deleteButton}
                                  type="button"
                                  disabled={
                                    category.productCount > 0 ||
                                    busy === `category-${category._id}`
                                  }
                                  title={
                                    category.productCount > 0
                                      ? 'Move products out of this category first.'
                                      : undefined
                                  }
                                  onClick={() => deleteCategory(category)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {categories.length === 0 ? <p className={styles.empty}>No categories yet. Add one to organize products.</p> : null}
                  </div>
                  {renderPager('categories')}
                </>
              ) : null}

              {tab === 'orders' ? (
                <>
                <div className={styles.toolbar}>
                  <label className={styles.field}><span>Search orders</span><input type="search" value={orderQuery} onChange={(event) => { setOrderQuery(event.target.value); setPage((current) => ({ ...current, orders: 1 })); }} placeholder="Order, email, status" /></label>
                  <label className={styles.field}><span>From</span><input type="date" value={orderFrom} onChange={(event) => { setOrderFrom(event.target.value); setPage((current) => ({ ...current, orders: 1 })); }} /></label>
                  <label className={styles.field}><span>To</span><input type="date" value={orderTo} onChange={(event) => { setOrderTo(event.target.value); setPage((current) => ({ ...current, orders: 1 })); }} /></label>
                  <button className={styles.secondaryButton} type="button" onClick={exportOrdersCsv}>Export this page</button>
                </div>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Items</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th>Placed</th>
                        <th aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map((order) => (
                        <tr key={order._id}>
                          <td>{order.orderNumber || order._id.slice(-8)}</td>
                          <td>{order.customerName || order.customerEmail || order.contactEmail || '—'}</td>
                          <td>{order.items?.length || 0}</td>
                          <td>{money((order.totalCents || 0) / 100)}</td>
                          <td>
                            <select
                              className={styles.statusSelect}
                              value={order.status || 'pending'}
                              disabled={busy === `order-${order._id}`}
                              onChange={(event) =>
                                updateOrderStatus(order, event.target.value)
                              }
                              aria-label={`Status for order ${order.orderNumber || order._id}`}
                            >
                              {[order.status || 'pending', ...(ORDER_TRANSITIONS[order.status || 'pending'] || [])].map((status) => (
                                <option value={status} key={status}>
                                  {status}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>{formatDate(order.placedAt)}</td>
                          <td>
                            <div className={styles.rowActions}>
                              <button
                                className={styles.textButton}
                                type="button"
                                onClick={() => openOrderEditor(order)}
                              >
                                Details
                              </button>
                              <button
                                className={styles.deleteButton}
                                type="button"
                                disabled={busy === `order-${order._id}`}
                                onClick={() => deleteOrder(order)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filteredOrders.length === 0 ? <p className={styles.empty}>{orders.length ? 'No orders in this date range.' : 'No orders yet.'}</p> : null}
                </div>
                {renderPager('orders')}
                </>
              ) : null}

              {tab === 'customers' ? (
                <>
                <div className={styles.toolbar}>
                  <label className={styles.field}><span>Search customers</span><input type="search" value={customerQuery} onChange={(event) => { setCustomerQuery(event.target.value); setPage((current) => ({ ...current, customers: 1 })); }} placeholder="Name, email, role" /></label>
                  <button className={styles.primaryButton} type="button" onClick={openNewCustomer}>+ Create customer</button>
                </div>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Orders</th>
                        <th>Lifetime value</th>
                        <th>Account</th>
                        <th>Cart</th>
                        <th>Wishlist</th>
                        <th aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((customer) => {
                        const isSelf = customer.id === profile.id;
                        return (
                          <tr key={customer.id || customer._id}>
                            <td>
                              {customer.name}
                              {isSelf ? <span className={styles.you}>You</span> : null}
                            </td>
                            <td>{customer.email}</td>
                            <td>{customer.role}</td>
                            <td>{customer.orderCount || 0}</td>
                            <td>{money((customer.lifetimeValueCents || 0) / 100)}</td>
                            <td>{customer.disabledAt ? 'Suspended' : 'Active'}</td>
                            <td>{customer.cartCount}</td>
                            <td>{customer.wishlistCount}</td>
                            <td>
                              <div className={styles.rowActions}>
                                <button
                                  className={styles.textButton}
                                  type="button"
                                  onClick={() => openCustomerEditor(customer)}
                                >
                                  Edit
                                </button>
                                <button
                                  className={styles.textButton}
                                  type="button"
                                  disabled={isSelf || busy === `user-${customer.id}`}
                                  onClick={() => setCustomerStatus(customer)}
                                >
                                  {customer.disabledAt ? 'Reactivate' : 'Suspend'}
                                </button>
                                <button
                                  className={styles.deleteButton}
                                  type="button"
                                  disabled={isSelf || busy === `user-${customer.id}`}
                                  onClick={() => deleteCustomer(customer)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {customers.length === 0 ? <p className={styles.empty}>No customers match this search.</p> : null}
                </div>
                {renderPager('customers')}
                </>
              ) : null}
              {tab === 'settings' ? (
                <form className={styles.panel} onSubmit={saveStoreSettings}>
                  <div className={styles.panelHeader}><div><h2>Store defaults</h2><p className={styles.muted}>These values are used to calculate checkout totals.</p></div></div>
                  <label className={styles.settingsField}>Store name<input required minLength="2" maxLength="80" value={storeSettings.storeName} onChange={(event) => setStoreSettings((current) => ({ ...current, storeName: event.target.value }))} /></label>
                  <p className={styles.currencySetting}>Checkout currency: <strong>PHP — Philippine peso</strong></p>
                  <label className={styles.settingsField}>Tax rate (%)<input type="number" min="0" max="25" step="0.01" value={Number((storeSettings.taxRate * 100).toFixed(2))} onChange={(event) => setStoreSettings((current) => ({ ...current, taxRate: Number(event.target.value) / 100 }))} /></label>
                  {['standard', 'express'].map((key) => <fieldset className={styles.settingsMethod} key={key}><legend>{key === 'standard' ? 'Standard' : 'Express'} shipping</legend>
                    <label className={styles.settingsField}>Label<input maxLength="60" value={storeSettings.shippingMethods[key].label} onChange={(event) => setStoreSettings((current) => ({ ...current, shippingMethods: { ...current.shippingMethods, [key]: { ...current.shippingMethods[key], label: event.target.value } } }))} /></label>
                    <label className={styles.settingsField}>Price (centavos)<input type="number" min="0" step="1" value={storeSettings.shippingMethods[key].priceCents} onChange={(event) => setStoreSettings((current) => ({ ...current, shippingMethods: { ...current.shippingMethods, [key]: { ...current.shippingMethods[key], priceCents: Number(event.target.value) } } }))} /></label>
                    <label className={styles.settingsField}>Free shipping threshold (centavos, blank for none)<input type="number" min="0" step="1" value={storeSettings.shippingMethods[key].freeThresholdCents ?? ''} onChange={(event) => setStoreSettings((current) => ({ ...current, shippingMethods: { ...current.shippingMethods, [key]: { ...current.shippingMethods[key], freeThresholdCents: event.target.value === '' ? null : Number(event.target.value) } } }))} /></label>
                  </fieldset>)}
                  <button className={styles.primaryButton} type="submit" disabled={settingsSaving}>{settingsSaving ? 'Saving…' : 'Save settings'}</button>
                </form>
              ) : null}
              {tab === 'audit' ? (
                <section className={styles.panel}>
                  <div className={styles.panelHeader}><div><h2>Administrative activity</h2><p className={styles.muted}>{auditData.total} recorded changes</p></div><label className={styles.auditSearch}>Filter activity<input value={auditQuery} onChange={(event) => setAuditQuery(event.target.value)} placeholder="Action, target, or admin" /></label></div>
                  <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>When</th><th>Administrator</th><th>Action</th><th>Target</th><th>Details</th></tr></thead><tbody>{auditData.items.map((entry, index) => <tr key={`${entry.action}-${entry.targetId}-${index}`}><td>{formatDate(entry.createdAt)}</td><td>{entry.actorEmail || '—'}</td><td>{entry.action}</td><td>{entry.targetType}: {entry.targetId}</td><td>{JSON.stringify(entry.details || {})}</td></tr>)}</tbody></table>{auditData.items.length === 0 ? <p className={styles.empty}>No matching activity.</p> : null}</div>
                  <div className={styles.auditPagination}><button type="button" className={styles.secondaryButton} disabled={auditData.page <= 1} onClick={() => loadAudit(auditData.page - 1)}>Previous</button><span>Page {auditData.page} of {auditData.totalPages || 1}</span><button type="button" className={styles.secondaryButton} disabled={auditData.page >= auditData.totalPages} onClick={() => loadAudit(auditData.page + 1)}>Next</button></div>
                </section>
              ) : null}
            </>
          )}
        </section>
      </div>

      {confirmation ? (
        <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) resolveConfirmation(false); }}>
          <section className={`${styles.modal} ${styles.confirmModal}`} role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <h2 id="confirm-title">Please confirm</h2>
            <p>{confirmation}</p>
            <div className={styles.rowActions}><button className={styles.secondaryButton} type="button" onClick={() => resolveConfirmation(false)}>Cancel</button><button className={styles.deleteButton} type="button" autoFocus onClick={() => resolveConfirmation(true)}>Continue</button></div>
          </section>
        </div>
      ) : null}

      {editor ? (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeEditor();
          }}
        >
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-editor-title"
          >
            <div className={styles.modalHeader}>
              <div>
                <p className={styles.eyebrow}>
                  {editor.mode === 'create' ? 'New product' : 'Edit product'}
                </p>
                <h2 id="product-editor-title">
                  {editor.mode === 'create' ? 'Add to catalogue' : form.name}
                </h2>
              </div>
              <button className={styles.close} type="button" onClick={closeEditor}>
                Close
              </button>
            </div>

            <form className={styles.form} onSubmit={handleSave}>
              <div className={styles.formGrid}>
                <label className={styles.field}>
                  <span>Name</span>
                  <input
                    required
                    value={form.name}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, name: event.target.value }))
                    }
                  />
                </label>
                <label className={styles.field}>
                  <span>Category</span>
                  <select
                    value={form.category}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        category: event.target.value,
                      }))
                    }
                  >
                    {categories.map((category) => (
                      <option value={category.name} key={category._id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Price (PHP)</span>
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.price}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, price: event.target.value }))
                    }
                  />
                </label>
                <label className={styles.field}>
                  <span>Stock</span>
                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    value={form.stock}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, stock: event.target.value }))
                    }
                  />
                </label>
                <label className={styles.field}>
                  <span>SKU</span>
                  <input
                    value={form.sku}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, sku: event.target.value }))
                    }
                  />
                </label>
                <label className={styles.field}>
                  <span>Barcode</span>
                  <input
                    value={form.barcode}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, barcode: event.target.value }))
                    }
                  />
                </label>
                <label className={styles.field}>
                  <span>Low-stock threshold</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.lowStockThreshold}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        lowStockThreshold: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>

              <label className={styles.field}>
                <span>Image path or URL</span>
                <input
                  value={form.image}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, image: event.target.value }))
                  }
                  placeholder="/images/Flow84.webp"
                />
              </label>

              <label className={styles.field}>
                <span>Image alt text</span>
                <input
                  value={form.imageAlt}
                  onChange={(event) => setForm((current) => ({ ...current, imageAlt: event.target.value }))}
                  placeholder={form.name}
                />
              </label>

              <label className={styles.field}>
                <span>Gallery image paths or URLs (one per line)</span>
                <textarea
                  rows="3"
                  value={form.galleryText}
                  onChange={(event) => setForm((current) => ({ ...current, galleryText: event.target.value }))}
                  placeholder={form.image}
                />
              </label>

              <label className={styles.field}>
                <span>Or upload an image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={uploadImage}
                  disabled={uploading}
                />
              </label>

              <div className={styles.imagePreview}>
                <img src={previewImage} alt="Product preview" />
                <span>{uploading ? 'Uploading image...' : 'Image preview'}</span>
              </div>

              <label className={styles.field}>
                <span>Restock note</span>
                <input
                  value={form.restockNote}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      restockNote: event.target.value,
                    }))
                  }
                  placeholder="Optional internal note"
                />
              </label>

              <label className={styles.field}>
                <span>Description</span>
                <textarea
                  required
                  rows="4"
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </label>

              <label className={styles.field}>
                <span>Details (one per line)</span>
                <textarea
                  rows="4"
                  value={form.detailsText}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      detailsText: event.target.value,
                    }))
                  }
                />
              </label>

              <label className={styles.field}>
                <span>Specifications (Key: Value per line)</span>
                <textarea
                  rows="4"
                  value={form.specsText}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      specsText: event.target.value,
                    }))
                  }
                />
              </label>

              <label className={styles.checkbox}>
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      featured: event.target.checked,
                    }))
                  }
                />
                <span>Featured product</span>
              </label>

              <div className={styles.modalActions}>
                <button
                  className={styles.secondaryButton}
                  type="button"
                  onClick={closeEditor}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button className={styles.primaryButton} type="submit" disabled={saving}>
                  {saving
                    ? 'Saving…'
                    : editor.mode === 'create'
                      ? 'Create product'
                      : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {categoryEditor ? (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeCategoryEditor();
          }}
        >
          <div
            className={`${styles.modal} ${styles.categoryModal}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-editor-title"
          >
            <div className={styles.modalHeader}>
              <div>
                <p className={styles.eyebrow}>
                  {categoryEditor.mode === 'create' ? 'New category' : 'Edit category'}
                </p>
                <h2 id="category-editor-title">
                  {categoryEditor.mode === 'create'
                    ? 'Add category'
                    : categoryForm.name}
                </h2>
              </div>
              <button className={styles.close} type="button" onClick={closeCategoryEditor}>
                Close
              </button>
            </div>

            <form className={styles.form} onSubmit={saveCategory}>
              <label className={styles.field}>
                <span>Name</span>
                <input
                  required
                  value={categoryForm.name}
                  onChange={(event) =>
                    setCategoryForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                />
              </label>
              <label className={styles.field}>
                <span>Description</span>
                <textarea
                  rows="3"
                  value={categoryForm.description}
                  onChange={(event) =>
                    setCategoryForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </label>
              <label className={styles.field}>
                <span>Image path or URL</span>
                <input
                  value={categoryForm.image}
                  onChange={(event) =>
                    setCategoryForm((current) => ({
                      ...current,
                      image: event.target.value,
                    }))
                  }
                />
              </label>
              <label className={styles.field}>
                <span>Sort order</span>
                <input
                  type="number"
                  step="1"
                  value={categoryForm.sortOrder}
                  onChange={(event) =>
                    setCategoryForm((current) => ({
                      ...current,
                      sortOrder: event.target.value,
                    }))
                  }
                />
              </label>
              <div className={styles.modalActions}>
                <button
                  className={styles.secondaryButton}
                  type="button"
                  onClick={closeCategoryEditor}
                  disabled={categorySaving}
                >
                  Cancel
                </button>
                <button
                  className={styles.primaryButton}
                  type="submit"
                  disabled={categorySaving}
                >
                  {categorySaving
                    ? 'Saving...'
                    : categoryEditor.mode === 'create'
                      ? 'Create category'
                      : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {orderEditor ? (
        <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOrderEditor(null); }}>
          <div className={`${styles.modal} ${styles.orderModal}`} role="dialog" aria-modal="true" aria-labelledby="order-editor-title">
            <div className={styles.modalHeader}>
              <div><p className={styles.eyebrow}>Order detail</p><h2 id="order-editor-title">{orderEditor.orderNumber || orderEditor._id}</h2></div>
              <button className={styles.close} type="button" onClick={() => setOrderEditor(null)}>Close</button>
            </div>
            <div className={styles.orderOverview}>
              <p><span>Customer</span><strong>{orderEditor.customerName || orderEditor.contactEmail || orderEditor.customerEmail || '—'}</strong></p>
              <p><span>Email</span><strong>{orderEditor.customerEmail || orderEditor.contactEmail || '—'}</strong></p>
              <p><span>Payment</span><strong>{orderEditor.paymentMethod || '—'} · {orderEditor.status || 'pending'}</strong></p>
              <p><span>Placed</span><strong>{formatDate(orderEditor.placedAt)}</strong></p>
            </div>
            <div className={styles.orderItems}>
              <h3>Line items</h3>
              {(orderEditor.items || []).map((item, index) => (
                <div className={styles.orderItem} key={`${item.productId || item.name}-${index}`}>
                  <span><strong>{item.name || item.productName || 'Product'}</strong><small>{item.productId || ''} · Qty {item.qty || item.quantity || 1}</small></span>
                  <strong>{money(((item.unitPriceCents ?? item.priceCents ?? 0) * (item.qty || item.quantity || 1)) / 100)}</strong>
                </div>
              ))}
            </div>
            <div className={styles.orderOverview}>
              <p><span>Shipping address</span><strong>{[
                orderEditor.shippingAddress?.name, orderEditor.shippingAddress?.line1,
                orderEditor.shippingAddress?.line2, orderEditor.shippingAddress?.city,
                orderEditor.shippingAddress?.state, orderEditor.shippingAddress?.postalCode,
                orderEditor.shippingAddress?.country,
              ].filter(Boolean).join(', ') || '—'}</strong></p>
              <p><span>Subtotal</span><strong>{money((orderEditor.subtotalCents || 0) / 100)}</strong></p>
              <p><span>Shipping</span><strong>{money((orderEditor.shippingCents || 0) / 100)}</strong></p>
              <p><span>Tax</span><strong>{money((orderEditor.taxCents || 0) / 100)}</strong></p>
              <p><span>Total</span><strong>{money((orderEditor.totalCents || 0) / 100)}</strong></p>
            </div>
            <form className={styles.form} onSubmit={saveOrderDetails}>
              <div className={styles.formGrid}>
                <label className={styles.field}><span>Carrier</span><input maxLength="80" value={orderForm.carrier} onChange={(event) => setOrderForm((current) => ({ ...current, carrier: event.target.value }))} /></label>
                <label className={styles.field}><span>Tracking number</span><input maxLength="120" value={orderForm.trackingNumber} onChange={(event) => setOrderForm((current) => ({ ...current, trackingNumber: event.target.value }))} /></label>
              </div>
              <label className={styles.field}><span>Internal order note</span><textarea rows="3" maxLength="2000" value={orderForm.internalNote} onChange={(event) => setOrderForm((current) => ({ ...current, internalNote: event.target.value }))} /></label>
              <label className={styles.field}><span>Fulfillment note</span><textarea rows="3" maxLength="2000" value={orderForm.fulfillmentNote} onChange={(event) => setOrderForm((current) => ({ ...current, fulfillmentNote: event.target.value }))} /></label>
              {Array.isArray(orderEditor.statusHistory) && orderEditor.statusHistory.length ? <div className={styles.orderItems}><h3>Status history</h3>{orderEditor.statusHistory.slice().reverse().map((entry, index) => <p key={`${entry.at}-${index}`}>{entry.from} → {entry.to} · {formatDate(entry.at)}</p>)}</div> : null}
              <div className={styles.modalActions}><button className={styles.primaryButton} type="submit" disabled={busy === `order-${orderEditor._id}`}>{busy === `order-${orderEditor._id}` ? 'Saving…' : 'Save order details'}</button></div>
            </form>
          </div>
        </div>
      ) : null}

      {customerEditor ? (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeCustomerEditor();
          }}
        >
          <div
            className={`${styles.modal} ${styles.customerModal}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-editor-title"
          >
            <div className={styles.modalHeader}>
              <div>
                <p className={styles.eyebrow}>Customer account</p>
                <h2 id="customer-editor-title">{customerEditor.id ? 'Edit user' : 'Create customer account'}</h2>
              </div>
              <button className={styles.close} type="button" onClick={closeCustomerEditor}>
                Close
              </button>
            </div>

            <section className={styles.customerDetails} aria-label="User information">
              <form className={styles.form} onSubmit={handleCustomerSave}>
                <div className={styles.formGrid}>
                  <label className={styles.field}>
                    <span>Name</span>
                    <input
                      required
                      minLength="2"
                      maxLength="80"
                      value={customerForm.name}
                      onChange={(event) => setCustomerForm((current) => ({ ...current, name: event.target.value }))}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Email</span>
                    <input
                      required
                      type="email"
                      value={customerForm.email}
                      onChange={(event) => setCustomerForm((current) => ({ ...current, email: event.target.value }))}
                    />
                  </label>
                  {customerEditor.id ? <label className={styles.field}>
                    <span>Role</span>
                    <select
                      value={customerForm.role}
                      disabled={customerEditor.id === profile.id}
                      onChange={(event) => setCustomerForm((current) => ({ ...current, role: event.target.value }))}
                    >
                      <option value="customer">customer</option>
                      <option value="admin">admin</option>
                    </select>
                  </label> : null}
                </div>

                {!customerEditor.id ? (
                  <>
                    <label className={styles.field}>
                      <span>Initial password</span>
                      <AdminPasswordInput required minLength="8" maxLength="72" autoComplete="new-password" value={newCustomerPassword} onChange={(event) => setNewCustomerPassword(event.target.value)} />
                    </label>
                    <p className={styles.passwordIntro}>{PASSWORD_REQUIREMENTS}</p>
                  </>
                ) : null}

                {customerEditor.id ? <div className={styles.customerMeta}>
                  <p><span>Joined</span><strong>{formatDate(customerEditor.createdAt)}</strong></p>
                  <p><span>Account status</span><strong>{customerEditor.disabledAt ? 'Suspended' : 'Active'}</strong></p>
                  <p><span>Orders</span><strong>{customerEditor.orderCount ?? 0}</strong></p>
                  <p><span>Lifetime value</span><strong>{money((customerEditor.lifetimeValueCents || 0) / 100)}</strong></p>
                  <p><span>Cart items</span><strong>{customerEditor.cartCount ?? 0}</strong></p>
                  <p><span>Wishlist items</span><strong>{customerEditor.wishlistCount ?? 0}</strong></p>
                </div> : null}

                {Array.isArray(customerEditor.addresses) && customerEditor.addresses.length ? (
                  <div className={styles.customerAddresses}>
                    <p className={styles.eyebrow}>Saved addresses</p>
                    {customerEditor.addresses.map((address, index) => (
                      <p key={address.id || index}>
                        <strong>{address.label || 'Address'}</strong>
                        {address.isDefault ? ' · Default' : ''}<br />
                        {[address.name, address.line1, address.line2, address.city, address.state, address.postalCode, address.country]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    ))}
                  </div>
                ) : null}

                {Array.isArray(customerEditor.recentOrders) && customerEditor.recentOrders.length ? (
                  <div className={styles.customerAddresses}>
                    <p className={styles.eyebrow}>Recent orders</p>
                    {customerEditor.recentOrders.map((order) => <p key={order._id}><strong>{order.orderNumber || order._id}</strong> · {order.status} · {money((order.totalCents || 0) / 100)} · {formatDate(order.placedAt)}</p>)}
                  </div>
                ) : null}

                {Array.isArray(customerEditor.auditHistory) && customerEditor.auditHistory.length ? (
                  <div className={styles.customerAddresses}>
                    <p className={styles.eyebrow}>Admin audit history</p>
                    {customerEditor.auditHistory.map((entry) => (
                      <p key={entry._id}><strong>{entry.action.replaceAll('.', ' ')}</strong> · {entry.actorEmail} · {formatDate(entry.createdAt)}{entry.details?.role ? ` · role: ${entry.details.role}` : ''}{entry.details?.accountStatus ? ` · ${entry.details.accountStatus}` : ''}</p>
                    ))}
                  </div>
                ) : null}

                {customerError ? <p className={styles.passwordError} role="alert">{customerError}</p> : null}
                <div className={styles.modalActions}>
                  <button className={styles.primaryButton} type="submit" disabled={customerSaving}>
                    {customerSaving ? 'Saving...' : customerEditor.id ? 'Save user info' : 'Create account'}
                  </button>
                </div>
              </form>
            </section>

            {customerEditor.id ? <section className={styles.customerPassword} aria-labelledby="customer-password-title">
              <p className={styles.eyebrow}>Account security</p>
              <h3 id="customer-password-title">Set a new password</h3>
              <p className={styles.passwordIntro}>
                Passwords are stored securely and cannot be viewed. Setting a new one signs this user out of existing sessions.
              </p>
              <form className={styles.form} onSubmit={handlePasswordSave}>
                <label className={styles.field}>
                  <span>New password</span>
                  <AdminPasswordInput
                    required
                    minLength="8"
                    maxLength="72"
                    autoComplete="new-password"
                    value={passwordForm.password}
                    onChange={(event) => setPasswordForm((current) => ({ ...current, password: event.target.value }))}
                    placeholder="Create a strong password"
                  />
                </label>

                <label className={styles.field}>
                  <span>Confirm password</span>
                  <AdminPasswordInput
                    required
                    minLength="8"
                    maxLength="72"
                    autoComplete="new-password"
                    value={passwordForm.confirm}
                    onChange={(event) => setPasswordForm((current) => ({ ...current, confirm: event.target.value }))}
                    placeholder="Repeat the new password"
                  />
                </label>
                <p className={styles.passwordIntro}>{PASSWORD_REQUIREMENTS}</p>

                {passwordError ? <p className={styles.passwordError} role="alert">{passwordError}</p> : null}
                <div className={styles.modalActions}>
                  <button className={styles.secondaryButton} type="button" onClick={closeCustomerEditor} disabled={passwordSaving || customerSaving}>
                    Done
                  </button>
                  <button className={styles.primaryButton} type="submit" disabled={passwordSaving}>
                    {passwordSaving ? 'Updating...' : 'Set password'}
                  </button>
                </div>
              </form>
            </section> : null}
          </div>
        </div>
      ) : null}
    </main>
  );
}

export default AdminPage;

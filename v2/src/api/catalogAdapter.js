
const categoryArt = {
  'industrial-safety': 'helmet',
  'safety-items': 'helmet',
  'fasteners': 'bolt',
  'bearings': 'bearing',
  'electrical-items': 'cable',
  'lubricants': 'oil',
  'tools': 'spanner',
  'industrial-stationery': 'marker',
  'hydraulics-pneumatics': 'fitting',
  'adhesives-sealants': 'sealant',
};

// Convert Django product into frontend format.
export function mapProduct(
  product,
  categories = [],
  brands = []
) {
  const category = categories.find(
    (c) => String(c.id) === String(product.category)
  );

  const brand = brands.find(
    (b) => String(b.id) === String(product.brand)
  );

  return {
    id: String(product.id),
    sku: product.sku,
    name: product.name,

    brand: brand?.name || 'Unbranded',
    category: category?.slug || '',
    categoryName: category?.name || 'Uncategorized',

    unit: product.unit || 'piece',
    price: Number(product.base_price),
    moq: product.minimum_order_quantity ?? 1,

    stock: 0,
    inStock: false,

    art: categoryArt[category?.slug] || '',
    imageUrl: product.primary_image_url || product.images?.find(i => i.is_primary)?.image_url || product.images?.[0]?.image_url || product.image_url || '',
    images: Array.isArray(product.images) ? product.images : [],
    stockUnknown: true,
    quoteRequired: !!product.is_quote_required,

    specs: product.specifications || {},
    description: product.description || '',

    active: product.is_active !== false,
    createdAt: product.created_at || '',
  };
}

// Convert Django product array into catalog response.
export function mapProductList(
  products,
  categories = [],
  brands = [],
  params = {}
) {
  let items = products
    .map((p) => mapProduct(p, categories, brands))
    .filter((p) => p.active);

  const term = String(params.q || '')
    .toLowerCase()
    .trim();

  // Category filter.
  if (params.category) {
    items = items.filter(
      (p) => p.category === params.category
    );
  }

  // Search.
  if (term) {
    items = items.filter((p) =>
      [p.name, p.sku, p.brand, p.categoryName]
        .some((v) =>
          String(v || '').toLowerCase().includes(term)
        )
    );
  }

  // Filter counts.
  const brandCounts = {};

  items.forEach((p) => {
    brandCounts[p.brand] =
      (brandCounts[p.brand] || 0) + 1;
  });

  const facets = {
    brands: Object.entries(brandCounts).map(
      ([name, count]) => ({ name, count })
    ),
    inStock: items.filter((p) => p.inStock).length,
    outOfStock: items.filter((p) => !p.inStock && !p.stockUnknown).length,
    stockUnknown: items.filter(p=>p.stockUnknown).length,
  };

  // Brand filter.
  if (params.brand) {
    const selected = String(params.brand).split(',');
    items = items.filter(
      (p) => selected.includes(p.brand)
    );
  }

  // Price filters.
  if (params.minPrice) {
    items = items.filter(
      (p) => p.price >= Number(params.minPrice)
    );
  }

  if (params.maxPrice) {
    items = items.filter(
      (p) => p.price <= Number(params.maxPrice)
    );
  }

  // Stock filter.
  if (String(params.inStock) === 'true') {
    items = items.filter((p) => p.inStock);
  }

  // Featured products: available stock only.
  if (params.featured) {
    const seen = new Set();

    items = items
      .filter((p) => p.inStock || p.stockUnknown)
      .sort((a, b) => b.stock - a.stock)
      .filter((p) => {
        if (seen.has(p.category)) return false;
        seen.add(p.category);
        return true;
      });
  }

  // Sorting.
  const sorters = {
    price_asc: (a, b) => a.price - b.price,
    price_desc: (a, b) => b.price - a.price,
    newest: (a, b) =>
      b.createdAt.localeCompare(a.createdAt),
  };

  if (sorters[params.sort]) {
    items.sort(sorters[params.sort]);
  }

  // Pagination.
  const page = Math.max(
    1, Number(params.page) || 1
  );

  const pageSize = Math.max(
    1, Number(params.pageSize) || 12
  );

  const total = items.length;

  return {
    items: items.slice(
      (page - 1) * pageSize,
      page * pageSize
    ),
    total,
    page,
    pageSize,
    facets,
  };
}

// Convert Django categories into frontend format.
export function mapCategories(
  categories,
  products = []
) {
  return categories
    .filter((c) => c.is_active !== false)
    .map((c) => ({
      id: String(c.id),
      slug: c.slug,
      name: c.name,
      description: c.description || '',
      imageUrl: c.image_url || '',
      art: categoryArt[c.slug] || '',

      productCount: products.filter(
        (p) =>
          String(p.category) === String(c.id) &&
          p.is_active !== false
      ).length,
    }));
}

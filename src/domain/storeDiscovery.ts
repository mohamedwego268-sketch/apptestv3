/**
 * Store discovery filters — age / need / size, from catalog data only.
 *
 * Honesty rules:
 * - Age: only the listing's own ageStage counts. `all` matches every age
 *   filter; an unknown ageStage matches no specific age filter (never
 *   presented as suitable for an age nobody declared).
 * - Need: only an explicit needKeys declaration counts, mapped to its
 *   need group in storeNeeds. No inference from title or category.
 * - Size: only size-like variants the listing actually declares.
 * - Seller: the listing's own seller/provider name, labelled illustrative
 *   in the preview catalog; absent name = no seller line, never invented.
 */
import type { CommercialCatalogItem } from './familySpaceCore';
import { STORE_NEED_CATALOG, type NeedGroup } from './storeNeeds';

export type StoreAgeFilter = 'all' | '0-2' | '2-5' | '5-8';

export interface StoreDiscoveryFilters {
  age: StoreAgeFilter;
  /** Need group id, or 'all'. */
  needGroup: NeedGroup | 'all';
  /** Exact declared size variant, or 'all'. */
  size: string;
}

export const EMPTY_STORE_DISCOVERY_FILTERS: StoreDiscoveryFilters = {
  age: 'all',
  needGroup: 'all',
  size: 'all',
};

export const STORE_AGE_FILTER_OPTIONS: readonly {
  id: StoreAgeFilter;
  labelAr: string;
  labelEn: string;
}[] = [
  { id: 'all', labelAr: 'كل الأعمار', labelEn: 'All ages' },
  { id: '0-2', labelAr: '٠–٢ سنة', labelEn: '0–2 years' },
  { id: '2-5', labelAr: '٢–٥ سنوات', labelEn: '2–5 years' },
  { id: '5-8', labelAr: '٥–٨ سنوات', labelEn: '5–8 years' },
];

export const STORE_NEED_GROUP_LABELS: Record<NeedGroup, { ar: string; en: string }> = {
  feeding: { ar: 'أكل ورضاعة', en: 'Feeding' },
  diapering: { ar: 'حفاضات وتغيير', en: 'Diapering & change' },
  sleep: { ar: 'نوم', en: 'Sleep' },
  clothing: { ar: 'ملابس وأحذية', en: 'Clothing & shoes' },
  'bath-care': { ar: 'حمام وعناية', en: 'Bath & care' },
  safety: { ar: 'أمان البيت', en: 'Home safety' },
  'play-learning': { ar: 'لعب وتعلّم', en: 'Play & learning' },
  school: { ar: 'حضانة ومدرسة', en: 'Nursery & school' },
  outdoor: { ar: 'خروج وحركة', en: 'Outings & movement' },
  'home-organization': { ar: 'تنظيم البيت والشنط', en: 'Home & bags' },
};

const NEED_GROUP_BY_KEY = new Map(
  STORE_NEED_CATALOG.map((need) => [need.needKey, need.needGroup]),
);

/** Declared needKeys, read defensively; absent/invalid = no match. */
export function declaredStoreNeedKeys(item: CommercialCatalogItem): string[] {
  const raw = (item as CommercialCatalogItem & { needKeys?: unknown }).needKeys;
  if (!Array.isArray(raw)) return [];
  return [
    ...new Set(
      raw
        .filter((key): key is string => typeof key === 'string' && key.trim().length > 0)
        .map((key) => key.trim().toLowerCase()),
    ),
  ].slice(0, 12);
}

export function itemNeedGroups(item: CommercialCatalogItem): NeedGroup[] {
  const groups = new Set<NeedGroup>();
  for (const key of declaredStoreNeedKeys(item)) {
    const group = NEED_GROUP_BY_KEY.get(key);
    if (group) groups.add(group);
  }
  return [...groups];
}

/** Need groups that at least one listing in this catalog actually declares. */
export function availableNeedGroups(
  items: readonly CommercialCatalogItem[],
): { id: NeedGroup; labelAr: string; labelEn: string; count: number }[] {
  const counts = new Map<NeedGroup, number>();
  for (const item of items) {
    for (const group of itemNeedGroups(item)) {
      counts.set(group, (counts.get(group) || 0) + 1);
    }
  }
  return (Object.keys(STORE_NEED_GROUP_LABELS) as NeedGroup[])
    .filter((group) => (counts.get(group) || 0) > 0)
    .map((group) => ({
      id: group,
      labelAr: STORE_NEED_GROUP_LABELS[group].ar,
      labelEn: STORE_NEED_GROUP_LABELS[group].en,
      count: counts.get(group) || 0,
    }));
}

const SIZE_LIKE = /مقاس|size/i;

/** Size-like variants the listing itself declares, cleaned and deduped. */
export function declaredSizeVariants(item: CommercialCatalogItem): string[] {
  return [
    ...new Set(
      (item.variants || [])
        .filter((variant) => typeof variant === 'string' && SIZE_LIKE.test(variant))
        .map((variant) => variant.trim())
        .filter(Boolean),
    ),
  ];
}

/** Distinct declared sizes across the catalog, with honest counts. */
export function availableSizeOptions(
  items: readonly CommercialCatalogItem[],
): { size: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const size of declaredSizeVariants(item)) {
      counts.set(size, (counts.get(size) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([size, count]) => ({ size, count }))
    .sort((a, b) => b.count - a.count || a.size.localeCompare(b.size, 'ar'));
}

export function matchesStoreDiscoveryFilters(
  item: CommercialCatalogItem,
  filters: StoreDiscoveryFilters,
): boolean {
  if (filters.age !== 'all') {
    // 'all' on the listing means declared for every age; unknown ageStage
    // is not a match for a specific age.
    if (item.ageStage !== filters.age && item.ageStage !== 'all') return false;
  }
  if (filters.needGroup !== 'all' && !itemNeedGroups(item).includes(filters.needGroup)) {
    return false;
  }
  if (filters.size !== 'all' && !declaredSizeVariants(item).includes(filters.size)) {
    return false;
  }
  return true;
}

export function filterStoreDiscoveryItems<T extends CommercialCatalogItem>(
  items: readonly T[],
  filters: StoreDiscoveryFilters,
): T[] {
  if (filters.age === 'all' && filters.needGroup === 'all' && filters.size === 'all') {
    return [...items];
  }
  return items.filter((item) => matchesStoreDiscoveryFilters(item, filters));
}

export function activeStoreDiscoveryFilterCount(filters: StoreDiscoveryFilters): number {
  return (
    (filters.age !== 'all' ? 1 : 0) +
    (filters.needGroup !== 'all' ? 1 : 0) +
    (filters.size !== 'all' ? 1 : 0)
  );
}

/**
 * Seller/provider line for a card. Preview listings say so plainly;
 * a listing with no named seller gets no line instead of an invented one.
 */
export function storeSellerLabel(
  item: CommercialCatalogItem,
  options: { isDemoCatalog: boolean; isEn: boolean },
): string | null {
  const name = (item.providerName || item.sellerName || '').trim();
  if (!name) return null;
  const isService = item.kind === 'service';
  if (options.isDemoCatalog) {
    // The demo seed already names itself illustrative; don't say it twice.
    if (/توضيحي|illustrative|sample/i.test(name)) return name;
    return options.isEn
      ? `${isService ? 'Sample provider' : 'Sample seller'}: ${name}`
      : `${isService ? 'مقدم خدمة توضيحي' : 'بائع توضيحي'}: ${name}`;
  }
  return options.isEn
    ? `${isService ? 'Provider' : 'Seller'}: ${name}`
    : `${isService ? 'مقدم الخدمة' : 'البائع'}: ${name}`;
}

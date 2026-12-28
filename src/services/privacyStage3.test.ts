import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  DEFAULT_SEED,
  STORAGE_KEY,
  getEffectivePermissions,
  normalizeAppData,
  validateImportedJson,
} from '../domain/familySpaceCore';
import type { DynamicContentCatalogItem } from '../domain/contentRecommendationEngine';
import {
  MAX_PERSISTED_FAMILY_STATE_CHARS,
  createEmptyFamilySpaceState,
  loadPersistedFamilyState,
  requestCurrentCityGeolocation,
  saveFamilySpaceState,
  savePersistedFamilyState,
  stripSecretsForLocalPersistence,
} from './familyStorageService';
import {
  ONBOARDING_DRAFT_TTL_MS,
  OnboardingFlowController,
} from './OnboardingFlowController';
import {
  filterAndSanitizeDynamicContentRows,
  isSignableDynamicMediaAsset,
  sanitizeDynamicCtaTarget,
} from './dynamicContentService';

class MemoryStorage {
  private store = new Map<string, string>();
  get length(): number { return this.store.size; }
  clear(): void { this.store.clear(); }
  getItem(key: string): string | null { return this.store.get(key) ?? null; }
  key(index: number): string | null { return [...this.store.keys()][index] ?? null; }
  removeItem(key: string): void { this.store.delete(key); }
  setItem(key: string, value: string): void { this.store.set(key, value); }
}

const storage = new MemoryStorage();
(globalThis as Record<string, unknown>).window = { localStorage: storage };

beforeEach(() => storage.clear());

describe('family storage privacy', () => {
  it('strips secret-shaped keys at any depth before local persistence', () => {
    const clean = stripSecretsForLocalPersistence({
      parentName: 'سارة',
      password: 'x',
      nested: { access_token: 'x', otpCode: '123456', note: 'ok', cardNumber: 'x' },
      list: [{ refreshToken: 'x', keep: 1 }],
    }) as Record<string, unknown>;
    const serialized = JSON.stringify(clean);
    assert.equal(serialized.includes('password'), false);
    assert.equal(serialized.includes('access_token'), false);
    assert.equal(serialized.includes('otpCode'), false);
    assert.equal(serialized.includes('cardNumber'), false);
    assert.equal(serialized.includes('refreshToken'), false);
    assert.equal(serialized.includes('ok'), true);
  });

  it('legacy storage never returns a locally stored verifiedFamilyId as verified', () => {
    const state = normalizeAppData({
      ...DEFAULT_SEED,
      verifiedFamilyId: '550e8400-e29b-41d4-a716-446655440000',
    });
    savePersistedFamilyState(state);
    assert.equal(storage.getItem(STORAGE_KEY)?.includes('550e8400'), false);
    assert.equal(loadPersistedFamilyState().verifiedFamilyId ?? null, null);
  });

  it('geolocation result carries city-centre coords, not exact GPS coords', () => {
    const exact = { latitude: 30.0444201, longitude: 31.2357123 };
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        geolocation: {
          getCurrentPosition: (ok: (pos: unknown) => void) =>
            ok({ coords: exact }),
        },
      },
    });
    const holder: { result: { coords: { lat: number; lng: number }; distanceKm: number } | null } = { result: null };
    requestCurrentCityGeolocation('EG', 'القاهرة', (detected) => { holder.result = detected; });
    assert.ok(holder.result);
    assert.notEqual(holder.result.coords.lat, exact.latitude);
    assert.notEqual(holder.result.coords.lng, exact.longitude);
    assert.equal(Number.isInteger(holder.result.distanceKm), true);
  });
});

describe('stage4 storage/content hardening', () => {
  it('strips snake_case secret keys and secret values under innocent keys', () => {
    const clean = stripSecretsForLocalPersistence({
      api_key: 'x', otp_code: 'x', card_number: 'x', verification_code: 'x',
      privateKey: 'x', auth: { user: 'x' }, session: 'x',
      note: 'sk-0123456789abcdefghij', keep: 'ok',
    }) as Record<string, unknown>;
    assert.deepEqual(Object.keys(clean).sort(), ['keep', 'note']);
    assert.equal(clean.note, '');
    assert.equal(clean.keep, 'ok');
  });

  it('empty family state carries no demo shipping address or city', () => {
    const empty = createEmptyFamilySpaceState();
    assert.equal(empty.shippingAddress.recipientName, '');
    assert.equal(empty.shippingAddress.streetDetails, '');
    assert.equal(empty.shippingAddress.phone, '');
    assert.equal(empty.parentAccounts.mother.city, '');
    assert.deepEqual(empty.serviceBookings, []);
    assert.equal(empty.communityState, undefined);
    assert.equal(empty.chatState, undefined);
  });

  it('dynamic rows drop extra columns and reject bad audience/age', () => {
    const now = new Date('2026-06-01T00:00:00.000Z');
    const row = catalogRow({}) as unknown as Record<string, unknown>;
    row.internal_notes = 'do-not-ship';
    const [clean] = filterAndSanitizeDynamicContentRows(
      [row as never], { authenticated: true, now, surface: 'parent' },
    );
    assert.equal('internal_notes' in clean, false);
    const bad = filterAndSanitizeDynamicContentRows([
      catalogRow({ audience: 'everyone' as never }),
      catalogRow({ age_min_months: 60, age_max_months: 12 }),
      catalogRow({ age_min_months: -1 }),
    ], { authenticated: true, now });
    assert.deepEqual(bad, []);
  });

  it('CTA and media paths reject bidi, encoded traversal and query tricks', () => {
    assert.equal(sanitizeDynamicCtaTarget('/store\u202egnp.exe'), null);
    assert.equal(sanitizeDynamicCtaTarget('/%2f%2fevil.example'), null);
    assert.equal(sanitizeDynamicCtaTarget('/store'), '/store');
    const base = {
      id: 'x', media_type: 'image' as const, storage_path: 'platform/a.png',
      poster_path: null, approval_status: 'approved', visibility: 'public',
    };
    assert.equal(isSignableDynamicMediaAsset({ ...base, storage_path: 'a/%2e%2e/b.png' }), false);
    assert.equal(isSignableDynamicMediaAsset({ ...base, storage_path: 'a/b.png?x=1' }), false);
    assert.equal(isSignableDynamicMediaAsset(base), true);
  });

  it('onboarding rejects impossible birth dates and strips bidi from names', () => {
    const [child] = OnboardingFlowController.sanitizeChildrenList([
      { id: 1, name: 'ليان\u202e', gender: 'girl', ageStagePreset: 'custom', birth: '2022-02-31', interests: 'رسم', avatarTheme: 'artist' },
    ], true);
    assert.notEqual(child.birth, '2022-02-31');
    assert.equal(child.name.includes('\u202e'), false);
  });
});

describe('onboarding privacy', () => {
  it('persisted profile drops sessionToken and unverified claims', () => {
    OnboardingFlowController.persistUserSession({
      userId: 'user-1',
      familyId: '1',
      verifiedFamilyId: 'not-a-uuid',
      isDbVerified: true,
      syncedToDb: true,
      sessionToken: 'must-not-be-stored',
      fullName: 'سارة',
      email: 'sara@example.com',
      phone: '501234567',
      city: 'الرياض',
      country: 'SA',
      childrenCount: 1,
      isCoParentLinked: false,
    });
    const raw = storage.getItem(OnboardingFlowController.STORAGE_KEY) ?? '';
    assert.equal(raw.includes('must-not-be-stored'), false);
    assert.equal(raw.includes('sessionToken'), false);
    const saved = OnboardingFlowController.getSavedProfile();
    assert.equal(saved?.verifiedFamilyId, null);
    assert.equal(saved?.isDbVerified, false);
    assert.equal(saved?.syncedToDb, false);
  });

  it('legacy stored token is removed on read', () => {
    storage.setItem(OnboardingFlowController.STORAGE_KEY, JSON.stringify({
      userId: 'user-1', fullName: 'سارة', familyId: '1', email: '', phone: '',
      city: '', country: 'EG', childrenCount: 0, isCoParentLinked: false,
      sessionToken: 'legacy-token',
    }));
    const saved = OnboardingFlowController.getSavedProfile();
    assert.equal(saved?.sessionToken, undefined);
    assert.equal((storage.getItem(OnboardingFlowController.STORAGE_KEY) ?? '').includes('legacy-token'), false);
  });

  it('draft never stores OTP or verified flag, and empty fields stay empty', () => {
    OnboardingFlowController.saveDraft('VERIFY_METHOD', {
      parentName: '', email: '', phone: '', otpCode: '123456', isOtpVerified: true,
      coParentName: '', coParentEmail: '', coParentPhone: '',
    });
    const raw = storage.getItem(OnboardingFlowController.DRAFT_KEY) ?? '';
    assert.equal(raw.includes('123456'), false);
    const draft = OnboardingFlowController.loadDraft();
    assert.equal(draft?.otpCode, '');
    assert.equal(draft?.isOtpVerified, false);
    assert.equal(draft?.parentName, '');
    assert.equal(draft?.email, '');
    assert.equal(draft?.phone, '');
    assert.equal(draft?.coParentEmail, '');
  });

  it('expired draft is removed instead of restored', () => {
    OnboardingFlowController.saveDraft('CHILDREN', { parentName: 'سارة' });
    const parsed = JSON.parse(storage.getItem(OnboardingFlowController.DRAFT_KEY) ?? '{}');
    parsed.updatedAt = new Date(Date.now() - ONBOARDING_DRAFT_TTL_MS - 1000).toISOString();
    storage.setItem(OnboardingFlowController.DRAFT_KEY, JSON.stringify(parsed));
    assert.equal(OnboardingFlowController.loadDraft(), null);
    assert.equal(storage.getItem(OnboardingFlowController.DRAFT_KEY), null);
  });

  it('children draft is capped and future birth dates are rejected', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({
      id: i + 1, name: `طفل ${i}`, gender: 'boy' as const,
      ageStagePreset: 'custom' as const, birth: '2999-01-01',
      interests: 'لعب', avatarTheme: 'astronaut' as const,
    }));
    const sanitized = OnboardingFlowController.sanitizeChildrenList(many, true);
    assert.equal(sanitized.length, 12);
    assert.notEqual(sanitized[0].birth, '2999-01-01');
  });
});

function catalogRow(overrides: Partial<DynamicContentCatalogItem>): DynamicContentCatalogItem {
  return {
    id: '550e8400-e29b-41d4-a716-446655440000',
    content_key: 'tip-1', title_ar: 'عنوان', title_en: 'Title',
    summary_ar: '', summary_en: '', body_ar: '', body_en: '',
    content_type: 'tip', topic: 'routine', audience: 'parent', language: 'both',
    age_min_months: null, age_max_months: null,
    tags: [], interest_tags: [], hobby_tags: [], sport_tags: [],
    safety_level: 'general', review_status: 'approved', is_published: true,
    is_featured: false, sort_weight: 0, media_asset_id: null,
    source_name: null, source_url: 'https://example.com/ref',
    cta_label_ar: '', cta_label_en: '', cta_target: null,
    published_at: '2026-01-01T00:00:00.000Z', expires_at: null,
    ...overrides,
  } as DynamicContentCatalogItem;
}

describe('dynamic content privacy', () => {
  const now = new Date('2026-06-01T00:00:00.000Z');

  it('filters medical, expired, future, draft and anonymous-sensitive rows', () => {
    const rows = [
      catalogRow({ content_key: 'ok', audience: 'family' }),
      catalogRow({ content_key: 'medical', safety_level: 'medical' as never }),
      catalogRow({ content_key: 'expired', expires_at: '2026-05-01T00:00:00.000Z' }),
      catalogRow({ content_key: 'future', published_at: '2026-07-01T00:00:00.000Z' }),
      catalogRow({ content_key: 'draft', is_published: false }),
      catalogRow({ content_key: 'sensitive', safety_level: 'sensitive' }),
    ];
    const anon = filterAndSanitizeDynamicContentRows(rows, { authenticated: false, now });
    assert.deepEqual(anon.map((row) => row.content_key), ['ok']);
    // من غير سطح صريح الافتراضي سطح الطفل: المسجل ما ياخدش حساس.
    const memberDefault = filterAndSanitizeDynamicContentRows(rows, { authenticated: true, now });
    assert.deepEqual(memberDefault.map((row) => row.content_key), ['ok']);
    const member = filterAndSanitizeDynamicContentRows(rows, { authenticated: true, now, surface: 'parent' });
    assert.deepEqual(member.map((row) => row.content_key), ['ok', 'sensitive']);
  });

  it('sanitizes source and CTA links', () => {
    const [row] = filterAndSanitizeDynamicContentRows([
      catalogRow({ source_url: 'javascript:alert(1)', cta_target: '//evil.example/x' }),
    ], { authenticated: true, now, surface: 'parent' });
    assert.equal(row.source_url, null);
    assert.equal(row.cta_target, null);
    assert.equal(sanitizeDynamicCtaTarget('/store'), '/store');
    assert.equal(sanitizeDynamicCtaTarget('https://example.com/x'), 'https://example.com/x');
    assert.equal(sanitizeDynamicCtaTarget('http://example.com/x'), null);
  });

  it('only approved public media with a safe path is signable', () => {
    const base = {
      id: 'x', media_type: 'image' as const, storage_path: 'platform/a.png',
      poster_path: null, approval_status: 'approved', visibility: 'public',
    };
    assert.equal(isSignableDynamicMediaAsset(base), true);
    assert.equal(isSignableDynamicMediaAsset({ ...base, approval_status: 'pending_review' }), false);
    assert.equal(isSignableDynamicMediaAsset({ ...base, visibility: 'partner_only' }), false);
    assert.equal(isSignableDynamicMediaAsset({ ...base, storage_path: '../secret.png' }), false);
    assert.equal(isSignableDynamicMediaAsset({ ...base, poster_path: '/abs.png' }), false);
  });
});

describe('stage5 surface separation and storage limits', () => {
  const now = new Date('2026-06-01T00:00:00.000Z');
  const rows = () => [
    catalogRow({ content_key: 'general-child', audience: 'child' }),
    catalogRow({ content_key: 'general-family', audience: 'family' }),
    catalogRow({ content_key: 'general-parent', audience: 'parent' }),
    catalogRow({ content_key: 'sensitive-parent', audience: 'parent', safety_level: 'sensitive' }),
    catalogRow({ content_key: 'sensitive-family', audience: 'family', safety_level: 'sensitive' }),
    catalogRow({ content_key: 'sensitive-child', audience: 'child', safety_level: 'sensitive' }),
  ];

  it('child surface never receives sensitive or parent-audience rows, even authenticated', () => {
    for (const authenticated of [true, false]) {
      const keys = filterAndSanitizeDynamicContentRows(rows(), {
        authenticated, now, surface: 'child',
      }).map((row) => row.content_key);
      assert.deepEqual(keys, ['general-child', 'general-family']);
    }
    // الافتراضي من غير سطح = سطح الطفل الأضيق.
    const defaultKeys = filterAndSanitizeDynamicContentRows(rows(), {
      authenticated: true, now,
    }).map((row) => row.content_key);
    assert.deepEqual(defaultKeys, ['general-child', 'general-family']);
  });

  it('parent surface gets sensitive parent/family only when authenticated; sensitive-child never ships', () => {
    const member = filterAndSanitizeDynamicContentRows(rows(), {
      authenticated: true, now, surface: 'parent',
    }).map((row) => row.content_key);
    assert.deepEqual(member, [
      'general-child', 'general-family', 'general-parent',
      'sensitive-parent', 'sensitive-family',
    ]);
    const anon = filterAndSanitizeDynamicContentRows(rows(), {
      authenticated: false, now, surface: 'parent',
    }).map((row) => row.content_key);
    assert.deepEqual(anon, ['general-child', 'general-family', 'general-parent']);
  });

  it('Arabic secret keys are stripped without eating family/home keys', () => {
    const clean = stripSecretsForLocalPersistence({
      'كلمة_السر': 'x', 'الرقم_السري': 'x', 'رمز_التحقق': 'x',
      'توكن_الوصول': 'x', 'مفتاح_سري': 'x', 'رقم_البطاقة': 'x',
      'كلمة_المرور': 'x', 'كود_التحقق': 'x', nested: { 'باسورد': 'x', keep: 1 },
      'أسرة': 'keep', 'اسم_الأسرة': 'keep2', 'مفتاح_البيت': 'keep3',
      note: 'xoxb-1234567890-abcdefghij',
    }) as Record<string, unknown>;
    assert.deepEqual(
      Object.keys(clean).sort(),
      ['nested', 'note', 'أسرة', 'اسم_الأسرة', 'مفتاح_البيت'].sort(),
    );
    assert.deepEqual(clean.nested, { keep: 1 });
    assert.equal(clean.note, '');
  });

  it('oversized stored family state is not parsed and is left in place', () => {
    const huge = JSON.stringify({
      parentName: 'MARKER',
      pad: 'x'.repeat(MAX_PERSISTED_FAMILY_STATE_CHARS),
    });
    storage.setItem(STORAGE_KEY, huge);
    const loaded = loadPersistedFamilyState();
    assert.notEqual(loaded.parentName, 'MARKER');
    assert.equal(storage.getItem(STORAGE_KEY), huge);
  });

  it('oversized onboarding profile/draft reads are rejected', () => {
    storage.setItem(OnboardingFlowController.STORAGE_KEY, 'x'.repeat(64_001));
    assert.equal(OnboardingFlowController.getSavedProfile(), null);
    storage.setItem(OnboardingFlowController.DRAFT_KEY, 'x'.repeat(256_001));
    assert.equal(OnboardingFlowController.loadDraft(), null);
  });
});

describe('stage6 child-surface links, storage keys and profile TTL', () => {
  const now = new Date('2026-06-01T00:00:00.000Z');

  it('child surface receives no clickable source/CTA at all; parent surface keeps safe ones', () => {
    const row = catalogRow({
      audience: 'child',
      source_url: 'https://example.com/ref',
      cta_target: 'https://example.com/buy',
      cta_label_ar: 'اشتري', cta_label_en: 'Buy',
    });
    const [child] = filterAndSanitizeDynamicContentRows([row], {
      authenticated: true, now, surface: 'child',
    });
    assert.equal(child.source_url, null);
    assert.equal(child.cta_target, null);
    assert.equal(child.cta_label_ar, '');
    assert.equal(child.cta_label_en, '');
    const [parentRow] = filterAndSanitizeDynamicContentRows([row], {
      authenticated: true, now, surface: 'parent',
    });
    assert.equal(parentRow.source_url, 'https://example.com/ref');
    assert.equal(parentRow.cta_target, 'https://example.com/buy');
  });

  it('internal CTA rejects encoded dots/slashes and embedded redirect destinations', () => {
    for (const target of [
      '/%2e%2e/admin', '/x/%2e%2e/admin', '/../admin', '/./admin',
      '/store?next=https://evil.example', '/store//evil.example',
      '/x/%2f%2fevil.example',
    ]) {
      assert.equal(sanitizeDynamicCtaTarget(target), null, target);
    }
    assert.equal(sanitizeDynamicCtaTarget('/store?cat=toys'), '/store?cat=toys');
  });

  it('iban/passcode keys and IBAN values are stripped; family contact data stays', () => {
    const clean = stripSecretsForLocalPersistence({
      iban: 'x', myIban: 'x', passcode: 'x', pin_code: 'x',
      bankAccount: 'x', note: 'SA0380000000608010167519',
      email: 'sara@example.com', phone: '501234567', keep: 'ok',
    }) as Record<string, unknown>;
    assert.deepEqual(Object.keys(clean).sort(), ['email', 'keep', 'note', 'phone']);
    assert.equal(clean.note, '');
    assert.equal(clean.email, 'sara@example.com');
  });

  it('saved profile older than the TTL is removed instead of restored', async () => {
    const { SAVED_PROFILE_TTL_MS } = await import('./OnboardingFlowController');
    OnboardingFlowController.persistUserSession({
      userId: 'user-1', familyId: '1', fullName: 'سارة',
      email: 'sara@example.com', phone: '501234567', city: 'الرياض',
      country: 'SA', childrenCount: 1, isCoParentLinked: false,
    });
    assert.ok(OnboardingFlowController.getSavedProfile());
    const parsed = JSON.parse(storage.getItem(OnboardingFlowController.STORAGE_KEY) ?? '{}');
    parsed.updatedAt = new Date(Date.now() - SAVED_PROFILE_TTL_MS - 1000).toISOString();
    storage.setItem(OnboardingFlowController.STORAGE_KEY, JSON.stringify(parsed));
    assert.equal(OnboardingFlowController.getSavedProfile(), null);
    assert.equal(storage.getItem(OnboardingFlowController.STORAGE_KEY), null);
  });
});

describe('stage7 payment secrets, content text, onboarding fields and headers', () => {
  const now = new Date('2026-06-01T00:00:00.000Z');

  it('payment/webhook keys and Luhn card numbers are stripped; barcode/order/phone stay', () => {
    const clean = stripSecretsForLocalPersistence({
      a: 'sk_live_0123456789abcdefghij', b: 'whsec_0123456789abcdefghij',
      c: '4111 1111 1111 1111', d: '378282246310005',
      barcode: '4006381333931', order: '1234567890123',
      phone: '501234567', email: 'sara@example.com', keep: 'ok',
      backupCodes: ['x'], recovery_code_value: 'x',
    }) as Record<string, unknown>;
    assert.equal(clean.a, '');
    assert.equal(clean.b, '');
    assert.equal(clean.c, '');
    assert.equal(clean.d, '');
    assert.equal(clean.barcode, '4006381333931');
    assert.equal(clean.order, '1234567890123');
    assert.equal(clean.phone, '501234567');
    assert.equal(clean.email, 'sara@example.com');
    assert.equal('backupCodes' in clean, false);
    assert.equal('recovery_code_value' in clean, false);
  });

  it('content text drops bidi/control and source_name drops contact channels', () => {
    const [child] = filterAndSanitizeDynamicContentRows([
      catalogRow({
        audience: 'child', title_ar: 'عنوان\u202eevil\u0007',
        tags: ['لعب\u202e', 'قصص'],
        source_name: 'اتصل 01001234567 أو evil.example.com',
      }),
    ], { authenticated: true, now, surface: 'child' });
    assert.equal(child.title_ar.includes('\u202e'), false);
    assert.equal(child.title_ar.includes('\u0007'), false);
    assert.deepEqual(child.tags, ['لعب', 'قصص']);
    assert.equal(child.source_name, null);
    const [named] = filterAndSanitizeDynamicContentRows([
      catalogRow({ source_name: 'منظمة الصحة العالمية 2024' }),
    ], { authenticated: true, now, surface: 'parent' });
    assert.equal(named.source_name, 'منظمة الصحة العالمية 2024');
    for (const target of ['/store%0a.evil', '/..;/admin', '/x/%09/evil']) {
      assert.equal(sanitizeDynamicCtaTarget(target), null, target);
    }
    assert.equal(sanitizeDynamicCtaTarget('/store?cat=toys'), '/store?cat=toys');
  });

  it('onboarding free-text fields never persist token/card values; contact data stays', () => {
    OnboardingFlowController.saveDraft('CREDENTIALS', {
      parentName: 'سارة', email: 'sara@example.com', phone: '501234567',
      coParentName: 'sk_live_0123456789abcdefghij',
      childrenList: [{
        id: 1, name: 'ليان', gender: 'girl', ageStagePreset: 'custom',
        birth: '2022-05-14', interests: 'رسم 4111 1111 1111 1111',
        avatarTheme: 'artist',
      }],
    });
    const raw = storage.getItem(OnboardingFlowController.DRAFT_KEY) ?? '';
    assert.equal(raw.includes('sk_live_'), false);
    assert.equal(raw.includes('4111'), false);
    const draft = OnboardingFlowController.loadDraft();
    assert.equal(draft?.parentName, 'سارة');
    assert.equal(draft?.email, 'sara@example.com');
    assert.equal(draft?.phone, '501234567');
    assert.equal(draft?.coParentName, '');
  });

  it('vercel headers keep scripts/frames locked and media hosts un-narrowed pending inventory', async () => {
    const { readFileSync } = await import('node:fs');
    const config = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
    const headers = Object.fromEntries(
      config.headers[0].headers.map((h: { key: string; value: string }) => [h.key, h.value]),
    );
    const csp = headers['Content-Security-Policy'];
    assert.match(csp, /script-src 'self'/);
    assert.match(csp, /script-src-elem 'self'/);
    assert.match(csp, /script-src-attr 'none'/);
    assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline|unsafe-eval/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /child-src 'none'/);
    assert.match(csp, /object-src 'none'/);
    // مضيفات صور/وسائط القاعدة والبائعين لسه مش مجرودة: ما نضيّقش قبل الجرد.
    assert.match(csp, /img-src 'self' data: blob: https:/);
    assert.match(csp, /media-src 'self' data: blob: https:/);
    assert.match(headers['Strict-Transport-Security'], /max-age=31536000/);
    assert.match(headers['Permissions-Policy'], /camera=\(\)/);
    assert.match(headers['Permissions-Policy'], /microphone=\(\)/);
    assert.match(headers['Permissions-Policy'], /payment=\(\)/);
    assert.match(headers['Permissions-Policy'], /geolocation=\(self\)/);
    assert.equal(headers['X-Frame-Options'], 'DENY');
    assert.equal(headers['Referrer-Policy'], 'no-referrer');
  });
});

describe('stage8 master cache, child records, import and child-surface text', () => {
  const now = new Date('2026-06-01T00:00:00.000Z');

  it('new secret values/keys are stripped; reward tokens and family account stay', () => {
    const clean = stripSecretsForLocalPersistence({
      a: 'GOCSPX-0123456789abcdefghij',
      b: 'SG.0123456789abcdefghij.0123456789abcdefghij',
      c: '123456789:AA0123456789abcdefghijklmnopqrstu',
      accessTokenValue: 'x', otpCodeValue: 'x',
      'رقم_الحساب_البنكي': 'x', 'الحساب_البنكي': 'x',
      rewardTokens: 50, tokenCount: 3, 'حساب_الأسرة': 'keep', keep: 'ok',
    }) as Record<string, unknown>;
    assert.equal(clean.a, '');
    assert.equal(clean.b, '');
    assert.equal(clean.c, '');
    assert.equal('accessTokenValue' in clean, false);
    assert.equal('otpCodeValue' in clean, false);
    assert.equal('رقم_الحساب_البنكي' in clean, false);
    assert.equal(clean.rewardTokens, 50);
    assert.equal(clean.tokenCount, 3);
    assert.equal(clean['حساب_الأسرة'], 'keep');
  });

  it('child surface text drops contact channels; parent text and plain numbers stay', () => {
    const row = catalogRow({
      audience: 'child',
      title_ar: 'نشاط ممتع اتصل 01001234567',
      body_ar: 'العب ٨ أكواب مية و٣ خطوات في ٢٠٢٤، أو زور evil.example.com أو ابعت sara@example.com',
      tags: ['لعب', 'واتساب ٠١٠٠١٢٣٤٥٦٧'],
    });
    const [child] = filterAndSanitizeDynamicContentRows([row], {
      authenticated: true, now, surface: 'child',
    });
    assert.equal(child.title_ar.includes('01001234567'), false);
    assert.equal(child.body_ar.includes('evil.example.com'), false);
    assert.equal(child.body_ar.includes('sara@example.com'), false);
    assert.match(child.body_ar, /٨ أكواب/);
    assert.match(child.body_ar, /٢٠٢٤/);
    assert.deepEqual(child.tags, ['لعب', 'واتساب']);
    const [parentRow] = filterAndSanitizeDynamicContentRows([row], {
      authenticated: true, now, surface: 'parent',
    });
    assert.match(parentRow.body_ar, /evil\.example\.com/);
    assert.equal(sanitizeDynamicCtaTarget('/%252f%252fevil.example'), null);
    assert.equal(sanitizeDynamicCtaTarget('/store?discount=50%25'), '/store?discount=50%25');
  });

  it('master cache parse caps size, strips secrets and bounds arrays', async () => {
    const {
      MAX_MASTER_CACHE_CHARS, parseMasterCache, sanitizeMasterCacheForPersistence,
    } = await import('./MasterAppController');
    assert.equal(parseMasterCache('x'.repeat(MAX_MASTER_CACHE_CHARS + 1)), null);
    const parsed = parseMasterCache(JSON.stringify({
      batterySummary: { familyId: 1 },
      allStories: [{ id: 's1', childName: 'ليان', access_token: 'x' }],
      sequencedCatalog: [], sequenceCounter: 5,
      pendingOutbox: [{ id: 'o1', type: 'state', payload: { password: 'x', keep: 1 }, createdAt: '2026-01-01' }],
      lastSyncedAt: null,
    }));
    assert.ok(parsed);
    assert.equal(JSON.stringify(parsed).includes('access_token'), false);
    assert.equal(JSON.stringify(parsed).includes('password'), false);
    assert.equal(parsed.allStories[0].childName, 'ليان');
    const persisted = sanitizeMasterCacheForPersistence({
      batterySummary: parsed.batterySummary,
      allStories: [], sequencedCatalog: [], sequenceCounter: 5,
      pendingOutbox: [{ id: 'o2', type: 'state', payload: { note: 'sk_live_0123456789abcdefghij' }, createdAt: '2026-01-01' }],
      lastSyncedAt: null,
    });
    assert.equal(JSON.stringify(persisted).includes('sk_live_'), false);
  });

  it('master story theme/body never persist secret values; normal story stays', async () => {
    const { MasterBackendService } = await import('./MasterAppController');
    const controller = new MasterBackendService();
    const story = await controller.generateBedtimeStoryForChild({
      childId: 91, childName: 'ليان',
      themePrompt: 'sk_live_0123456789abcdefghij',
      storyBodyAr: 'السطر الأول\nالسطر الثاني',
    });
    assert.equal(story.titleAr.includes('sk_live_'), false);
    assert.equal(story.storyBodyAr, 'السطر الأول\nالسطر الثاني');
    const raw = storage.getItem('nekbaar_master_autonomous_cache_v1') ?? '';
    assert.equal(raw.includes('sk_live_'), false);
  });

  it('child record details strip secrets and reject oversized payloads', async () => {
    const { sanitizeChildRecordDetails, MAX_CHILD_RECORD_DETAILS_CHARS } =
      await import('./childLifeRecordService');
    const clean = sanitizeChildRecordDetails({
      allergy: 'فول سوداني', password: 'x', nested: { access_token: 'x', keep: 1 },
      note: '4111 1111 1111 1111',
    }) as Record<string, unknown>;
    assert.equal(clean.allergy, 'فول سوداني');
    assert.equal('password' in clean, false);
    assert.deepEqual(clean.nested, { keep: 1 });
    assert.equal(clean.note, '');
    assert.equal(
      sanitizeChildRecordDetails({ pad: 'x'.repeat(MAX_CHILD_RECORD_DETAILS_CHARS + 1) }),
      null,
    );
  });

  it('imported backup never proves family ownership and oversized files are rejected', async () => {
    const { validateImportedJson, MAX_IMPORTED_FAMILY_JSON_CHARS } =
      await import('../domain/familySpaceCore');
    const result = validateImportedJson(JSON.stringify({
      kids: [], tasks: [],
      verifiedFamilyId: '550e8400-e29b-41d4-a716-446655440000',
      communityState: { password: 'x', keep: 'ok' },
    }));
    assert.equal(result.valid, true);
    assert.equal(result.data?.verifiedFamilyId ?? null, null);
    assert.equal(JSON.stringify(result.data?.communityState ?? {}).includes('password'), false);
    assert.equal(
      validateImportedJson('x'.repeat(MAX_IMPORTED_FAMILY_JSON_CHARS + 1)).valid,
      false,
    );
    const legit = validateImportedJson(JSON.stringify({ kids: [], tasks: [], parentName: 'سارة' }));
    assert.equal(legit.valid, true);
    assert.equal(legit.data?.parentName, 'سارة');
  });
});


describe('stage9 master TTL, generic child errors and realistic limits', () => {
  it('expired master cache drops only the refreshable catalog, never family data', async () => {
    const { MASTER_CACHE_CATALOG_TTL_MS, parseMasterCache, sanitizeMasterCacheForPersistence } =
      await import('./MasterAppController');
    const now = Date.now();
    const base = {
      batterySummary: {
        familyId: 1,
        historySnapshots: Array.from({ length: 20 }, (_, i) => ({
          timestamp: `2026-01-${String(i + 1).padStart(2, '0')}`,
          familyAverageScore: 80, childScores: {},
        })),
      },
      allStories: [{ id: 's1', childName: 'ليان' }],
      sequencedCatalog: [{ id: 1, name: 'منتج' }],
      catalogSource: 'remote',
      sequenceCounter: 7,
      pendingOutbox: [{ id: 'o1', type: 'state', payload: { keep: 1 }, createdAt: '2026-01-01' }],
      lastSyncedAt: null,
    };
    const expired = parseMasterCache(JSON.stringify({
      ...base, savedAt: new Date(now - MASTER_CACHE_CATALOG_TTL_MS - 1000).toISOString(),
    }), now);
    assert.ok(expired);
    assert.deepEqual(expired.sequencedCatalog, []);
    assert.equal(expired.catalogSource, 'demo');
    assert.equal(expired.allStories[0].childName, 'ليان');
    assert.equal(expired.pendingOutbox.length, 1);
    assert.equal(expired.sequenceCounter, 7);
    assert.equal(expired.batterySummary.historySnapshots.length, 12);
    const fresh = parseMasterCache(JSON.stringify({
      ...base, savedAt: new Date(now - 1000).toISOString(),
    }), now);
    assert.equal(fresh?.sequencedCatalog.length, 1);
    // كاش قديم بلا savedAt: عمر مجهول فلا فقد، والختم يبدأ من أول كتابة.
    assert.equal(parseMasterCache(JSON.stringify(base), now)?.sequencedCatalog.length, 1);
    const stamped = sanitizeMasterCacheForPersistence(
      base as never, new Date('2026-06-01T00:00:00.000Z')
    );
    assert.equal(stamped.savedAt, '2026-06-01T00:00:00.000Z');
  });

  it('child record services never surface raw database errors', async () => {
    const userId = '550e8400-e29b-41d4-a716-446655440001';
    const familyId = '550e8400-e29b-41d4-a716-446655440002';
    const childId = '550e8400-e29b-41d4-a716-446655440003';
    const raw = 'relation "child_life_records" violates row-level security policy raw-detail';
    const builder = (result: unknown) => {
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'order', 'limit', 'in', 'gte', 'lt', 'insert', 'update', 'delete']) {
        q[m] = () => q;
      }
      q.maybeSingle = async () => result;
      q.single = async () => result;
      q.then = (resolve: (v: unknown) => void) => resolve(result);
      return q;
    };
    const client = {
      auth: {
        getSession: async () => ({
          data: { session: { access_token: 'jwt_valid_token', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: userId, email: 'a@example.com', email_confirmed_at: '2026-01-01' } } },
          error: null,
        }),
      },
      from: (table: string) => {
        if (table === 'users') {
          return builder({ data: [{ id: userId, auth_user_id: userId, family_id: familyId }], error: null });
        }
        if (table === 'children') return builder({ data: { id: childId }, error: null });
        return builder({ data: null, error: { message: raw } });
      },
    } as never;
    const { fetchChildLifeRecords } = await import('./childLifeRecordService');
    const listed = await fetchChildLifeRecords(childId, client);
    assert.equal(listed.error, 'Unable to load child history.');
    assert.equal(JSON.stringify(listed).includes('raw-detail'), false);
    const { fetchDailyChildLifeRecords } = await import('./supabaseService');
    const daily = await fetchDailyChildLifeRecords([childId], new Date(), client);
    assert.equal(daily.error, 'Unable to load today’s child records.');
    assert.equal(JSON.stringify(daily).includes('raw-detail'), false);
  });

  it('oversized family state never overwrites the last readable copy', () => {
    const good = normalizeAppData({ ...DEFAULT_SEED, parentName: 'سارة' });
    assert.equal(saveFamilySpaceState(good), true);
    const before = storage.getItem(STORAGE_KEY);
    const huge = {
      ...good,
      communityState: { pad: 'x'.repeat(MAX_PERSISTED_FAMILY_STATE_CHARS + 1) },
    };
    assert.equal(saveFamilySpaceState(huge as never), false);
    assert.equal(storage.getItem(STORAGE_KEY), before);
    assert.equal(loadPersistedFamilyState().parentName, 'سارة');
  });

  it('normalize bounds children/tasks, child photo and invitation emergency perms', () => {
    const kids = Array.from({ length: 30 }, (_, i) => ({
      id: i + 1, name: `طفل ${i + 1}`, gender: 'boy', birth: '2022-01-01',
      photoDataUrl: i === 0
        ? 'data:image/png;base64,iVBORw0KGgo='
        : 'https://tracker.example/pixel.png',
    }));
    const state = normalizeAppData({
      kids,
      tasks: Array.from({ length: 1005 }, (_, i) => ({ id: i + 1, name: `مهمة ${i + 1}` })),
      disputeFreezeActive: true,
      invitations: [{
        id: 1, recipientName: 'جدة', assignedKidIds: [1],
        permissions: { health: true, privatePhotos: true, emergencyAccess: true, growth: 'true' },
      }],
    });
    assert.equal(state.kids.length, 24);
    assert.equal(state.kids[0].photoDataUrl, 'data:image/png;base64,iVBORw0KGgo=');
    assert.equal(state.kids[1].photoDataUrl, undefined);
    assert.equal(state.tasks.length, 1000);
    const perms = state.invitations[0].permissions;
    // الأصلي يتحفظ وقت التجميد، والفعلي مقنّع لحد فك التجميد.
    assert.equal(perms.health, true);
    assert.equal(perms.privatePhotos, true);
    assert.equal(getEffectivePermissions(perms, state.disputeFreezeActive).health, false);
    assert.equal(getEffectivePermissions(perms, state.disputeFreezeActive).privatePhotos, false);
    assert.equal(perms.emergencyAccess, true);
    assert.equal(perms.growth, false);
  });

  it('freeze at load/import preserves stored health/photo perms, effective stays masked', () => {
    const frozen = normalizeAppData({
      disputeFreezeActive: true,
      kids: [{ id: 1, name: 'طفل', gender: 'boy', birth: '2022-01-01' }],
      family: [
        {
          id: 1, name: 'جدة', role: 'الجدة', assignedKidIds: [1],
          permissions: { health: true, privatePhotos: true, emergencyAccess: true },
        },
        {
          id: 2, name: 'خالة', role: 'الخالة', assignedKidIds: [1],
          permissions: { health: 'true', privatePhotos: 1 },
        },
      ],
      invitations: [{
        id: 1, recipientName: 'جدة', assignedKidIds: [1],
        permissions: { health: true, privatePhotos: false, emergencyAccess: true },
      }],
    });
    assert.equal(frozen.disputeFreezeActive, true);
    // الحفظ من App (القيم الأصلية) ما يضيعش في مرور التطبيع.
    assert.equal(frozen.family[0].permissions.health, true);
    assert.equal(frozen.family[0].permissions.privatePhotos, true);
    assert.equal(frozen.invitations[0].permissions.health, true);
    assert.equal(frozen.invitations[0].permissions.privatePhotos, false);
    // نص/رقم ما يمنحش، والتجميد نفسه ما بيخلقش منح جديد.
    assert.equal(frozen.family[1].permissions.health, false);
    assert.equal(frozen.family[1].permissions.privatePhotos, false);
    // الفعلي وقت التجميد مقفول، والطوارئ الصريحة تفضل.
    for (const perms of [frozen.family[0].permissions, frozen.invitations[0].permissions]) {
      const effective = getEffectivePermissions(perms, frozen.disputeFreezeActive);
      assert.equal(effective.health, false);
      assert.equal(effective.privatePhotos, false);
      assert.equal(effective.emergencyAccess, true);
    }
    // دورة حفظ/تحميل محلية والتجميد شغال: الأصلي يرجع زي ما هو.
    assert.equal(saveFamilySpaceState(frozen), true);
    const reloaded = loadPersistedFamilyState();
    assert.equal(reloaded.disputeFreezeActive, true);
    assert.equal(reloaded.family[0].permissions.health, true);
    assert.equal(reloaded.family[0].permissions.privatePhotos, true);
    assert.equal(reloaded.invitations[0].permissions.health, true);
    // فك التجميد يرجّع الفعلي للأصلي من غير إعادة منح.
    const unfrozen = normalizeAppData({ ...reloaded, disputeFreezeActive: false });
    const effective = getEffectivePermissions(
      unfrozen.family[0].permissions,
      unfrozen.disputeFreezeActive,
    );
    assert.equal(effective.health, true);
    assert.equal(effective.privatePhotos, true);
  });
});

describe('stage10 session races, raw errors, import and child age bounds', () => {
  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const familyId = '550e8400-e29b-41d4-a716-446655440002';
  const profileId = '550e8400-e29b-41d4-a716-446655440004';
  const raw = 'relation "users" violates row-level security policy raw-detail';

  function sessionClient(onUsersQuery?: (fire: (uid: string | null) => void) => void) {
    let listener: ((event: string, session: unknown) => void) | null = null;
    const fire = (uid: string | null) =>
      listener?.(uid ? 'SIGNED_IN' : 'SIGNED_OUT', uid ? { user: { id: uid } } : null);
    return {
      auth: {
        getSession: async () => ({
          data: { session: { access_token: 'jwt_valid_token', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: userId, email: 'a@example.com', email_confirmed_at: '2026-01-01' } } },
          error: null,
        }),
        onAuthStateChange: (cb: typeof listener) => {
          listener = cb;
          return { data: { subscription: { unsubscribe() {} } } };
        },
      },
      from: () => {
        const q: Record<string, unknown> = {};
        q.select = () => q;
        q.eq = () => q;
        q.limit = () => q;
        q.then = (resolve: (v: unknown) => void) => {
          onUsersQuery?.(fire);
          resolve({
            data: [{ id: profileId, auth_user_id: userId, family_id: familyId, role: 'mother' }],
            error: null,
          });
        };
        return q;
      },
    } as never;
  }

  it('session switch during membership lookup never returns the old verified family', async () => {
    const { resolveVerifiedFamilyContext } = await import('./supabaseService');
    const switched = await resolveVerifiedFamilyContext(
      sessionClient((fire) => fire('550e8400-e29b-41d4-a716-446655440099')),
    );
    assert.equal(switched.authenticated, false);
    assert.equal(switched.verifiedFamilyId, null);
    const signedOut = await resolveVerifiedFamilyContext(
      sessionClient((fire) => fire(null)),
    );
    assert.equal(signedOut.authenticated, false);
    assert.equal(signedOut.verifiedFamilyId, null);
    // تجديد توكن لنفس الحساب ما يبطلش التحقق.
    const sameUser = await resolveVerifiedFamilyContext(
      sessionClient((fire) => fire(userId)),
    );
    assert.equal(sameUser.authenticated, true);
    assert.equal(sameUser.verifiedFamilyId, familyId);
  });

  it('service errors are generic; invitation codes survive without raw detail', async () => {
    const svc = await import('./supabaseService');
    const failing = {
      auth: {
        signOut: async () => ({ error: { message: raw } }),
        resend: async () => ({ error: { message: raw } }),
        signInWithOAuth: async () => ({
          data: { url: 'http://evil.example/phish' }, error: null,
        }),
      },
      rpc: async () => ({ data: null, error: { message: `INVITATION_EXPIRED ${raw}` } }),
      from: () => {
        const q: Record<string, unknown> = {};
        q.select = () => q; q.eq = () => q; q.limit = () => q;
        q.then = (resolve: (v: unknown) => void) => resolve({ data: null, error: { message: raw } });
        return q;
      },
    } as never;
    const users = await svc.fetchUsersFromSupabase(familyId, failing, {
      authenticated: true, userId, email: null, emailVerified: true,
      phoneVerified: false, verifiedFamilyId: familyId, error: null,
    });
    assert.equal(JSON.stringify(users).includes('raw-detail'), false);
    assert.ok(users.error);
    const out = await svc.signOutFromSupabase(failing);
    assert.equal(out.signedOut, false);
    assert.equal(JSON.stringify(out).includes('raw-detail'), false);
    const resent = await svc.resendAccountVerificationOtpInSupabase(
      { email: 'a@example.com' }, failing,
    );
    assert.equal(JSON.stringify(resent).includes('raw-detail'), false);
    const invite = await svc.acceptFamilyInvitation(
      `NKB-${'A'.repeat(48)}`, failing,
    );
    assert.match(invite.error ?? '', /INVITATION_EXPIRED/);
    assert.equal(JSON.stringify(invite).includes('raw-detail'), false);
    const oauth = await svc.signInWithOAuthProviderInSupabase('google', failing);
    assert.equal(oauth.initiated, false);
    assert.equal(oauth.redirectUrl, null);
  });

  it('master work finishing after sign-out reset does not resurrect the cache', async () => {
    const { MasterBackendService } = await import('./MasterAppController');
    const controller = new MasterBackendService();
    let release: (value: string) => void = () => {};
    const pending = controller.executeWithExponentialBackoff(
      () => new Promise<string>((resolve) => { release = resolve; }),
      'fallback',
      1,
    );
    controller.resetSessionState();
    release('old-family-result');
    const result = await pending;
    assert.equal(result.value, 'fallback');
    assert.equal(result.synced, false);
    assert.equal(storage.getItem('nekbaar_master_autonomous_cache_v1'), null);
    assert.deepEqual(controller.getSnapshot().allStories, []);
  });

  it('import strips secret values/arabic keys and never proves verification', async () => {
    const { validateImportedJson } = await import('../domain/familySpaceCore');
    const result = validateImportedJson(JSON.stringify({
      kids: [], tasks: [], parentName: 'سارة',
      communityState: {
        note: 'sk_live_0123456789abcdefghij', keep: 'ok',
        'كلمة_السر': 'x', auth: { user: 'x' },
      },
      parentAccounts: {
        mother: { fullName: 'سارة', phoneVerified: true, emailVerified: true },
        father: { fullName: 'كريم', phoneVerified: true, emailVerified: true },
      },
    }));
    assert.equal(result.valid, true);
    const serialized = JSON.stringify(result.data?.communityState ?? {});
    assert.equal(serialized.includes('sk_live_'), false);
    assert.equal(serialized.includes('كلمة_السر'), false);
    assert.equal(serialized.includes('"auth"'), false);
    assert.match(serialized, /ok/);
    assert.equal(result.data?.parentAccounts.mother.phoneVerified, false);
    assert.equal(result.data?.parentAccounts.mother.emailVerified, false);
    assert.equal(result.data?.parentAccounts.father.phoneVerified, false);
    assert.equal(result.data?.parentName, 'سارة');
  });

  it('child surface drops content starting after age 8 and fractional ages', () => {
    const now = new Date('2026-06-01T00:00:00.000Z');
    const rows = [
      catalogRow({ content_key: 'ok-96', audience: 'child', age_min_months: 96 }),
      catalogRow({ content_key: 'too-old', audience: 'child', age_min_months: 97 }),
      catalogRow({ content_key: 'fractional', audience: 'child', age_min_months: 12.5 }),
    ];
    const child = filterAndSanitizeDynamicContentRows(rows, {
      authenticated: true, now, surface: 'child',
    }).map((row) => row.content_key);
    assert.deepEqual(child, ['ok-96']);
    const parent = filterAndSanitizeDynamicContentRows(rows, {
      authenticated: true, now, surface: 'parent',
    }).map((row) => row.content_key);
    assert.deepEqual(parent, ['ok-96', 'too-old']);
  });

  it('hydration shared payload still passes normalize bounds', async () => {
    const { fetchFamilySpaceFromSupabase } = await import('./supabaseService');
    const builder = (table: string) => {
      const eqCols: string[] = [];
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.eq = (col: string) => { eqCols.push(col); return q; };
      q.limit = () => q;
      q.maybeSingle = async () => table === 'family_shared_state'
        ? {
            data: {
              payload: {
                kids: [{
                  id: 7, name: 'ط'.repeat(200), gender: 'girl', birth: '2022-01-01',
                  photoDataUrl: 'https://tracker.example/pixel.png',
                }],
              },
              version: 1,
            },
            error: null,
          }
        : { data: null, error: null };
      q.then = (resolve: (v: unknown) => void) => {
        if (table === 'users' && eqCols.includes('auth_user_id')) {
          resolve({
            data: [{ id: profileId, auth_user_id: userId, family_id: familyId, role: 'mother' }],
            error: null,
          });
        } else if (table === 'families') {
          resolve({ data: [{ id: familyId, family_name: 'أسرة', country: 'EG', city: 'القاهرة', currency: 'EGP' }], error: null });
        } else {
          resolve({ data: [], error: null });
        }
      };
      return q;
    };
    const client = {
      auth: {
        getSession: async () => ({
          data: { session: { access_token: 'jwt_valid_token', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: userId, email: 'a@example.com', email_confirmed_at: '2026-01-01' } } },
          error: null,
        }),
      },
      from: builder,
    } as never;
    const result = await fetchFamilySpaceFromSupabase(createEmptyFamilySpaceState(), client);
    assert.equal(result.nextState.kids.length, 1);
    assert.equal(result.nextState.kids[0].name.length, 80);
    assert.equal(result.nextState.kids[0].photoDataUrl, undefined);
    assert.equal(result.nextState.verifiedFamilyId, familyId);
  });

  it('returned child records are allowlisted and secret-stripped', async () => {
    const childId = '550e8400-e29b-41d4-a716-446655440003';
    const builder = (result: unknown) => {
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'order', 'limit', 'in', 'gte', 'lt']) q[m] = () => q;
      q.then = (resolve: (v: unknown) => void) => resolve(result);
      return q;
    };
    const client = {
      auth: {
        getSession: async () => ({
          data: { session: { access_token: 'jwt_valid_token', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: userId, email: 'a@example.com', email_confirmed_at: '2026-01-01' } } },
          error: null,
        }),
      },
      from: (table: string) => table === 'users'
        ? builder({ data: [{ id: profileId, auth_user_id: userId, family_id: familyId }], error: null })
        : builder({
            data: [{
              id: '550e8400-e29b-41d4-a716-446655440005',
              family_id: familyId,
              child_id: childId, record_type: 'daily_note',
              title: 'يوم حلو\u202e', notes: 'لعب ورسم',
              occurred_at: '2026-06-01T10:00:00.000Z',
              details: { mood: 'happy', password: 'x', note: 'sk_live_0123456789abcdefghij' },
              internal_notes: 'do-not-ship',
            }],
            error: null,
          }),
    } as never;
    const { fetchDailyChildLifeRecords } = await import('./supabaseService');
    const result = await fetchDailyChildLifeRecords([childId], new Date(), client);
    assert.equal(result.records.length, 1);
    assert.equal(result.records[0].title.includes('\u202e'), false);
    assert.equal(result.records[0].details.mood, 'happy');
    assert.equal(JSON.stringify(result).includes('password'), false);
    assert.equal(JSON.stringify(result).includes('sk_live_'), false);
    assert.equal(JSON.stringify(result).includes('do-not-ship'), false);
  });

  it('index.html revalidates while hashed assets stay immutable', async () => {
    const { readFileSync } = await import('node:fs');
    const config = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
    const bySource = Object.fromEntries(
      config.headers.map((entry: { source: string; headers: Array<{ key: string; value: string }> }) => [
        entry.source,
        Object.fromEntries(entry.headers.map((h) => [h.key, h.value])),
      ]),
    );
    assert.match(bySource['/index.html']['Cache-Control'], /must-revalidate/);
    assert.match(bySource['/assets/(.*)']['Cache-Control'], /immutable/);
    assert.match(bySource['/(.*)']['Content-Security-Policy'], /img-src 'self' data: blob: https:/);
  });
});

describe('stage11 session, realistic limits, links and child boundaries', () => {
  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const familyId = '550e8400-e29b-41d4-a716-446655440002';
  const otherFamilyId = '550e8400-e29b-41d4-a716-446655440099';
  const profileId = '550e8400-e29b-41d4-a716-446655440004';

  const builder = (result: unknown) => {
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'order', 'limit', 'in', 'gte', 'lt']) q[m] = () => q;
    q.maybeSingle = async () => result;
    q.then = (resolve: (v: unknown) => void) => resolve(result);
    return q;
  };
  const sessionClient = (user: Record<string, unknown>, tables: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
    auth: {
      getSession: async () => ({
        data: { session: { access_token: 'jwt_valid_token', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: userId, email: 'a@example.com', ...user } } },
        error: null,
      }),
    },
    from: (table: string) => builder(tables[table] ?? { data: [], error: null }),
    ...extra,
  }) as never;
  const userRow = {
    id: profileId, auth_user_id: userId, family_id: familyId,
    full_name: 'سارة', role: 'mother', internal_notes: 'do-not-ship',
  };

  it('expired session and bogus confirmation timestamps never verify', async () => {
    const { resolveVerifiedFamilyContext } = await import('./supabaseService');
    const expired = {
      auth: {
        getSession: async () => ({
          data: { session: { access_token: 'jwt_valid_token', expires_at: Math.floor(Date.now() / 1000) - 60, user: { id: userId, email_confirmed_at: '2026-01-01' } } },
          error: null,
        }),
      },
      from: () => builder({ data: [userRow], error: null }),
    } as never;
    assert.equal((await resolveVerifiedFamilyContext(expired)).authenticated, false);

    const bogus = sessionClient(
      { email_confirmed_at: 'not-a-date', confirmed_at: '2026-01-01', phone_confirmed_at: '2999-01-01' },
      { users: { data: [userRow], error: null } },
    );
    const ctx = await resolveVerifiedFamilyContext(bogus);
    assert.equal(ctx.authenticated, true);
    assert.equal(ctx.emailVerified, false);
    assert.equal(ctx.phoneVerified, false);
    assert.equal(JSON.stringify(ctx.userRow).includes('do-not-ship'), false);
  });

  it('children/users returned are family-scoped, capped and realistic', async () => {
    const svc = await import('./supabaseService');
    const ctx = {
      authenticated: true, userId, email: null, emailVerified: true,
      phoneVerified: false, verifiedFamilyId: familyId, error: null,
    };
    const client = sessionClient({ email_confirmed_at: '2026-01-01' }, {
      users: { data: [
        { id: profileId, family_id: familyId, full_name: 'مريم', role: 'father' },
        { id: profileId, family_id: otherFamilyId, full_name: 'غريب', role: 'mother', verified: true },
      ], error: null },
      children: { data: [
        {
          id: '550e8400-e29b-41d4-a716-446655440003', family_id: familyId,
          name: 'س'.repeat(200), gender: 'girl', birth: '2999-01-01',
          growth_height_cm: 9999, growth_weight_kg: -5,
          profile_details: { note: 'ok', password: 'x' },
        },
        {
          id: '550e8400-e29b-41d4-a716-446655440005', family_id: otherFamilyId,
          name: 'طفل أسرة تانية', gender: 'boy', birth: '2022-01-01',
        },
      ], error: null },
    });
    const users = await svc.fetchUsersFromSupabase(familyId, client, ctx);
    assert.equal(users.data.length, 1);
    assert.equal(users.data[0].role, 'father');
    assert.equal(users.data[0].verified, false);
    const children = await svc.fetchChildrenFromSupabase(familyId, client, ctx);
    assert.equal(children.data.length, 1);
    assert.equal(children.data[0].name.length, 80);
    assert.equal(children.data[0].birth, '');
    assert.equal(children.data[0].growth_height_cm, null);
    assert.equal(children.data[0].growth_weight_kg, null);
    assert.equal(JSON.stringify(children).includes('password'), false);
  });

  it('oauth redirect must be this project authorize endpoint', async () => {
    const svc = await import('./supabaseService');
    const mk = (url: string) => ({
      auth: { signInWithOAuth: async () => ({ data: { url }, error: null }) },
    }) as never;
    assert.equal((await svc.signInWithOAuthProviderInSupabase('google', mk('https://evil.example/auth/v1/authorize'))).initiated, false);
    const good = await svc.signInWithOAuthProviderInSupabase(
      'google',
      mk(`${svc.SUPABASE_PROJECT_URL}/auth/v1/authorize?provider=google`),
    );
    assert.equal(good.initiated, true);
  });

  it('storage path rejects encoded/space tricks and upload size cannot be understated', async () => {
    const svc = await import('./supabaseService');
    assert.equal(svc.validateFamilyStorageObjectPath(`${familyId}/a%2fb.png`, familyId).valid, false);
    assert.equal(svc.validateFamilyStorageObjectPath(`${familyId}/a b.png`, familyId).valid, false);
    assert.equal(svc.validateFamilyStorageObjectPath(`${familyId}/memories/a.png`, familyId).valid, true);
    let uploadCalled = false;
    const client = sessionClient({ email_confirmed_at: '2026-01-01' },
      { users: { data: [userRow], error: null } },
      { storage: { from: () => ({ upload: async () => { uploadCalled = true; return { data: { path: 'x' }, error: null }; } }) } });
    const res = await svc.uploadFamilyPrivateMediaToStorage(
      { objectPath: `${familyId}/memories/a.png`, fileBody: new Uint8Array(11 * 1024 * 1024), contentType: 'image/png', byteLength: 10 },
      client,
    );
    assert.equal(res.uploaded, false);
    assert.equal(uploadCalled, false);
  });

  it('pending invitations drop expired/duplicates and cap text', async () => {
    const svc = await import('./supabaseService');
    const invitationId = '550e8400-e29b-41d4-a716-446655440010';
    const client = sessionClient({ email_confirmed_at: '2026-01-01' },
      { users: { data: [userRow], error: null } },
      { rpc: async () => ({ data: [
        { invitation_id: invitationId, inviter_name: 'أ'.repeat(300), family_name: 'أسرة', partner_role: 'father', expires_at: new Date(Date.now() + 86400000).toISOString(), invited_at: new Date().toISOString() },
        { invitation_id: invitationId, inviter_name: 'مكرر', expires_at: new Date(Date.now() + 86400000).toISOString() },
        { invitation_id: '550e8400-e29b-41d4-a716-446655440011', inviter_name: 'منتهي', expires_at: new Date(Date.now() - 1000).toISOString() },
      ], error: null }) });
    const res = await svc.fetchPendingCoParentInvitations(client);
    assert.equal(res.invitations.length, 1);
    assert.equal(res.invitations[0].inviterName.length, 120);
  });

  it('master reset leaves no demo diagnostics and no window handle', async () => {
    const { MasterBackendService } = await import('./MasterAppController');
    const controller = new MasterBackendService();
    controller.resetSessionState();
    assert.deepEqual(controller.getSnapshot().batterySummary.childrenDiagnostics, {});
    assert.equal(controller.getSnapshot().batterySummary.familyAverageScore, 0);
    assert.equal((globalThis as Record<string, unknown>).window &&
      ((globalThis as unknown as { window: Record<string, unknown> }).window.nekbaarMaster), undefined);
  });

  it('normalize/import bound parent accounts, child birth/growth and pin keys', async () => {
    const state = normalizeAppData({
      kids: [{ id: 1, name: 'ليان', gender: 'girl', birth: '2022-02-31', growthHeightCm: 9999, growthWeightKg: 0 }],
      parentAccounts: {
        mother: { fullName: 'س'.repeat(300), email: 'a@example.com', extraSecretField: 'x', notificationPrefs: { morningTime: '99:99' } },
        father: {},
      },
    } as never);
    assert.equal(state.kids[0].birth, '');
    assert.equal(state.kids[0].growthHeightCm, undefined);
    assert.equal(state.parentAccounts.mother.fullName.length, 120);
    assert.equal('extraSecretField' in state.parentAccounts.mother, false);
    assert.notEqual(state.parentAccounts.mother.notificationPrefs.morningTime, '99:99');
    const { validateImportedJson } = await import('../domain/familySpaceCore');
    const imported = validateImportedJson(JSON.stringify({
      kids: [], communityState: { pin: '1234', keep: 'ok' },
    }));
    assert.equal(JSON.stringify(imported.data?.communityState ?? {}).includes('1234'), false);
  });

  it('child content text drops handles and regional domains; root revalidates', async () => {
    const [row] = filterAndSanitizeDynamicContentRows([
      catalogRow({
        audience: 'child',
        title_ar: 'نشاط @nekbaar.kids على example.eg و wa.me/123',
        body_ar: 'لعب ورسم',
      }),
    ], { authenticated: true, now: new Date('2026-06-01T00:00:00.000Z'), surface: 'child' });
    assert.equal(row.title_ar.includes('@nekbaar'), false);
    assert.equal(row.title_ar.includes('example.eg'), false);
    assert.equal(row.title_ar.includes('wa.me'), false);
    const { readFileSync } = await import('node:fs');
    const config = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
    const root = config.headers.find((entry: { source: string }) => entry.source === '/');
    assert.match(root.headers[0].value, /must-revalidate/);
    const csp = config.headers[0].headers.find((h: { key: string }) => h.key === 'Content-Security-Policy').value;
    assert.match(csp, /media-src 'self' data: blob: https:/);
  });
});

describe('stage12 session, import, content channels, scope and cache', () => {
  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const familyId = '550e8400-e29b-41d4-a716-446655440002';
  const otherFamilyId = '550e8400-e29b-41d4-a716-446655440099';
  const childId = '550e8400-e29b-41d4-a716-446655440003';
  const otherChildId = '550e8400-e29b-41d4-a716-446655440006';

  it('confirmation timestamps must be real ISO and live session needs expiry', async () => {
    const svc = await import('./supabaseService');
    assert.equal(svc.isValidPastTimestamp('2026-01-01T10:00:00.000Z'), true);
    assert.equal(svc.isValidPastTimestamp('2026-01-01'), true);
    for (const bogus of ['123', 'Jan 1 2026', '2026/01/01', '2026-02-31', '1999-01-01', '2026-01-01T99:00:00Z']) {
      assert.equal(svc.isValidPastTimestamp(bogus), false, bogus);
    }
    const live = { access_token: 'jwt_valid_token', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: userId } };
    assert.equal(svc.isLiveAuthSession(live, 'SIGNED_IN'), true);
    assert.equal(svc.isLiveAuthSession(live, 'SIGNED_OUT'), false);
    assert.equal(svc.isLiveAuthSession({ access_token: 'jwt_valid_token', user: { id: userId } }), false);
    assert.equal(svc.isLiveAuthSession({ ...live, expires_at: 1 }), false);
    const first = svc.generateFamilyPairingToken(familyId, '501234567');
    const second = svc.generateFamilyPairingToken(familyId, '501234567');
    assert.notEqual(first, second);
    assert.equal(first.includes('4567'), false);
    assert.match(first, /^NKB-[0-9A-F]{48}$/);
  });

  it('import strips the same secret values as local persistence', async () => {
    const { validateImportedJson } = await import('../domain/familySpaceCore');
    const result = validateImportedJson(JSON.stringify({
      kids: [], parentName: 'سارة',
      communityState: {
        card: '4111 1111 1111 1111',
        gitlab: 'glpat-0123456789abcdefghij',
        npm: 'npm_0123456789abcdefghij0123456789abcd',
        telegram: '123456789:AA0123456789abcdefghijklmnopqrstu',
        'توكن_الوصول': 'x',
        keep: 'قصة قبل النوم',
        barcode: '6291041500213',
      },
    }));
    assert.equal(result.valid, true);
    const serialized = JSON.stringify(result.data?.communityState ?? {});
    for (const secret of ['4111', 'glpat-', 'npm_', 'AA0123', 'توكن_الوصول']) {
      assert.equal(serialized.includes(secret), false, secret);
    }
    assert.match(serialized, /قصة قبل النوم/);
    assert.match(serialized, /6291041500213/);
    assert.equal(result.data?.parentName, 'سارة');
  });

  it('child content drops disguised contact channels; legit text stays', () => {
    const now = new Date('2026-06-01T00:00:00.000Z');
    const [row] = filterAndSanitizeDynamicContentRows([
      catalogRow({
        audience: 'child',
        source_name: 'example.tech',
        title_ar: 'نشاط example.tech و example dot com و name[at]example.com',
        body_ar: 'كلمنا (0100) 123-4567 أو example[.]com، وبعدين ٨ أكواب و٣ خطوات وملف story.pdf',
        body_en: 'Welcome home. Kids play and read song.mp3 together',
      }),
    ], { authenticated: true, now, surface: 'child' });
    assert.equal(row.source_name, null);
    for (const channel of ['example.tech', 'example dot com', 'name[at]', '(0100)', 'example[.]com']) {
      assert.equal(`${row.title_ar} ${row.body_ar}`.includes(channel), false, channel);
    }
    assert.match(row.body_ar, /٨ أكواب/);
    assert.match(row.body_ar, /story\.pdf/);
    assert.match(row.body_en, /Welcome home\. Kids play/);
    assert.match(row.body_en, /song\.mp3/);
    const many = Array.from({ length: 260 }, (_, i) =>
      catalogRow({ content_key: `k-${i}`, audience: 'child', title_ar: `نشاط ${i}` }));
    assert.equal(
      filterAndSanitizeDynamicContentRows(many, { authenticated: false, now, surface: 'child' }).length,
      200,
    );
  });

  it('internal CTA rejects encoded redirect destinations', () => {
    for (const target of [
      '/store?next=https%3A%2F%2Fevil.example',
      '/store?returnUrl=javascript%3Aalert(1)',
      '/store?redirect=%252F%252Fevil.example',
      '/store#next=https%3A%2F%2Fevil.example',
    ]) {
      assert.equal(sanitizeDynamicCtaTarget(target), null, target);
    }
    assert.equal(sanitizeDynamicCtaTarget('/store?cat=toys'), '/store?cat=toys');
    assert.equal(sanitizeDynamicCtaTarget('/store?search=50%25'), '/store?search=50%25');
  });

  it('child records returned must match the verified family and child', async () => {
    const builder = (result: unknown) => {
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'order', 'limit', 'in', 'gte', 'lt']) q[m] = () => q;
      q.maybeSingle = async () => result;
      q.then = (resolve: (v: unknown) => void) => resolve(result);
      return q;
    };
    const record = (id: string, fam: string, child: string) => ({
      id, family_id: fam, child_id: child, record_type: 'daily_note',
      title: 'يوم حلو', notes: 'لعب', occurred_at: '2026-06-01T10:00:00.000Z',
      details: {}, created_by: userId,
      created_at: '2026-06-01T10:00:00.000Z', updated_at: '2026-06-01T10:00:00.000Z',
    });
    const rows = [
      record('550e8400-e29b-41d4-a716-446655440010', familyId, childId),
      record('550e8400-e29b-41d4-a716-446655440011', otherFamilyId, childId),
      record('550e8400-e29b-41d4-a716-446655440012', familyId, otherChildId),
    ];
    const client = {
      auth: {
        getSession: async () => ({
          data: { session: { access_token: 'jwt_valid_token', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: userId, email_confirmed_at: '2026-01-01' } } },
          error: null,
        }),
      },
      from: (table: string) => {
        if (table === 'users') return builder({ data: [{ id: userId, auth_user_id: userId, family_id: familyId }], error: null });
        if (table === 'children') return builder({ data: { id: childId }, error: null });
        return builder({ data: rows, error: null });
      },
    } as never;
    const { fetchChildLifeRecords } = await import('./childLifeRecordService');
    const listed = await fetchChildLifeRecords(childId, client);
    assert.equal(listed.data.length, 1);
    assert.equal(listed.data[0].family_id, familyId);
    const { fetchDailyChildLifeRecords } = await import('./supabaseService');
    const daily = await fetchDailyChildLifeRecords([childId], new Date(), client);
    assert.equal(daily.records.length, 1);
  });

  it('master cache bounds scores, stories and outbox to realistic limits', async () => {
    const { parseMasterCache } = await import('./MasterAppController');
    const parsed = parseMasterCache(JSON.stringify({
      batterySummary: {
        familyId: 1, familyAverageScore: 9999, parentAhmadBattery: -5,
        childrenDiagnostics: Object.fromEntries(
          Array.from({ length: 40 }, (_, i) => [i + 1, {
            childName: 'ليان', overallScore: 500, sleepScore: Number.NaN,
            statusLevel: 'super', recommendationAr: 'نوم بدري',
          }]),
        ),
        historySnapshots: [{ timestamp: '2026-06-01', familyAverageScore: 250, childScores: { 1: 300 } }],
      },
      allStories: [{
        id: 's1', childName: 'ليان', titleAr: 'قصة', storyBodyAr: 'ح'.repeat(9000),
        calmingTempoBpm: 9999, durationMinutes: 9999, tags: Array.from({ length: 30 }, () => 'لعب'),
      }],
      sequencedCatalog: [], catalogSource: 'remote', sequenceCounter: 999999999,
      pendingOutbox: [
        { id: 'o1', type: 'state', payload: { keep: 1 }, createdAt: '2026-06-01' },
        { id: 'o2', type: 'evil', payload: {}, createdAt: '2026-06-01' },
      ],
      lastSyncedAt: null, savedAt: new Date().toISOString(),
    }));
    assert.ok(parsed);
    assert.equal(parsed.batterySummary.familyAverageScore, 100);
    assert.equal(parsed.batterySummary.parentAhmadBattery, 0);
    assert.equal(Object.keys(parsed.batterySummary.childrenDiagnostics).length, 24);
    assert.equal(Object.values(parsed.batterySummary.childrenDiagnostics)[0].overallScore, 100);
    assert.equal(parsed.batterySummary.historySnapshots[0].familyAverageScore, 100);
    assert.equal(parsed.allStories[0].storyBodyAr.length, 5000);
    assert.equal(parsed.allStories[0].calmingTempoBpm, 60);
    assert.equal(parsed.allStories[0].durationMinutes, 5);
    assert.equal(parsed.allStories[0].tags.length, 12);
    assert.equal(parsed.sequenceCounter, 1050);
    assert.equal(parsed.pendingOutbox.length, 1);
  });

  it('SPA routes and unhashed images revalidate; CSP hosts un-narrowed', async () => {
    const { readFileSync } = await import('node:fs');
    const config = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
    const bySource = Object.fromEntries(
      config.headers.map((entry: { source: string; headers: Array<{ key: string; value: string }> }) => [
        entry.source,
        Object.fromEntries(entry.headers.map((h) => [h.key, h.value])),
      ]),
    );
    assert.match(bySource['/((?!assets/|images/).*)']['Cache-Control'], /must-revalidate/);
    assert.match(bySource['/images/(.*)']['Cache-Control'], /must-revalidate/);
    assert.match(bySource['/assets/(.*)']['Cache-Control'], /immutable/);
    const csp = bySource['/(.*)']['Content-Security-Policy'];
    assert.match(csp, /script-src 'self';/);
    assert.match(csp, /img-src 'self' data: blob: https:/);
    assert.match(csp, /media-src 'self' data: blob: https:/);
    assert.match(csp, /frame-ancestors 'none'/);
  });
});

describe('stage13 session, cache, import, links and child channels', () => {
  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const familyId = '550e8400-e29b-41d4-a716-446655440002';

  it('verified-family resolution requires a live session expiry, not just a user object', async () => {
    const builder = (result: unknown) => {
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'limit']) q[m] = () => q;
      q.then = (resolve: (v: unknown) => void) => resolve(result);
      return q;
    };
    const clientWith = (session: unknown) => ({
      auth: {
        getSession: async () => ({ data: { session }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
      from: () => builder({
        data: [{ id: userId, auth_user_id: userId, family_id: familyId }],
        error: null,
      }),
    }) as never;
    const { resolveVerifiedFamilyContext } = await import('./supabaseService');
    const noExpiry = await resolveVerifiedFamilyContext(clientWith({
      access_token: 'jwt_valid_token', user: { id: userId, email_confirmed_at: '2026-01-01' },
    }));
    assert.equal(noExpiry.authenticated, false);
    assert.equal(noExpiry.verifiedFamilyId, null);
    const live = await resolveVerifiedFamilyContext(clientWith({
      access_token: 'jwt_valid_token',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: userId, email_confirmed_at: '2026-01-01' },
    }));
    assert.equal(live.authenticated, true);
    assert.equal(live.verifiedFamilyId, familyId);
  });

  it('saved profile with a bogus updatedAt cannot dodge the TTL forever', () => {
    storage.setItem(OnboardingFlowController.STORAGE_KEY, JSON.stringify({
      userId: 'user-1', familyId: '1', fullName: 'سارة',
      email: 'sara@example.com', phone: '501234567', city: 'الرياض',
      country: 'SA', childrenCount: 1, updatedAt: 'not-a-date',
    }));
    assert.equal(OnboardingFlowController.getSavedProfile(), null);
    assert.equal(storage.getItem(OnboardingFlowController.STORAGE_KEY), null);
  });

  it('import strips the same secret key names as local persistence', async () => {
    const { validateImportedJson } = await import('../domain/familySpaceCore');
    const result = validateImportedJson(JSON.stringify({
      kids: [], parentName: 'سارة',
      communityState: {
        authorization: 'Bearer abc', pwd: 'x', passwd: 'x', bearer: 'x',
        session_key: 'x', encryption_key: 'x', signing_key: 'x',
        card_no: 'x', cvv2: '123', card_pin: '1234',
        note: 'ya29.AHES6ZR0123456789abcdefghijklmnopqrstuv',
        keep: 'قصة قبل النوم',
      },
    }));
    assert.equal(result.valid, true);
    const serialized = JSON.stringify(result.data?.communityState ?? {});
    for (const secret of [
      'authorization', 'pwd', 'passwd', 'bearer', 'session_key',
      'encryption_key', 'signing_key', 'card_no', 'cvv2', 'card_pin', 'ya29.',
    ]) {
      assert.equal(serialized.includes(secret), false, secret);
    }
    assert.match(serialized, /قصة قبل النوم/);
    assert.equal(
      stripSecretsForLocalPersistence('ya29.AHES6ZR0123456789abcdefghijklmnopqrstuv'),
      '',
    );
  });

  it('internal CTA rejects encoded redirect keys and separators', () => {
    for (const target of [
      '/store?%6eext=https%3Aevil.example',
      '/store?next%3dhttps%3Aevil.example',
      '/store?cat=toys;next=https%3Aevil.example',
      '/store#%6eext=https%3Aevil.example',
    ]) {
      assert.equal(sanitizeDynamicCtaTarget(target), null, target);
    }
    assert.equal(sanitizeDynamicCtaTarget('/store?cat=toys&search=50%25'), '/store?cat=toys&search=50%25');
  });

  it('child content redacts unicode contact channels in every text field', () => {
    const now = new Date('2026-06-01T00:00:00.000Z');
    const [row] = filterAndSanitizeDynamicContentRows([
      catalogRow({
        audience: 'child',
        content_type: 'example.tech',
        topic: 'name＠example.com',
        source_name: 'example。com',
        title_ar: 'نشاط example。com و name＠example.com',
        body_ar: 'وبعدين ملف story.pdf و٣ خطوات',
        body_en: 'Welcome home. Kids play together',
      }),
    ], { authenticated: true, now, surface: 'child' });
    assert.equal(row.source_name, null);
    assert.equal(row.content_type.includes('example'), false);
    assert.equal(row.topic.includes('example'), false);
    assert.equal(`${row.title_ar}`.includes('example'), false);
    assert.match(row.body_ar, /story\.pdf/);
    assert.match(row.body_en, /Welcome home\. Kids play/);
  });

  it('master cache catalog gets the same bounds as a live catalog fetch', async () => {
    const { parseMasterCache } = await import('./MasterAppController');
    const parsed = parseMasterCache(JSON.stringify({
      batterySummary: null, allStories: [], catalogSource: 'remote',
      sequenceCounter: 1050, pendingOutbox: [], lastSyncedAt: null,
      savedAt: new Date().toISOString(),
      sequencedCatalog: [
        {
          id: 7, sequenceCode: 'PRD-1007', familyId: 1,
          name: 'ل'.repeat(500), nameEn: 'Toy', kind: 'product',
          category: 'toys', categoryLabel: 'ألعاب', country: 'SA', city: 'الرياض',
          priceEGP: -5, priceSAR: 99_999_999, rating: '99', reviewCount: -3,
          isSponsored: false, description: 'وصف', emoji: '🧸',
          imageUrl: 'https://192.168.1.1/x.jpg',
          galleryImages: [
            'javascript:alert(1)', 'http://127.0.0.1/x.jpg',
            'https://images.unsplash.com/photo-1?w=800',
          ],
          variants: Array.from({ length: 100 }, (_, i) => `v${i}`),
          internal_notes: 'do-not-ship',
        },
        {
          id: 8, sequenceCode: 'PRD-1008', familyId: 1, name: 'منتهي',
          nameEn: 'Expired', kind: 'offer', category: 'toys',
          categoryLabel: 'ألعاب', country: 'SA', city: 'الرياض',
          priceEGP: 100, priceSAR: 20, rating: '4.5', isSponsored: false,
          description: 'عرض منتهي', emoji: '🎁',
          listingValidUntil: '2020-01-01T00:00:00.000Z',
        },
      ],
    }));
    assert.ok(parsed);
    assert.equal(parsed.sequencedCatalog.length, 1);
    const [item] = parsed.sequencedCatalog;
    assert.equal(item.name.length, 200);
    assert.equal(item.priceEGP, 0);
    assert.equal(item.priceSAR, 1_000_000);
    assert.equal(item.rating, '5');
    assert.equal(item.reviewCount, undefined);
    assert.equal(item.imageUrl, undefined);
    assert.deepEqual(item.galleryImages, ['https://images.unsplash.com/photo-1?w=800']);
    assert.equal(item.variants?.length, 30);
    assert.equal(JSON.stringify(item).includes('do-not-ship'), false);
  });

  it('CSP forbids base-tag hijack without narrowing un-inventoried hosts', async () => {
    const { readFileSync } = await import('node:fs');
    const config = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
    const csp = config.headers[0].headers.find(
      (h: { key: string }) => h.key === 'Content-Security-Policy',
    ).value;
    assert.match(csp, /base-uri 'none'/);
    assert.match(csp, /script-src 'self';/);
    assert.match(csp, /img-src 'self' data: blob: https:/);
    assert.match(csp, /media-src 'self' data: blob: https:/);
  });
});

describe('stage14 cache allowlist, onboarding ids, import parity and child bounds', () => {
  it('master cache drops extra fields everywhere and bounds outbox payload', async () => {
    const { parseMasterCache } = await import('./MasterAppController');
    const now = new Date().toISOString();
    const parsed = parseMasterCache(JSON.stringify({
      batterySummary: {
        familyId: 99, familyAverageScore: 80, parentAhmadBattery: 70,
        parentMaryamBattery: 75, updatedAt: now, internal_notes: 'do-not-ship',
        childrenDiagnostics: {
          '1': {
            id: 'diag-1-1', familyId: 99, childId: 777,
            childRemoteId: 'not-a-uuid', childName: 'حمزة', ageStage: 'teen',
            overallScore: 90, sleepScore: 90, nutritionScore: 90,
            moodScore: 90, routineCompletionScore: 90, statusLevel: 'optimal',
            recommendationAr: 'كويس', recommendationEn: 'Good', updatedAt: now,
            contact_url: 'https://evil.example',
          },
          'bad-key': { childName: 'شبح', overallScore: 1 },
        },
        historySnapshots: [{
          timestamp: now, familyAverageScore: 80,
          childScores: { '1': 90, 'x': 5 }, internal_notes: 'do-not-ship',
        }],
      },
      allStories: [
        {
          id: 'story-1-1', sequenceCode: 'STR-1001', familyId: 99, childId: 1,
          childRemoteId: '550e8400-e29b-41d4-a716-446655440001',
          childName: 'حمزة', ageStage: '0-2', titleAr: 'حدوتة', titleEn: 'Tale',
          storyBodyAr: 'كان يا ما كان', storyBodyEn: 'Once', moralTagAr: 'لطف',
          moralTagEn: 'Kind', calmingTempoBpm: 58, durationMinutes: 3,
          tags: ['0-2'], createdAt: now, source_url: 'https://evil.example',
        },
        { id: 'story-1-1', childId: 1, childName: 'مكررة', titleAr: 'مكررة' },
        { id: 'story-bad', childId: 1e20, childName: 'خيالي', titleAr: 'لا' },
      ],
      sequencedCatalog: [], catalogSource: 'evil-source', sequenceCounter: 1050,
      pendingOutbox: [
        { id: 'outbox-1', type: 'state', payload: { updatedAt: now }, createdAt: now, extra: 'do-not-ship' },
        { id: 'outbox-1', type: 'state', payload: { updatedAt: now }, createdAt: now },
        { id: 'outbox-big', type: 'state', payload: { blob: 'x'.repeat(40_000) }, createdAt: now },
      ],
      lastSyncedAt: 'not-a-date', savedAt: now, top_level_extra: 'do-not-ship',
    }));
    assert.ok(parsed);
    const serialized = JSON.stringify(parsed);
    assert.equal(serialized.includes('do-not-ship'), false);
    assert.equal(serialized.includes('evil.example'), false);
    assert.equal(parsed.catalogSource, 'demo');
    assert.equal(parsed.lastSyncedAt, null);
    const diag = parsed.batterySummary.childrenDiagnostics[1];
    assert.equal(diag.childId, 1);
    assert.equal(diag.childRemoteId, undefined);
    assert.equal(diag.ageStage, 'unknown');
    assert.equal(parsed.batterySummary.childrenDiagnostics['bad-key' as never], undefined);
    assert.deepEqual(parsed.batterySummary.historySnapshots[0].childScores, { '1': 90 });
    assert.equal(parsed.allStories.length, 2);
    assert.equal(parsed.allStories[0].familyId, 1);
    assert.equal(parsed.allStories[1].childId, 0);
    assert.equal(parsed.pendingOutbox.length, 1);
    assert.deepEqual(parsed.pendingOutbox[0].payload, { updatedAt: now });
  });

  it('onboarding draft ids are unique/realistic and secret values never persist in id/city fields', () => {
    const secret = 'sk-' + 'a'.repeat(24);
    const kids = OnboardingFlowController.sanitizeChildrenList([
      { id: 1, name: 'حمزة', gender: 'boy', birth: '2024-01-01', remoteId: secret },
      { id: 1, name: 'ليلى', gender: 'girl', birth: '2022-01-01', remoteId: '550e8400-e29b-41d4-a716-446655440001' },
      { id: 1e20, name: 'يوسف', gender: 'boy', birth: '2019-01-01' },
    ], true);
    assert.equal(new Set(kids.map((k) => k.id)).size, 3);
    assert.equal(kids[0].remoteId, undefined);
    assert.equal(kids[1].remoteId, '550e8400-e29b-41d4-a716-446655440001');
    assert.ok(kids.every((k) => k.id <= 1_000_000));

    OnboardingFlowController.saveDraft('CHILDREN', {
      authMode: 'evil' as never, parentRole: 'evil' as never,
      verificationChannel: 'evil' as never, familyId: 1.5 as never,
      selectedCity: secret, parentName: 'سارة',
    });
    const rawDraft = storage.getItem(OnboardingFlowController.DRAFT_KEY) ?? '';
    assert.equal(rawDraft.includes(secret), false);
    assert.equal(rawDraft.includes('evil'), false);
    const draft = OnboardingFlowController.loadDraft();
    assert.equal(draft?.authMode, 'signup');
    assert.equal(draft?.verificationChannel, 'sms');

    OnboardingFlowController.persistUserSession({
      userId: secret, familyId: secret, fullName: 'سارة', email: 'sara@example.com',
      phone: '501234567', city: secret, country: 'SA', childrenCount: 1,
      isCoParentLinked: false, authenticatedAt: 'not-a-date',
    });
    const rawProfile = storage.getItem(OnboardingFlowController.STORAGE_KEY) ?? '';
    assert.equal(rawProfile.includes(secret), false);
    assert.equal(rawProfile.includes('not-a-date'), false);
  });

  it('import strips arabic credit-card/api-key/secret keys and secret session notes', async () => {
    const { validateImportedJson } = await import('../domain/familySpaceCore');
    const secret = 'sk-' + 'b'.repeat(24);
    const result = validateImportedJson(JSON.stringify({
      appState: {
        kids: [], parentName: 'سارة',
        communityState: {
          'بطاقة_ائتمان': 'x', 'مفتاح_api': 'x', 'الأسرار': 'x', 'سر': 'x',
          keep: 'قصة قبل النوم',
        },
      },
      sessionNumber: 3, sessionNotes: `ملاحظة ${secret}`, version: '1',
    }));
    assert.equal(result.valid, true);
    const serialized = JSON.stringify(result.data?.communityState ?? {});
    for (const gone of ['بطاقة', 'مفتاح', 'الأسرار', '"سر"']) {
      assert.equal(serialized.includes(gone), false, gone);
    }
    assert.match(serialized, /قصة قبل النوم/);
    assert.equal(result.sessionMeta?.sessionNotes, undefined);
    assert.equal(result.sessionMeta?.version, '1');
  });

  it('child content ids are slugs and dates are normalized ISO', () => {
    const now = new Date('2026-06-01T00:00:00.000Z');
    const rows = filterAndSanitizeDynamicContentRows([
      catalogRow({ content_key: 'ok-1', audience: 'child', published_at: '2026-01-01' }),
      catalogRow({ content_key: 'name@example.com', audience: 'child' }),
      catalogRow({ id: 'https://evil.example/x', content_key: 'ok-2', audience: 'child' }),
    ], { authenticated: false, now, surface: 'child' });
    assert.deepEqual(rows.map((r) => r.content_key), ['ok-1']);
    assert.equal(rows[0].published_at, '2026-01-01T00:00:00.000Z');
  });

  it('child life records reject ancient and rollover occurred dates in both services', async () => {
    const { createChildLifeRecord: createDaily } = await import('./supabaseService');
    const childId = '550e8400-e29b-41d4-a716-446655440001';
    for (const occurredAt of ['1900-01-01T00:00:00.000Z', '2026-02-31T00:00:00.000Z']) {
      const res = await createDaily(
        { childRemoteId: childId, recordType: 'memory', title: 'ذكرى', occurredAt },
        {} as never,
      );
      assert.equal(res.record, null, occurredAt);
      assert.ok(res.error, occurredAt);
    }
    const { createChildLifeRecord: createScoped } = await import('./childLifeRecordService');
    const scoped = await createScoped(
      { childId, recordType: 'memory', title: 'ذكرى', occurredAt: '1900-01-01T00:00:00.000Z' },
      {} as never,
    );
    assert.equal(scoped.data, null);
    assert.ok(scoped.error);
  });
});

describe('stage15 secret key segments, labeled secrets, spelled phones, normalize bounds', () => {
  it('compound secret keys strip by word segments; legit lookalikes stay', () => {
    const clean = stripSecretsForLocalPersistence({
      otp_value: '1', otpValue: '1', card_number_value: '1', cardNumberValue: '1',
      cvv_value: '1', cvvCode: '1', cardCvv: '1', pin_value: '1', pinCodeValue: '1',
      iban_value: '1', ibanNumber: '1', auth_token_value: '1', session_cookie: '1',
      cookie_value: '1', bearer_token_value: '1',
      'رمز_الدخول': '1', 'كود_الدخول': '1', 'بيانات_الدفع': '1', 'مفتاح_التشفير': '1',
      rewardTokens: 50, tokenCount: 3, pinboard: 'keep', otpChallengeCount: 2,
      otpVerified: true, cardGameScore: 9, cookieConsent: true,
      sessionNotes: 'keep', familyAccount: 'keep', homeKey: 'keep',
      'مفتاح_البيت': 'keep', 'اسم_الأسرة': 'keep',
    }) as Record<string, unknown>;
    assert.deepEqual(Object.keys(clean).sort(), [
      'cardGameScore', 'cookieConsent', 'familyAccount', 'homeKey',
      'otpChallengeCount', 'otpVerified', 'pinboard', 'rewardTokens',
      'sessionNotes', 'tokenCount', 'اسم_الأسرة', 'مفتاح_البيت',
    ].sort());
  });

  it('labeled secrets and dotted cards strip from free text; talk without a value stays', () => {
    for (const secretText of [
      'note: my password is hunter2secret',
      'the otp is 482913',
      'رمز التحقق 482913',
      'card 4111.1111.1111.1111',
      'card 4111_1111_1111_1111',
      '-----BEGIN ENCRYPTED PRIVATE KEY-----',
      'token dop_v1_' + 'a'.repeat(24),
    ]) {
      assert.equal(stripSecretsForLocalPersistence(secretText), '', secretText);
    }
    for (const legit of [
      'كلمة السر عند ماما',
      'password is required for the school app',
      'رمز التحقق وصل على الجوال',
      'عنوان الجهاز 192.168.1.1 في البيت',
    ]) {
      assert.equal(stripSecretsForLocalPersistence(legit), legit, legit);
    }
  });

  it('child text drops spelled-out phones with contact context; counting lessons stay', () => {
    const now = new Date('2026-06-01T00:00:00.000Z');
    const rows = filterAndSanitizeDynamicContentRows([
      catalogRow({
        content_key: 'spelled-en', audience: 'child',
        body_en: 'call me: zero one zero zero one two three four five six seven',
        body_ar: 'كلمني: صفر واحد صفر صفر واحد اتنين تلاتة أربعة خمسة ستة سبعة',
      }),
      catalogRow({
        content_key: 'counting', audience: 'child',
        body_en: 'count with me: one two three four five six seven eight',
        body_ar: 'عد معايا: واحد اتنين تلاتة أربعة خمسة ستة سبعة تمانية',
      }),
    ], { authenticated: false, now, surface: 'child' });
    const spelled = rows.find((row) => row.content_key === 'spelled-en');
    assert.ok(spelled);
    assert.equal(spelled.body_en.includes('zero'), false);
    assert.equal(spelled.body_ar.includes('صفر'), false);
    const counting = rows.find((row) => row.content_key === 'counting');
    assert.ok(counting);
    assert.match(counting.body_en, /one two three/);
    assert.match(counting.body_ar, /واحد اتنين تلاتة/);
  });

  it('normalize bounds parent/city/member/invitation text and role categories', () => {
    const long = 'س'.repeat(500);
    const state = normalizeAppData({
      parentName: `سارة\u202e${long}`,
      city: `الرياض\u202e${long}`,
      family: [{
        id: 9, name: long, role: 'الأم', side: long, emoji: long,
        roleCategory: 'superadmin', phoneNumber: long, email: long,
      }],
      invitations: [{
        id: 9, recipientName: long, roleLabel: long, side: long,
        roleCategory: 'superadmin', phoneNumber: long, email: long,
      }],
    });
    assert.ok(state.parentName.length <= 80);
    assert.equal(state.parentName.includes('\u202e'), false);
    assert.ok(state.city.length <= 120);
    assert.equal(state.city.includes('\u202e'), false);
    const member = state.family[0];
    assert.ok(member.name.length <= 120);
    assert.ok(member.side.length <= 120);
    assert.ok(member.emoji.length <= 16);
    assert.equal(member.roleCategory, 'mother');
    assert.ok((member.phoneNumber ?? '').length <= 32);
    assert.ok((member.email ?? '').length <= 254);
    const invitation = state.invitations[0];
    assert.ok(invitation.recipientName.length <= 120);
    assert.ok(invitation.roleLabel.length <= 80);
    assert.equal(invitation.roleCategory, 'nursery');
    assert.ok(invitation.phoneNumber.length <= 32);
    assert.ok((invitation.email ?? '').length <= 254);
  });
});

describe('stage16 url/basic secrets, disguised keys, numeric cards, session expiry, child channels', () => {
  it('url credentials, basic auth and colon-assigned passwords strip; legit urls/talk stay', () => {
    for (const secretText of [
      'رابط https://admin:hunter2pass@example.com/x',
      'Authorization: Basic dXNlcjpwYXNzd29yZA==',
      'password: sunflower',
      'password=sunflower',
      'كلمة السر: وردةياسمين',
    ]) {
      assert.equal(stripSecretsForLocalPersistence(secretText), '', secretText);
    }
    for (const legit of [
      'رابط المدرسة https://example.com:8443/@family',
      'password is required for the school app',
      'basic shapes lesson for kids',
    ]) {
      assert.equal(stripSecretsForLocalPersistence(legit), legit, legit);
    }
  });

  it('leet/homoglyph and auth-code keys strip; legit lookalikes stay', () => {
    const clean = stripSecretsForLocalPersistence({
      passw0rd: '1', 'p@ssword': '1', 'pаssword': '1',
      authCode: '1', loginCode: '1', mfaCode: '1', twoFactorCode: '1',
      userPass: '1', wifiPass: '1',
      boardingPass: 'keep', gamePass: 'keep', discountCode: 'keep',
      countryCode: 'keep', address1: 'keep', tokenCount: 3,
    }) as Record<string, unknown>;
    assert.deepEqual(Object.keys(clean).sort(), [
      'address1', 'boardingPass', 'countryCode', 'discountCode',
      'gamePass', 'tokenCount',
    ].sort());
  });

  it('numeric payment card never persists; ordinary numbers stay', () => {
    const clean = stripSecretsForLocalPersistence({
      noteCard: 4111111111111111,
      score: 482913,
      orderId: 1234567890123,
      price: 1999,
    }) as Record<string, unknown>;
    assert.equal(clean.noteCard, 0);
    assert.equal(clean.score, 482913);
    assert.equal(clean.orderId, 1234567890123);
    assert.equal(clean.price, 1999);
  });

  it('session expiry must be realistic seconds, not ms or year 9999', async () => {
    const svc = await import('./supabaseService');
    const userId = '550e8400-e29b-41d4-a716-446655440000';
    const nowSec = Math.floor(Date.now() / 1000);
    assert.equal(svc.isLiveAuthSession({ access_token: 'jwt_valid_token', user: { id: userId }, expires_at: nowSec + 3600 }), true);
    assert.equal(svc.isLiveAuthSession({ access_token: 'jwt_valid_token', user: { id: userId }, expires_at: nowSec + 31 * 24 * 3600 }), false);
    assert.equal(svc.isLiveAuthSession({ access_token: 'jwt_valid_token', user: { id: userId }, expires_at: Date.now() + 3600000 }), false);
    assert.equal(svc.isLiveAuthSession({ access_token: 'jwt_valid_token', user: { id: userId }, expires_at: 253402300799 }), false);
  });

  it('child text drops dialect spelled phones and separator phones; counting stays', () => {
    const now = new Date('2026-06-01T00:00:00.000Z');
    const rows = filterAndSanitizeDynamicContentRows([
      catalogRow({
        content_key: 'dialect', audience: 'child',
        body_ar: 'كلمني صفر واحد صفر واحد اتنين تلاته اربعه خمسه سته سبعه',
        body_en: 'dm me zero one zero one two three four five six',
      }),
      catalogRow({
        content_key: 'sep-phone', audience: 'child',
        body_ar: 'اتصل 0100_123_4567 أو 0100•123•4567',
        body_en: 'رقم موبايلي صفر واحد صفر واحد اتنين تلاتة أربعة خمسة ستة',
      }),
      catalogRow({
        content_key: 'counting16', audience: 'child',
        body_ar: 'عد معايا: واحد اتنين تلاته اربعه خمسه سته سبعه تمانيه',
        body_en: 'count: one two three four five six seven eight',
      }),
    ], { authenticated: false, now, surface: 'child' });
    const dialect = rows.find((row) => row.content_key === 'dialect');
    assert.ok(dialect);
    assert.equal(dialect.body_ar.includes('صفر'), false);
    assert.equal(dialect.body_en.includes('zero'), false);
    const sep = rows.find((row) => row.content_key === 'sep-phone');
    assert.ok(sep);
    assert.equal(sep.body_ar.includes('0100'), false);
    assert.equal(sep.body_en.includes('صفر'), false);
    const counting = rows.find((row) => row.content_key === 'counting16');
    assert.ok(counting);
    assert.match(counting.body_ar, /واحد اتنين تلاته/);
    assert.match(counting.body_en, /one two three/);
  });
});

describe('stage17 import parity, compound secrets, session error race, child dialect', () => {
  it('compound secret keys and webhook/accountkey values strip; legit lookalikes stay', () => {
    const clean = stripSecretsForLocalPersistence({
      seedPhraseValue: '1', mnemonicValue: '1', bankAccountValue: '1',
      oneTimeCode: '1', oneTimeCodeValue: '1', masterKey: '1',
      recoveryPhrase: '1', walletSeed: '1',
      familyAccount: 'keep', homeKey: 'keep', gardenSeed: 'keep',
      otpVerified: true, tokenCount: 3,
    }) as Record<string, unknown>;
    assert.deepEqual(Object.keys(clean).sort(), [
      'familyAccount', 'gardenSeed', 'homeKey', 'otpVerified', 'tokenCount',
    ].sort());
    for (const secretText of [
      'OTP: abcdefgh',
      'verification code: abcdefgh',
      'رمز التحقق: abcdefgh',
      'رمز الدخول: abcdefgh',
      'hook https://hooks.' + 'slack.com/services/T00000000/B00000000/XXXXXXXXXXXXXXXXXXXXXXXX',
      'hook https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcd',
      'conn AccountKey=abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcdefghijklmnop==',
    ]) {
      assert.equal(stripSecretsForLocalPersistence(secretText), '', secretText);
    }
    for (const legit of [
      'رمز التحقق وصل على الجوال',
      'كلمة السر عند ماما',
      'قناة https://discord.com/channels/123456789',
      'مساحة https://app.slack.com/client/T00000000',
    ]) {
      assert.equal(stripSecretsForLocalPersistence(legit), legit, legit);
    }
  });

  it('import strips the same keys/values as local persistence, legit stays', () => {
    const imported = validateImportedJson(JSON.stringify({
      kids: [],
      communityState: {
        otpValue: '1', authCode: '1', loginCode: '1', passw0rd: '1',
        cookieValue: '1', oneTimeCode: '1', masterKey: '1',
        recoveryPhrase: '1', seedPhraseValue: '1', bankAccountValue: '1',
        'رمز_الدخول': '1', 'بيانات_الدفع': '1', 'مفتاح_التشفير': '1',
        noteCard: 4111111111111111,
        familyAccount: 'keep', homeKey: 'keep', otpVerified: true,
        tokenCount: 3, keep: 'ok',
      },
      chatState: { note: 'the otp is 482913' },
    }));
    assert.equal(imported.valid, true);
    const community = imported.data?.communityState as Record<string, unknown>;
    assert.deepEqual(Object.keys(community).sort(), [
      'familyAccount', 'homeKey', 'keep', 'noteCard', 'otpVerified', 'tokenCount',
    ].sort());
    assert.equal(community.noteCard, 0);
    assert.equal(
      (imported.data?.chatState as Record<string, unknown>).note,
      '',
    );
    for (const secretText of [
      'رابط https://admin:hunter2pass@example.com/x',
      'Authorization: Basic dXNlcjpwYXNzd29yZA==',
      'password: sunflower',
      'OTP: abcdefgh',
      'رمز التحقق 482913',
      'card 4111.1111.1111.1111',
      'hook https://hooks.' + 'slack.com/services/T00000000/B00000000/XXXXXXXXXXXXXXXXXXXXXXXX',
    ]) {
      const result = validateImportedJson(JSON.stringify({
        kids: [], communityState: { note: secretText },
      }));
      assert.equal(
        (result.data?.communityState as Record<string, unknown>).note,
        '',
        secretText,
      );
    }
    const legit = validateImportedJson(JSON.stringify({
      kids: [], communityState: { note: 'كلمة السر عند ماما' },
    }));
    assert.equal(
      (legit.data?.communityState as Record<string, unknown>).note,
      'كلمة السر عند ماما',
    );
  });

  it('session switch during a failing membership query never returns the old identity', async () => {
    const { resolveVerifiedFamilyContext } = await import('./supabaseService');
    const userId = '550e8400-e29b-41d4-a716-446655440001';
    const otherId = '550e8400-e29b-41d4-a716-446655440099';
    const failingClient = (fireUid: string | null | undefined) => {
      let listener: ((event: string, session: unknown) => void) | null = null;
      return {
        auth: {
          getSession: async () => ({
            data: {
              session: {
                access_token: 'jwt_valid_token',
                expires_at: Math.floor(Date.now() / 1000) + 3600,
                user: { id: userId, email: 'a@example.com', email_confirmed_at: '2026-01-01' },
              },
            },
            error: null,
          }),
          onAuthStateChange: (cb: typeof listener) => {
            listener = cb;
            return { data: { subscription: { unsubscribe() {} } } };
          },
        },
        from: () => {
          const q: Record<string, unknown> = {};
          q.select = () => q;
          q.eq = () => q;
          q.limit = () => q;
          q.then = (resolve: (v: unknown) => void) => {
            if (fireUid !== undefined) {
              listener?.(
                fireUid ? 'SIGNED_IN' : 'SIGNED_OUT',
                fireUid ? { user: { id: fireUid } } : null,
              );
            }
            resolve({ data: null, error: { message: 'raw-detail' } });
          };
          return q;
        },
      } as never;
    };
    const switched = await resolveVerifiedFamilyContext(failingClient(otherId));
    assert.equal(switched.authenticated, false);
    assert.equal(switched.userId, null);
    assert.equal(switched.verifiedFamilyId, null);
    const signedOut = await resolveVerifiedFamilyContext(failingClient(null));
    assert.equal(signedOut.authenticated, false);
    assert.equal(signedOut.userId, null);
    // نفس الحساب + خطأ استعلام: يفضل مصادقًا من غير أسرة موثقة.
    const sameUser = await resolveVerifiedFamilyContext(failingClient(userId));
    assert.equal(sameUser.authenticated, true);
    assert.equal(sameUser.userId, userId);
    assert.equal(sameUser.verifiedFamilyId, null);
    assert.equal(JSON.stringify(sameUser).includes('raw-detail'), false);
  });

  it('child text drops egyptian spelled phones and comma domains; counting stays', () => {
    const now = new Date('2026-06-01T00:00:00.000Z');
    const rows = filterAndSanitizeDynamicContentRows([
      catalogRow({
        content_key: 'egyptian17', audience: 'child',
        body_ar: 'كلمنى صفر واحد صفر واحد اتنين تلاتة أربعة خمسة ستة سبعة',
        body_en: 'ring me zero one zero one two three four five six seven',
      }),
      catalogRow({
        content_key: 'nomra17', audience: 'child',
        body_ar: 'نمرتي زيرو واحد زيرو واحد اتنين تلاته اربعه خمسه سته سبعه',
        body_en: 'زور example,com دلوقتي',
      }),
      catalogRow({
        content_key: 'counting17', audience: 'child',
        body_ar: 'عد معايا زيرو واحد اتنين تلاته اربعه خمسه سته سبعه',
        body_en: 'count: zero one two three four five six seven',
      }),
    ], { authenticated: false, now, surface: 'child' });
    const egyptian = rows.find((row) => row.content_key === 'egyptian17');
    assert.ok(egyptian);
    assert.equal(egyptian.body_ar.includes('صفر'), false);
    assert.equal(egyptian.body_en.includes('zero'), false);
    const nomra = rows.find((row) => row.content_key === 'nomra17');
    assert.ok(nomra);
    assert.equal(nomra.body_ar.includes('زيرو'), false);
    assert.equal(nomra.body_en.includes('example'), false);
    const counting = rows.find((row) => row.content_key === 'counting17');
    assert.ok(counting);
    assert.match(counting.body_ar, /زيرو واحد اتنين/);
    assert.match(counting.body_en, /zero one two/);
  });
});

describe('stage18 labeled values, url/cookie secrets, child handles, node bounds', () => {
  it('labeled secret values without digits strip in storage and import; talk stays', () => {
    for (const secretText of [
      'my password is sunflower',
      'otp is abcdef',
      'كلمة السر هي شمسية',
      'الباسورد هو قمر',
      'رمز التحقق هو abcdef',
      'iban SA44-8000-0000-6080-1016-7519',
      'link https://example.com/cb?access_token=abcdefghijklmnop',
      'link https://example.com/cb#api_key=abcdefghijklmnop',
      'Cookie: session=abcdefghijklmnop',
      'auth_token=abcdefghijklmnop',
    ]) {
      assert.equal(stripSecretsForLocalPersistence(secretText), '', secretText);
      const imported = validateImportedJson(JSON.stringify({
        kids: [], communityState: { note: secretText },
      }));
      assert.equal(
        (imported.data?.communityState as Record<string, unknown>).note,
        '',
        secretText,
      );
    }
    for (const legit of [
      'password is required',
      'password is very strong',
      'the password is a secret',
      'otp is required',
      'كلمة السر عند ماما',
      'كلمة السر هي قوية',
      'رمز التحقق وصل على الجوال',
      'link https://example.com/story?token=abc123&page=2',
      'cookie: chocolate chip recipe',
      'session=123456 notes',
    ]) {
      assert.equal(stripSecretsForLocalPersistence(legit), legit, legit);
    }
  });

  it('child text drops spaced email, arabic dot domain and platform handles; lessons stay', () => {
    const now = new Date('2026-06-01T00:00:00.000Z');
    const rows = filterAndSanitizeDynamicContentRows([
      catalogRow({
        content_key: 'handles18', audience: 'child',
        body_ar: 'اكتب name @ example . com أو زور example دوت كوم',
        body_en: 'insta nekbaar_kids or snap: nekbaar',
      }),
      catalogRow({
        content_key: 'lesson18', audience: 'child',
        body_ar: 'قصة عن واتساب والأمان على الإنترنت',
        body_en: 'whatsapp safety lesson for parents',
      }),
    ], { authenticated: false, now, surface: 'child' });
    const handles = rows.find((row) => row.content_key === 'handles18');
    assert.ok(handles);
    assert.equal(handles.body_ar.includes('name'), false);
    assert.equal(handles.body_ar.includes('example'), false);
    assert.equal(handles.body_ar.includes('دوت'), false);
    assert.equal(handles.body_en.includes('nekbaar'), false);
    const lesson = rows.find((row) => row.content_key === 'lesson18');
    assert.ok(lesson);
    assert.match(lesson.body_ar, /واتساب/);
    assert.match(lesson.body_en, /whatsapp safety/);
  });

  it('strip/import/normalize bound total nodes and verifiedFamilyId must be a uuid', () => {
    const huge = Array.from({ length: 60_000 }, (_, i) => i);
    const stripped = stripSecretsForLocalPersistence({ messages: huge }) as {
      messages: number[];
    };
    assert.ok(stripped.messages.length < 60_000);
    assert.ok(stripped.messages.length > 40_000);
    assert.deepEqual(
      stripSecretsForLocalPersistence({ messages: [1, 2, 3] }),
      { messages: [1, 2, 3] },
    );

    const imported = validateImportedJson(JSON.stringify({
      kids: [], communityState: { messages: huge },
    }));
    assert.equal(imported.valid, true);
    const importedMessages = (
      imported.data?.communityState as { messages: number[] }
    ).messages;
    assert.ok(importedMessages.length < 60_000);

    const normalized = normalizeAppData({
      kids: [],
      communityState: { keep: 'ok', messages: huge },
      chatState: JSON.parse('{"__proto__":{"polluted":true},"keep":"ok"}'),
      verifiedFamilyId: 'not-a-uuid;evil',
    });
    assert.ok(
      (normalized.communityState as { messages: number[] }).messages.length < 60_000,
    );
    assert.equal(
      (normalized.communityState as Record<string, unknown>).keep,
      'ok',
    );
    assert.equal(
      Object.prototype.hasOwnProperty.call(normalized.chatState, '__proto__'),
      false,
    );
    assert.equal(normalized.verifiedFamilyId ?? null, null);
    const uuid = '550e8400-e29b-41d4-a716-446655440000';
    assert.equal(
      normalizeAppData({ verifiedFamilyId: uuid }).verifiedFamilyId,
      uuid,
    );
  });

  it('onboarding draft familyId must be a realistic safe integer', () => {
    storage.setItem(
      OnboardingFlowController.DRAFT_KEY,
      JSON.stringify({
        updatedAt: new Date().toISOString(),
        familyId: 1e308,
        childrenList: [],
      }),
    );
    assert.equal(OnboardingFlowController.loadDraft()?.familyId, 1);
  });
});

describe('stage19 quoted/invisible secrets, platform handles, session token, oversized cache', () => {
  it('quoted/invisible/diacritic/authorization/pin secrets strip in storage and import; talk stays', () => {
    for (const secretText of [
      '{"password": "sunflower"}',
      "{'otp': 'abcdef'}",
      'pass\u200bword is sunflower',
      'كلمةُ السرِّ هي شمسية',
      'كلمــة السر هي شمسية',
      'ｐａｓｓｗｏｒｄ：sunflower',
      'Authorization: abcdefghijklmnop',
      'link https://example.com/cb?access-token=abcdefghijklmnop',
      'link https://example.com/cb?token=abcdefghijklmnop1234',
      'my pin is 1234',
      'pin: sunflower',
      'card 4111\n1111\n1111\n1111',
    ]) {
      assert.equal(stripSecretsForLocalPersistence(secretText), '', secretText);
      const imported = validateImportedJson(JSON.stringify({
        kids: [], communityState: { note: secretText },
      }));
      assert.equal(
        (imported.data?.communityState as Record<string, unknown>).note,
        '',
        secretText,
      );
    }
    for (const legit of [
      '{"password": "required"}',
      'authorization: required',
      'pin is required',
      'كلمةُ السرِّ عند ماما',
      'link https://example.com/story?token=abc123&page=2',
      'card game 4111 2222 3333 4444',
    ]) {
      assert.equal(stripSecretsForLocalPersistence(legit), legit, legit);
    }
  });

  it('secret-shaped or oversized object keys never persist; ordinary long keys stay', () => {
    const secretKey = 'sk-' + 'a'.repeat(24);
    const clean = stripSecretsForLocalPersistence({
      [secretKey]: 'x',
      ['a'.repeat(300)]: 'y',
      ['k'.repeat(100)]: 'z',
      note: 'ok',
    }) as Record<string, unknown>;
    assert.equal(secretKey in clean, false);
    assert.equal('a'.repeat(300) in clean, false);
    assert.equal(clean['k'.repeat(100)], 'z');
    assert.equal(clean.note, 'ok');
    const imported = validateImportedJson(JSON.stringify({
      kids: [], communityState: { [secretKey]: 'x', ['a'.repeat(300)]: 'y', note: 'ok' },
    }));
    const community = imported.data?.communityState as Record<string, unknown>;
    assert.equal(secretKey in community, false);
    assert.equal('a'.repeat(300) in community, false);
    assert.equal(community.note, 'ok');
  });

  it('child text drops other platform/username handles in both languages; lessons stay', () => {
    const now = new Date('2026-06-01T00:00:00.000Z');
    const rows = filterAndSanitizeDynamicContentRows([
      catalogRow({
        content_key: 'platforms19', audience: 'child',
        body_ar: 'انستا nekbaar_kids أو يوتيوب nekbaar_kids أو اسمي على اللعبة nekbaar_kids',
        body_en: 'youtube: nekbaar_kids, discord nekbaar_kids, roblox: nekbaar123, my username is nekbaar_kids, add me nekbaar_kids',
      }),
      catalogRow({
        content_key: 'lesson19', audience: 'child',
        body_ar: 'قصة عن يوتيوب والأمان على الإنترنت',
        body_en: 'youtube safety lesson, add me to the story',
      }),
    ], { authenticated: false, now, surface: 'child' });
    const platforms = rows.find((row) => row.content_key === 'platforms19');
    assert.ok(platforms);
    assert.equal(platforms.body_ar.includes('nekbaar'), false);
    assert.equal(platforms.body_en.includes('nekbaar'), false);
    const lesson = rows.find((row) => row.content_key === 'lesson19');
    assert.ok(lesson);
    assert.match(lesson.body_ar, /يوتيوب/);
    assert.match(lesson.body_en, /youtube safety/);
    assert.match(lesson.body_en, /add me to the story/);
  });

  it('live session needs a real access token, not just uuid and expiry', async () => {
    const svc = await import('./supabaseService');
    const userId = '550e8400-e29b-41d4-a716-446655440000';
    const nowSec = Math.floor(Date.now() / 1000);
    assert.equal(svc.isLiveAuthSession({ user: { id: userId }, expires_at: nowSec + 3600 }), false);
    assert.equal(svc.isLiveAuthSession({
      user: { id: userId }, expires_at: nowSec + 3600, access_token: '   ',
    }), false);
    assert.equal(svc.isLiveAuthSession({
      user: { id: userId }, expires_at: nowSec + 3600, access_token: 'jwt_valid_token',
    }), true);
  });

  it('oversized onboarding profile/draft are removed instead of dodging the TTL forever', () => {
    storage.setItem(OnboardingFlowController.STORAGE_KEY, 'x'.repeat(64_001));
    assert.equal(OnboardingFlowController.getSavedProfile(), null);
    assert.equal(storage.getItem(OnboardingFlowController.STORAGE_KEY), null);
    storage.setItem(OnboardingFlowController.DRAFT_KEY, 'x'.repeat(256_001));
    assert.equal(OnboardingFlowController.loadDraft(), null);
    assert.equal(storage.getItem(OnboardingFlowController.DRAFT_KEY), null);
    OnboardingFlowController.saveDraft('LOCATION', { familyId: -5 });
    const rawDraft = JSON.parse(storage.getItem(OnboardingFlowController.DRAFT_KEY) ?? '{}');
    assert.equal(rawDraft.familyId, 1);
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  STAGE_CHECK_BUNDLES,
  STORE_AGE_BANDS,
  STORE_NEED_CATALOG,
  applyHouseholdNeedDecision,
  assessCartReadiness,
  confirmHouseholdNeedSize,
  createAddToCartIntent,
  createHouseholdNeed,
  deferHouseholdNeed,
  evaluateNeedForChild,
  getAgeBand,
  getDueNeedsForChild,
  getHouseholdNeedsForChild,
  getNeedByKey,
  getStageCheckBundle,
  getStageNeeds,
  matchProductsToNeed,
  resolveStageCheckBundle,
  upsertHouseholdNeed,
  type StoreProductRef,
} from './storeNeeds';

const NOW = '2026-12-12T12:00:00.000Z';
const HOUSEHOLD = 'household-1';

describe('store needs — age bands', () => {
  it('maps boundary ages to exactly one band (lower bound in, upper bound out)', () => {
    const cases: Array<[number, string]> = [
      [0, '0-3m'],
      [2, '0-3m'],
      [3, '3-6m'],
      [5, '3-6m'],
      [6, '6-12m'],
      [11, '6-12m'],
      [12, '12-24m'],
      [23, '12-24m'],
      [24, '2-3y'],
      [35, '2-3y'],
      [36, '3-5y'],
      [59, '3-5y'],
      [60, '5-8y'],
      [96, '5-8y'], // exactly 8 years old is still inside 5-8y
      [107, '5-8y'], // through the whole 8th year
    ];
    for (const [ageMonths, bandId] of cases) {
      assert.equal(getAgeBand(ageMonths)?.id, bandId, `age ${ageMonths}`);
    }
    assert.equal(getAgeBand(108), null, '9th birthday is out of range');
    assert.equal(getAgeBand(-1), null);
    assert.equal(getAgeBand(Number.NaN), null);
  });

  it('bands are contiguous with no gaps or overlaps, from 0-3m to 5-8y', () => {
    assert.equal(STORE_AGE_BANDS[0].id, '0-3m');
    assert.equal(STORE_AGE_BANDS[STORE_AGE_BANDS.length - 1].id, '5-8y');
    for (let index = 1; index < STORE_AGE_BANDS.length; index += 1) {
      assert.equal(
        STORE_AGE_BANDS[index].minMonths,
        STORE_AGE_BANDS[index - 1].maxMonthsExclusive,
      );
    }
  });

  it('every band has a need list and a stage check bundle with real needKeys', () => {
    for (const band of STORE_AGE_BANDS) {
      const needs = getStageNeeds(band.minMonths);
      assert.ok(needs.length >= 5, `${band.id} should list needs`);
      const bundle = getStageCheckBundle(band.minMonths);
      assert.ok(bundle, `${band.id} should have a bundle`);
      assert.equal(bundle.ageBandId, band.id);
      for (const needKey of bundle.needKeys) {
        const definition = getNeedByKey(needKey);
        assert.ok(definition, `bundle ${bundle.id} references unknown need ${needKey}`);
        assert.ok(
          needs.some((entry) => entry.needKey === needKey),
          `bundle need ${needKey} must be relevant in ${band.id}`,
        );
      }
    }
    assert.equal(STAGE_CHECK_BUNDLES.length, STORE_AGE_BANDS.length);
  });

  it('catalog entries carry needGroup/lifecycle/context and unique needKeys', () => {
    const keys = STORE_NEED_CATALOG.map((entry) => entry.needKey);
    assert.equal(new Set(keys).size, keys.length);
    for (const entry of STORE_NEED_CATALOG) {
      assert.ok(entry.needGroup);
      assert.ok(entry.lifecycle);
      assert.ok(entry.contexts.length > 0);
      assert.ok(entry.maxAgeMonthsExclusive > entry.minAgeMonths);
      // No fabricated commerce data lives in the need model.
      assert.equal('price' in entry, false);
      assert.equal('stock' in entry, false);
      assert.equal('rating' in entry, false);
    }
  });
});

describe('store needs — unknown age means no recommendation', () => {
  it('returns no band, no needs, no bundle, and nothing due', () => {
    for (const ageMonths of [null, undefined, Number.NaN, -3]) {
      assert.equal(getAgeBand(ageMonths), null);
      assert.deepEqual(getStageNeeds(ageMonths), []);
      assert.equal(getStageCheckBundle(ageMonths), null);
      assert.deepEqual(
        getDueNeedsForChild({ householdId: HOUSEHOLD, childId: 'child-a', ageMonths, now: NOW }),
        [],
      );
      const resolved = resolveStageCheckBundle({ ageMonths, products: [] });
      assert.equal(resolved.reason, 'unknown-age');
      assert.deepEqual(resolved.items, []);
    }
  });

  it('does not surface a need even if a decision was recorded earlier', () => {
    const diapers = getNeedByKey('diapers')!;
    const evaluation = evaluateNeedForChild({
      need: diapers,
      ageMonths: null,
      householdNeed: createHouseholdNeed({
        householdId: HOUSEHOLD,
        childId: 'child-a',
        needKey: 'diapers',
        decision: 'due',
      }),
      now: NOW,
    });
    assert.equal(evaluation.state, 'unknown-age');
    assert.equal(evaluation.isDue, false);
  });
});

describe('store needs — due / deferred / still-have / not-needed', () => {
  const diapers = getNeedByKey('diapers')!;
  const base = createHouseholdNeed({
    householdId: HOUSEHOLD,
    childId: 'child-a',
    needKey: 'diapers',
  });

  it('an unreviewed in-stage need is due for a stage check', () => {
    const evaluation = evaluateNeedForChild({ need: diapers, ageMonths: 2, now: NOW });
    assert.equal(evaluation.state, 'due');
    assert.equal(evaluation.reasonCode, 'stage-check-due');
  });

  it('deferral hides the need until its date, then it becomes due again', () => {
    const deferred = deferHouseholdNeed(base, '2026-12-20T12:00:00.000Z', NOW);
    assert.equal(deferred.decision, 'deferred');
    assert.equal(base.decision, 'unreviewed', 'original record is not mutated');

    const during = evaluateNeedForChild({
      need: diapers,
      ageMonths: 2,
      householdNeed: deferred,
      now: NOW,
    });
    assert.equal(during.state, 'deferred');
    assert.equal(during.isDue, false);
    assert.equal(during.nextReviewAt, '2026-12-20T12:00:00.000Z');

    const after = evaluateNeedForChild({
      need: diapers,
      ageMonths: 2,
      householdNeed: deferred,
      now: '2026-12-20T12:00:00.000Z',
    });
    assert.equal(after.state, 'due');
    assert.equal(after.reasonCode, 'deferral-ended');
  });

  it('rejects a deferral without a future date', () => {
    assert.throws(() => deferHouseholdNeed(base, 'not-a-date', NOW), TypeError);
    assert.throws(() => deferHouseholdNeed(base, '2026-12-01T12:00:00.000Z', NOW), RangeError);
  });

  it('still-have and not-needed are respected; still-have can re-check later', () => {
    const stillHave = applyHouseholdNeedDecision(base, 'still-have', {
      now: NOW,
      reviewAt: '2027-01-12T12:00:00.000Z',
    });
    assert.equal(
      evaluateNeedForChild({ need: diapers, ageMonths: 2, householdNeed: stillHave, now: NOW })
        .state,
      'still-have',
    );
    const recheck = evaluateNeedForChild({
      need: diapers,
      ageMonths: 2,
      householdNeed: stillHave,
      now: '2027-01-12T12:00:00.000Z',
    });
    assert.equal(recheck.state, 'due');
    assert.equal(recheck.reasonCode, 'already-have-review-due');

    const notNeeded = applyHouseholdNeedDecision(base, 'not-needed', { now: NOW });
    const evaluation = evaluateNeedForChild({
      need: diapers,
      ageMonths: 2,
      householdNeed: notNeeded,
      now: '2027-06-01T12:00:00.000Z',
    });
    assert.equal(evaluation.state, 'not-needed');
    assert.equal(evaluation.isDue, false);
  });

  it('needs outside their stage window are not due', () => {
    const schoolSupplies = getNeedByKey('school-supplies')!;
    assert.equal(
      evaluateNeedForChild({ need: schoolSupplies, ageMonths: 24, now: NOW }).state,
      'not-yet-relevant',
    );
    assert.equal(
      evaluateNeedForChild({ need: diapers, ageMonths: 48, now: NOW }).state,
      'stage-passed',
    );
  });
});

describe('store needs — product matching by needKey only', () => {
  const products: StoreProductRef[] = [
    { productId: 'p-1', needKeys: ['diapers'], sizeOptions: ['1', '2', '3'] },
    { productId: 'p-2', needKeys: ['wipes'] },
    { productId: 'p-3' }, // no declared needKey: never matches
    { productId: 'p-1', needKeys: ['diapers'] }, // duplicate id
    { productId: 'p-4', needKeys: [' Diapers '] },
  ];

  it('matches exact declared needKeys, dedupes, and invents nothing', () => {
    assert.deepEqual(
      matchProductsToNeed('diapers', products).map((product) => product.productId),
      ['p-1', 'p-4'],
    );
    assert.deepEqual(matchProductsToNeed('school-bag', products), []);
    assert.deepEqual(matchProductsToNeed('diapers', []), []);
  });

  it('a bundle with no matching products reports unmatched needs, empty-handed', () => {
    const resolved = resolveStageCheckBundle({ ageMonths: 2, products: [] });
    assert.equal(resolved.reason, 'ok');
    assert.equal(resolved.bundle?.id, 'check-0-3m');
    assert.deepEqual(resolved.matchedNeedKeys, []);
    assert.deepEqual(resolved.unmatchedNeedKeys, [...resolved.bundle!.needKeys]);
    for (const item of resolved.items) {
      assert.equal(item.hasProductMatch, false);
      assert.deepEqual(item.matchedProducts, []);
    }
  });

  it('a partially matched bundle separates matched from unmatched', () => {
    const resolved = resolveStageCheckBundle({ ageMonths: 2, products });
    assert.deepEqual(resolved.matchedNeedKeys, ['diapers', 'wipes']);
    assert.ok(resolved.unmatchedNeedKeys.includes('burp-cloths'));
    const diaperItem = resolved.items.find((item) => item.need.needKey === 'diapers')!;
    assert.deepEqual(
      diaperItem.matchedProducts.map((product) => product.productId),
      ['p-1', 'p-4'],
    );
  });
});

describe('store needs — size confirmation and cart vs purchase', () => {
  const diapers = getNeedByKey('diapers')!;
  const product: StoreProductRef = {
    productId: 'p-1',
    needKeys: ['diapers'],
    sizeOptions: ['1', '2', '3'],
  };
  const record = createHouseholdNeed({
    householdId: HOUSEHOLD,
    childId: 'child-a',
    needKey: 'diapers',
    decision: 'due',
  });

  it('blocks cart add for a size-sensitive need until the size is confirmed', () => {
    const blocked = createAddToCartIntent({
      householdId: HOUSEHOLD,
      childId: 'child-a',
      need: diapers,
      product,
      householdNeed: record,
    });
    assert.deepEqual(blocked, { ok: false, reason: 'size-confirmation-required' });

    const wrongSize = createAddToCartIntent({
      householdId: HOUSEHOLD,
      childId: 'child-a',
      need: diapers,
      product,
      householdNeed: record,
      sizeConfirmation: { confirmed: true, size: '9' },
    });
    assert.deepEqual(wrongSize, { ok: false, reason: 'size-not-available' });
  });

  it('confirmed size (saved or in-flow) allows add-to-cart, which is not a purchase', () => {
    const confirmedRecord = confirmHouseholdNeedSize(record, '2', NOW);
    assert.equal(confirmedRecord.sizeConfirmed, true);
    assert.equal(confirmedRecord.confirmedSize, '2');

    const fromSaved = createAddToCartIntent({
      householdId: HOUSEHOLD,
      childId: 'child-a',
      need: diapers,
      product,
      householdNeed: confirmedRecord,
      quantity: 2,
    });
    assert.equal(fromSaved.ok, true);
    if (fromSaved.ok) {
      assert.equal(fromSaved.intent.action, 'add-to-cart');
      assert.equal(fromSaved.intent.isPurchase, false);
      assert.equal(fromSaved.intent.checkoutRequired, true);
      assert.equal(fromSaved.intent.selectedSize, '2');
      assert.equal(fromSaved.intent.quantity, 2);
      assert.equal('price' in fromSaved.intent, false);
      assert.equal('orderId' in fromSaved.intent, false);
    }

    const fromFlow = assessCartReadiness({
      need: diapers,
      product,
      sizeConfirmation: { confirmed: true, size: '3' },
    });
    assert.deepEqual(fromFlow, { canAddToCart: true, reason: 'ready', selectedSize: '3' });
  });

  it('a product that does not declare the needKey cannot be added for that need', () => {
    const result = createAddToCartIntent({
      householdId: HOUSEHOLD,
      childId: 'child-a',
      need: diapers,
      product: { productId: 'p-9', needKeys: ['wipes'] },
      sizeConfirmation: { confirmed: true, size: '2' },
    });
    assert.deepEqual(result, { ok: false, reason: 'product-need-mismatch' });
  });

  it('non-size needs add without a size, and bad quantities are rejected', () => {
    const wipes = getNeedByKey('wipes')!;
    const ok = createAddToCartIntent({
      householdId: HOUSEHOLD,
      childId: 'child-a',
      need: wipes,
      product: { productId: 'p-2', needKeys: ['wipes'] },
    });
    assert.equal(ok.ok, true);
    if (ok.ok) assert.equal(ok.intent.selectedSize, null);

    const bad = createAddToCartIntent({
      householdId: HOUSEHOLD,
      childId: 'child-a',
      need: wipes,
      product: { productId: 'p-2', needKeys: ['wipes'] },
      quantity: 0,
    });
    assert.deepEqual(bad, { ok: false, reason: 'invalid-quantity' });
  });
});

describe('store needs — two children never mix', () => {
  it("a sibling's decision does not suppress or defer the other child's need", () => {
    const siblingNotNeeded = createHouseholdNeed({
      householdId: HOUSEHOLD,
      childId: 'child-b',
      needKey: 'diapers',
      decision: 'not-needed',
    });
    const siblingDeferred = deferHouseholdNeed(
      createHouseholdNeed({ householdId: HOUSEHOLD, childId: 'child-b', needKey: 'wipes' }),
      '2027-01-01T12:00:00.000Z',
      NOW,
    );
    const records = [siblingNotNeeded, siblingDeferred];

    const dueForA = getDueNeedsForChild({
      householdId: HOUSEHOLD,
      childId: 'child-a',
      ageMonths: 2,
      householdNeeds: records,
      now: NOW,
    }).map((entry) => entry.need.needKey);
    assert.ok(dueForA.includes('diapers'), "child-b 'not-needed' must not hide child-a diapers");
    assert.ok(dueForA.includes('wipes'), "child-b deferral must not defer child-a wipes");

    const dueForB = getDueNeedsForChild({
      householdId: HOUSEHOLD,
      childId: 'child-b',
      ageMonths: 2,
      householdNeeds: records,
      now: NOW,
    }).map((entry) => entry.need.needKey);
    assert.ok(!dueForB.includes('diapers'));
    assert.ok(!dueForB.includes('wipes'));

    assert.deepEqual(
      getHouseholdNeedsForChild(records, HOUSEHOLD, 'child-a'),
      [],
      'child-a sees none of child-b records',
    );
    assert.deepEqual(
      getHouseholdNeedsForChild(records, 'other-household', 'child-b'),
      [],
      'other households are isolated too',
    );
  });

  it('upsert replaces only the same child + need, keeping the sibling record', () => {
    const forA = createHouseholdNeed({
      householdId: HOUSEHOLD,
      childId: 'child-a',
      needKey: 'diapers',
      decision: 'still-have',
    });
    const forB = createHouseholdNeed({
      householdId: HOUSEHOLD,
      childId: 'child-b',
      needKey: 'diapers',
      decision: 'due',
    });
    const updatedA = applyHouseholdNeedDecision(forA, 'due', { now: NOW });
    const records = upsertHouseholdNeed(upsertHouseholdNeed([forA], forB), updatedA);
    assert.equal(records.length, 2);
    assert.equal(records.find((record) => record.childId === 'child-a')?.decision, 'due');
    assert.equal(records.find((record) => record.childId === 'child-b')?.decision, 'due');
    assert.notEqual(forA.id, forB.id);
  });

  it('household-scoped records apply to all children, child records win over them', () => {
    const householdWipes = createHouseholdNeed({
      householdId: HOUSEHOLD,
      scope: 'household',
      needKey: 'wipes',
      decision: 'still-have',
    });
    assert.equal(householdWipes.childId, null);

    const dueForA = getDueNeedsForChild({
      householdId: HOUSEHOLD,
      childId: 'child-a',
      ageMonths: 2,
      householdNeeds: [householdWipes],
      now: NOW,
    }).map((entry) => entry.need.needKey);
    assert.ok(!dueForA.includes('wipes'), 'household still-have covers child-a');

    const childAWipesDue = createHouseholdNeed({
      householdId: HOUSEHOLD,
      childId: 'child-a',
      needKey: 'wipes',
      decision: 'due',
    });
    const dueForAAgain = getDueNeedsForChild({
      householdId: HOUSEHOLD,
      childId: 'child-a',
      ageMonths: 2,
      householdNeeds: [householdWipes, childAWipesDue],
      now: NOW,
    }).map((entry) => entry.need.needKey);
    assert.ok(dueForAAgain.includes('wipes'), 'child-specific decision wins');

    const dueForB = getDueNeedsForChild({
      householdId: HOUSEHOLD,
      childId: 'child-b',
      ageMonths: 2,
      householdNeeds: [householdWipes, childAWipesDue],
      now: NOW,
    }).map((entry) => entry.need.needKey);
    assert.ok(!dueForB.includes('wipes'), 'child-a override does not leak to child-b');
  });

  it('a cart intent cannot borrow a sibling record', () => {
    const diapers = getNeedByKey('diapers')!;
    const siblingRecord = confirmHouseholdNeedSize(
      createHouseholdNeed({
        householdId: HOUSEHOLD,
        childId: 'child-b',
        needKey: 'diapers',
        decision: 'due',
      }),
      '2',
      NOW,
    );
    const result = createAddToCartIntent({
      householdId: HOUSEHOLD,
      childId: 'child-a',
      need: diapers,
      product: { productId: 'p-1', needKeys: ['diapers'], sizeOptions: ['1', '2', '3'] },
      householdNeed: siblingRecord,
    });
    assert.deepEqual(result, { ok: false, reason: 'household-need-mismatch' });
  });
});

describe('store discovery — age / need / size filters', () => {
  const base = {
    name: 'منتج', nameEn: 'Item', kind: 'product' as const, category: 'essentials' as const,
    categoryLabel: 'أساسيات', country: 'ALL' as const, city: 'كل المدن',
    priceEGP: 100, priceSAR: 10, rating: '4.5', isSponsored: false,
    description: 'وصف', emoji: '🧸',
  };
  const diapers = { ...base, id: 1, ageStage: '0-2' as const, needKeys: ['diapers'], variants: ['مقاس 3', 'مقاس 4'], sellerName: 'بائع توضيحي للمعاينة' };
  const shoes = { ...base, id: 2, ageStage: '2-5' as const, needKeys: ['school-shoes'], variants: ['مقاس 26–28'] };
  const unknown = { ...base, id: 3, variants: ['لون تيل'] };
  const allAges = { ...base, id: 4, ageStage: 'all' as const, needKeys: ['not-a-real-need'] };
  const items = [diapers, shoes, unknown, allAges];

  it('age filter uses only the declared stage; unknown never matches a specific age', async () => {
    const { filterStoreDiscoveryItems } = await import('./storeDiscovery');
    const ids = (age: 'all' | '0-2' | '2-5' | '5-8') =>
      filterStoreDiscoveryItems(items, { age, needGroup: 'all', size: 'all' }).map((item) => item.id);
    assert.deepEqual(ids('all'), [1, 2, 3, 4]);
    assert.deepEqual(ids('0-2'), [1, 4]);
    assert.deepEqual(ids('2-5'), [2, 4]);
    assert.deepEqual(ids('5-8'), [4]);
  });

  it('need filter counts only explicit needKeys mapped to a real group', async () => {
    const { availableNeedGroups, filterStoreDiscoveryItems } = await import('./storeDiscovery');
    assert.deepEqual(
      filterStoreDiscoveryItems(items, { age: 'all', needGroup: 'diapering', size: 'all' }).map((item) => item.id),
      [1],
    );
    const groups = availableNeedGroups(items);
    assert.deepEqual(groups.map((group) => group.id).sort(), ['clothing', 'diapering']);
    assert.ok(groups.every((group) => group.count === 1));
  });

  it('size filter and options come only from declared size variants', async () => {
    const { availableSizeOptions, filterStoreDiscoveryItems } = await import('./storeDiscovery');
    assert.deepEqual(
      filterStoreDiscoveryItems(items, { age: 'all', needGroup: 'all', size: 'مقاس 3' }).map((item) => item.id),
      [1],
    );
    assert.deepEqual(
      availableSizeOptions(items).map((option) => option.size).sort(),
      ['مقاس 26–28', 'مقاس 3', 'مقاس 4'],
    );
  });

  it('seller label is illustrative in preview and absent when unnamed', async () => {
    const { storeSellerLabel } = await import('./storeDiscovery');
    assert.equal(storeSellerLabel(diapers, { isDemoCatalog: true, isEn: false }), 'بائع توضيحي للمعاينة');
    assert.equal(
      storeSellerLabel({ ...shoes, sellerName: 'متجر ما' }, { isDemoCatalog: true, isEn: false }),
      'بائع توضيحي: متجر ما',
    );
    assert.equal(storeSellerLabel(shoes, { isDemoCatalog: true, isEn: false }), null);
    assert.equal(
      storeSellerLabel({ ...shoes, sellerName: 'متجر ما' }, { isDemoCatalog: false, isEn: false }),
      'البائع: متجر ما',
    );
  });
});

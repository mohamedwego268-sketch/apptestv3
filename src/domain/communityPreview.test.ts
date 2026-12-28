import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COMMUNITY_CIRCLES,
  circleMatchesPost,
  cleanCommunityPreviewState,
  communityAuthorKey,
  detectUnsafeCommunityText,
} from './communityPreview';

describe('community preview safety', () => {
  it('blocks external links, contact numbers, email and precise locations', () => {
    assert.deepEqual(detectUnsafeCommunityText('شوفوا https://example.com'), ['external-link']);
    assert.deepEqual(detectUnsafeCommunityText('كلموني ٠٥٦٦٢٩٥٢٧٨'), ['phone']);
    assert.ok(detectUnsafeCommunityText('راسلوني a@b.com').includes('email'));
    assert.ok(detectUnsafeCommunityText('العنوان شارع التحرير عمارة ٥').includes('precise-location'));
    assert.deepEqual(detectUnsafeCommunityText('روتين نوم هادي وقصة قبل النوم'), []);
    assert.deepEqual(detectUnsafeCommunityText('بدأنا الروتين يوم 2026-12-20 الساعة 8:30'), []);
  });

  it('cleans persisted preview state with caps and valid circles only', () => {
    const clean = cleanCommunityPreviewState({
      savedPostIds: [501, 501, -1, 'x', 502],
      joinedCircleIds: [COMMUNITY_CIRCLES[0].id, 'nope', COMMUNITY_CIRCLES[0].id],
      mutedAuthorKeys: [' a|a ', 'a|a'],
      reports: [{ id: 'r1', postId: 501, reason: 'privacy' }, { id: 'r2', postId: 0, reason: 'spam' }],
      notifications: [{ id: 'n1', kind: 'post', textAr: 'تم', textEn: 'Done', read: false }],
      profileVisibility: 'hidden',
      showCity: 'yes',
    });
    assert.deepEqual(clean.savedPostIds, [501, 502]);
    assert.deepEqual(clean.joinedCircleIds, [COMMUNITY_CIRCLES[0].id]);
    assert.deepEqual(clean.mutedAuthorKeys, ['a|a']);
    assert.equal(clean.reports.length, 1);
    assert.equal(clean.notifications.length, 1);
    assert.equal(clean.profileVisibility, 'hidden');
    assert.equal(clean.showCity, false);
    assert.deepEqual(cleanCommunityPreviewState(null).savedPostIds, []);
  });

  it('circles filter by topic and age band, author keys are stable', () => {
    const nursery = COMMUNITY_CIRCLES.find((c) => c.id === 'circle-2-5-nursery')!;
    assert.equal(circleMatchesPost(nursery, { topicId: 'nursery', childAgeLabelAr: '3 سنوات', childAgeLabelEn: '3 yrs' }), true);
    assert.equal(circleMatchesPost(nursery, { topicId: 'sleep', childAgeLabelAr: '3 سنوات', childAgeLabelEn: '3 yrs' }), false);
    assert.equal(communityAuthorKey(' ماما ', 'Mom'), 'ماما|mom');
  });
});

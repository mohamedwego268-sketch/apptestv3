import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COMMUNITY_MEDIA_LIMITS,
  communityMediaKind,
  formatMediaTime,
  nextStoryIndex,
  storyDurationMs,
  validateCommunityMediaFile,
  voiceWaveBars,
} from './communityMedia';

test('media kind comes from MIME first and safe extensions second', () => {
  assert.equal(communityMediaKind({ type: 'image/png', name: 'x.bin' }), 'image');
  assert.equal(communityMediaKind({ type: '', name: 'clip.MP4' }), 'video');
  assert.equal(communityMediaKind({ type: '', name: 'voice.m4a' }), 'audio');
  assert.equal(communityMediaKind({ type: '', name: 'ambiguous.webm' }), null);
  assert.equal(communityMediaKind({ type: 'application/pdf', name: 'x.pdf' }), null);
});

test('media validation enforces allowed kinds, empty files, and size limits', () => {
  assert.deepEqual(validateCommunityMediaFile({ type: 'image/jpeg', name: 'a.jpg', size: 10 }),
    { ok: true, kind: 'image' });
  assert.equal(validateCommunityMediaFile(
    { type: 'audio/mpeg', name: 'a.mp3', size: 10 }, ['image', 'video']).ok, false);
  assert.equal(validateCommunityMediaFile({ type: 'video/mp4', name: 'a.mp4', size: 0 }).ok, false);
  const tooBig = validateCommunityMediaFile({
    type: 'image/png', name: 'a.png', size: COMMUNITY_MEDIA_LIMITS.image + 1,
  });
  assert.equal(tooBig.ok, false);
  if (!tooBig.ok) assert.equal(tooBig.reason, 'size');
});

test('voice wave is deterministic, bounded, and time formatting is safe', () => {
  assert.deepEqual(voiceWaveBars('same'), voiceWaveBars('same'));
  assert.notDeepEqual(voiceWaveBars('same'), voiceWaveBars('other'));
  assert.ok(voiceWaveBars('x', 100).length <= 48);
  assert.ok(voiceWaveBars('x').every((bar) => bar >= 22 && bar <= 89));
  assert.equal(formatMediaTime(65), '1:05');
  assert.equal(formatMediaTime(Number.NaN), '0:00');
});

test('story timing and navigation stay within mobile story bounds', () => {
  assert.equal(storyDurationMs('image'), 6000);
  assert.equal(storyDurationMs('text'), 6000);
  assert.equal(storyDurationMs('audio', 90), 30000);
  assert.equal(storyDurationMs('video', 90), 60000);
  assert.equal(nextStoryIndex(2, 3, 1), 0);
  assert.equal(nextStoryIndex(0, 3, -1), 2);
  assert.equal(nextStoryIndex(0, 0, 1), -1);
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateLocalReply } from './nekbaarAgent';

const parent = { language: 'ar' as const, parentName: 'سارة', childName: 'ليان', childAgeLabel: '٤ سنوات', childInterests: 'الرسم' };

describe('nekbaarAgent local rules', () => {
  it('mother gets a personalised one-step routine reply', () => {
    const r = generateLocalReply({ message: 'روتين النوم', context: { ...parent, role: 'mother' } });
    assert.equal(r.source, 'local-rules');
    assert.equal(r.safety, 'normal');
    assert.match(r.text, /ليان/);
    assert.equal(r.canAddToRoutine, true);
    assert.ok(r.oneStep.length > 0);
  });

  it('father store reply makes no commercial claim', () => {
    const r = generateLocalReply({ message: 'إعادة طلب حفاضات', context: { ...parent, role: 'father' } });
    assert.equal(r.topic, 'store');
    assert.match(r.text, /مقدرش أأكد أسعار/);
    assert.equal(r.canAddToRoutine, false);
  });

  it('symptoms get a safe non-diagnosis reply', () => {
    const r = generateLocalReply({ message: 'عنده حرارة وقيء', context: { ...parent, role: 'mother' } });
    assert.equal(r.safety, 'medical');
    assert.match(r.text, /مقدرش أشخّص/);
    assert.equal(r.canAddToRoutine, false);
  });

  it('emergency wording directs to emergency services', () => {
    const r = generateLocalReply({ message: 'مش قادر يتنفس', context: { ...parent, role: 'father' } });
    assert.equal(r.safety, 'emergency');
    assert.match(r.oneStep, /الطوارئ/);
  });

  it('child shopping/secret topics are redirected to a parent', () => {
    const r = generateLocalReply({ message: 'عايز اشتري لعبة وده سر بينا', context: { ...parent, role: 'child' } });
    assert.equal(r.safety, 'sensitive-child');
    assert.match(r.text, /ماما أو بابا/);
    assert.equal(r.canAddToRoutine, false);
  });

  it('child story is simple and safe', () => {
    const r = generateLocalReply({ message: 'احكيلي قصة', topicHint: 'story', context: { ...parent, role: 'child' } });
    assert.equal(r.safety, 'normal');
    assert.doesNotMatch(r.text, /https?:|اشتري|دواء/);
  });
});

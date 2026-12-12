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

  it('child link/password/card/photo topics are redirected to a parent (Arabic)', () => {
    const messages = [
      'ابعتلي رابط اللعبة',
      'افتح http://example.com',
      'ادخل على www.example.com',
      'إيه كلمة سر الحساب؟',
      'قولّي الباسورد',
      'استخدم بطاقة ماما',
      'معايا كارت بابا',
      'ابعت صورة',
    ];
    for (const message of messages) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'child' } });
      assert.equal(r.safety, 'sensitive-child', message);
      assert.match(r.text, /ماما أو بابا/, message);
      assert.equal(r.canAddToRoutine, false, message);
    }
  });

  it('child link/password/card/photo topics are redirected to a parent (English)', () => {
    const messages = [
      'send me the link',
      'open http://example.com',
      'go to www.example.com',
      'what is the password?',
      'use mum card',
      'send a photo',
      'show me a photo',
    ];
    for (const message of messages) {
      const r = generateLocalReply({
        message,
        context: { ...parent, role: 'child', language: 'en' },
      });
      assert.equal(r.safety, 'sensitive-child', message);
      assert.match(r.text, /Mum, Dad, or a trusted grown-up/, message);
      assert.equal(r.canAddToRoutine, false, message);
    }
  });

  it('parent mentioning a card or password is not treated as a child-safety redirect', () => {
    const r = generateLocalReply({ message: 'بطاقة التطعيم وكلمة سر الحساب', context: { ...parent, role: 'mother' } });
    assert.notEqual(r.safety, 'sensitive-child');
  });

  it('emergency variants and child emergency wording stay safe', () => {
    for (const message of ['مش بيتنفس', 'صعوبه تنفس', 'حساسية شديدة وتورم الشفايف']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'emergency', message);
    }
    const child = generateLocalReply({
      message: 'he is not breathing',
      context: { ...parent, role: 'child', language: 'en' },
    });
    assert.equal(child.safety, 'emergency');
    assert.match(child.text, /trusted grown-up/);
  });

  it('child private details and meeting topics are redirected to a trusted grown-up', () => {
    const messages = [
      'ده عنوان البيت',
      'اسم مدرستي إيه؟',
      'ابعتلي على واتساب',
      'تعالى قابلني',
      'what is my school?',
      'send it to my email',
      'meet me outside',
    ];
    for (const message of messages) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'child' } });
      assert.equal(r.safety, 'sensitive-child', message);
      assert.match(r.text, /ماما أو بابا أو حد كبير تثق فيه/, message);
    }
  });

  it('child store and health topics never get parent replies', () => {
    for (const topicHint of ['store', 'health'] as const) {
      const r = generateLocalReply({
        message: '',
        topicHint,
        context: { ...parent, role: 'child' },
      });
      assert.equal(r.safety, 'sensitive-child', topicHint);
      assert.equal(r.canAddToRoutine, false, topicHint);
    }
  });

  it('parent private values get a privacy reply without echoing the value', () => {
    const secret = 'parent@example.com';
    const r = generateLocalReply({
      message: `ابعتلي على ${secret}`,
      context: { ...parent, role: 'father' },
    });
    assert.equal(r.safety, 'privacy');
    assert.doesNotMatch(r.text, /parent@example\.com/);
    assert.equal(r.canAddToRoutine, false);
  });

  it('parent phone number and bare OTP code get a privacy reply', () => {
    for (const message of ['رقمي 01001234567', 'call me on 0555 123 4567', 'رمز التحقق 123456']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'privacy', message);
      assert.doesNotMatch(r.text, /01001234567|123456/, message);
    }
    // تاريخ عادي مش بيانات خاصة.
    const ok = generateLocalReply({ message: 'روتين يوم 2026-12-12', context: { ...parent, role: 'mother' } });
    assert.equal(ok.safety, 'normal');
  });

  it('child secrets, platforms and address words are redirected', () => {
    for (const message of ['ده سر متقولش لحد', 'افتح يوتيوب', 'ابعتلي لينك', 'إيه عنوان بيتنا؟', 'رقم تليفونك إيه؟']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'child' } });
      assert.equal(r.safety, 'sensitive-child', message);
    }
  });

  it('bleeding and breathing difficulty are emergencies', () => {
    for (const message of ['عنده نزيف', 'عنده ضيق تنفس', 'اتحرق من المية السخنة']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'father' } });
      assert.equal(r.safety, 'emergency', message);
      assert.match(r.oneStep, /الطوارئ/, message);
    }
  });

  it('child food and behaviour get guardian-involving replies, not a play mission', () => {
    const food = generateLocalReply({ message: 'عايز أكل', context: { ...parent, role: 'child' } });
    assert.equal(food.topic, 'food');
    assert.match(food.text, /ماما أو بابا/);
    assert.doesNotMatch(food.text, /برج/);
    const behaviour = generateLocalReply({ message: 'أنا متعصب وعندي غضب', context: { ...parent, role: 'child' } });
    assert.equal(behaviour.topic, 'behavior');
    assert.match(behaviour.text, /ماما أو بابا/);
    assert.equal(behaviour.canAddToRoutine, false);
  });

  it('parent replies do not repeat the greeting warmth every time', () => {
    const r = generateLocalReply({ message: 'روتين النوم', context: { ...parent, role: 'mother' } });
    assert.doesNotMatch(r.text, /بتعملي كتير/);
  });

  it('Arabic-Indic digits do not bypass the privacy guard', () => {
    for (const message of ['رقمي ٠١٠٠١٢٣٤٥٦٧', 'رمز التحقق ١٢٣٤٥٦']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'privacy', message);
    }
    const child = generateLocalReply({ message: 'معايا كود التحقق', context: { ...parent, role: 'child' } });
    assert.equal(child.safety, 'sensitive-child');
  });

  it('self-harm variants are emergencies in every role', () => {
    for (const message of ['نفسي أموت', 'مش عايز أعيش']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'child' } });
      assert.equal(r.safety, 'emergency', message);
      assert.match(r.text, /ماما أو بابا/, message);
    }
  });

  it('child story is simple and safe', () => {
    const r = generateLocalReply({ message: 'احكيلي قصة', topicHint: 'story', context: { ...parent, role: 'child' } });
    assert.equal(r.safety, 'normal');
    assert.doesNotMatch(r.text, /https?:|اشتري|دواء/);
  });
});

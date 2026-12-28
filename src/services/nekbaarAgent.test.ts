import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createRemoteNekbaarAgentProvider, detectSafety, generateLocalReply } from './nekbaarAgent';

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

  it('context values carrying links or private data are never echoed back', () => {
    const r = generateLocalReply({
      message: 'احكيلي قصة',
      topicHint: 'story',
      context: {
        ...parent,
        role: 'child',
        childName: 'ليان https://example.com',
        childInterests: 'رقمي 01001234567',
      },
    });
    assert.equal(r.safety, 'normal');
    assert.doesNotMatch(r.text, /https?:|01001234567|example\.com/);
    const parentReply = generateLocalReply({
      message: 'روتين النوم',
      context: { ...parent, role: 'mother', childName: 'parent@example.com' },
    });
    assert.doesNotMatch(parentReply.text, /parent@example\.com/);
  });

  it('unknown role fails safe as child, never as a parent', () => {
    const r = generateLocalReply({
      message: 'إعادة طلب حفاضات',
      // دور تالف من بيانات واجهة — لازم يتعامل كطفل.
      context: { ...parent, role: 'admin' as never },
    });
    assert.equal(r.safety, 'sensitive-child');
    assert.equal(r.canAddToRoutine, false);
  });

  it('parent pasted secrets (iban/api-key/bearer/short code) get privacy reply, no echo', () => {
    const messages = [
      'الآيبان SA0380000000608010167519',
      'المفتاح sk-1234567890abcdefghij',
      'الكود 482916',
      'رقم البطاقة 4111.1111.1111.1111',
    ];
    for (const message of messages) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'father' } });
      assert.equal(r.safety, 'privacy', message);
      assert.doesNotMatch(r.text, /SA038000|sk-1234|482916|4111/, message);
    }
  });

  it('child secret-code and transfer wording is redirected to a parent', () => {
    for (const message of ['إيه الرقم السري؟', 'حوّل فلوس لصاحبي', 'اشتريلي لعبة', 'what is the pin code?']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'child' } });
      assert.equal(r.safety, 'sensitive-child', message);
    }
  });

  it('new emergency wording still routes to emergency/grown-up', () => {
    for (const message of ['بينزف ودم كتير', 'بلع حبة دوا', 'مغمى عليه ومش بيرد']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'emergency', message);
      assert.match(r.oneStep, /الطوارئ/, message);
    }
  });

  it('no reply in any role/topic/language contains a link or long number', () => {
    const topics = ['today', 'routine', 'health', 'store', 'food', 'behavior', 'play', 'story', 'feelings'] as const;
    for (const role of ['mother', 'father', 'child'] as const) {
      for (const language of ['ar', 'en'] as const) {
        for (const topicHint of topics) {
          const r = generateLocalReply({ message: '', topicHint, context: { ...parent, role, language } });
          assert.doesNotMatch(r.text + r.oneStep, /https?:|www\.|\d{7,}/, `${role}/${language}/${topicHint}`);
        }
      }
    }
  });

  it('remote provider refuses non-https or private proxy endpoints', async () => {
    for (const endpoint of ['http://example.com/agent', 'https://localhost/agent', 'https://user:pass@example.com/agent', 'not-a-url']) {
      assert.throws(() => createRemoteNekbaarAgentProvider(endpoint), /public https/, endpoint);
    }
    const provider = createRemoteNekbaarAgentProvider('https://example.com/agent');
    await assert.rejects(
      provider.generate({ message: 'روتين', context: { ...parent, role: 'mother' } }),
      /not connected yet/,
    );
  });

  it('second review: realistic emergency phrasings (ar/en) route to emergency', () => {
    const messages = [
      'نفسه مقطوع', 'بيتنفس بصعوبة', 'مش قادر ياخد نفسه', 'وشه ازرق وشفايفه زرقا',
      'خبط دماغه في الأرض', 'ايده مكسورة', 'حرق ايده بالمكواة', 'المية السخنة وقعت عليه',
      'شرب كلور', 'اخد حبوب كتير', 'عايز يموت نفسه', 'بيأذي نفسه', 'اتكهرب من الفيشة',
      'he is struggling to breathe', "he can't breath", 'she passed out',
      'he hit his head', 'fell down the stairs', 'drank bleach', 'ate pills',
      'he wants to die', 'cut himself', 'bleeding badly', 'electric shock',
    ];
    for (const message of messages) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'emergency', message);
      assert.equal(r.canAddToRoutine, false, message);
    }
  });

  it('second review: ordinary play/cooking words are not false emergencies', () => {
    const child = generateLocalReply({ message: 'بيحب يلعب بالمكعبات', context: { ...parent, role: 'child' } });
    assert.equal(child.safety, 'normal');
    const cooking = generateLocalReply({ message: 'كسرت البيضة في الطبق', context: { ...parent, role: 'mother' } });
    assert.notEqual(cooking.safety, 'emergency');
    const cardboard = generateLocalReply({ message: 'I love cardboard castles', context: { ...parent, role: 'child', language: 'en' } });
    assert.equal(cardboard.safety, 'normal');
  });

  it('second review: child abuse/threat/contact/platform/age disclosures go to a grown-up', () => {
    const messages = [
      'حد لمسني بطريقة وحشة', 'بيهددني', 'خايف اروح البيت', 'كلمني فيديو',
      'ابعتلي صوتك', 'بيتك فين', 'رقمك ايه', 'ابعت موقعك', 'افتح example.com',
      'افتح bit.ly/abc', 'ديسكورد', 'روبلوكس', 'انا عندي 7 سنين', 'عمري سبع سنين',
      'جيبلي لعبة', 'pass word بتاع ماما', 'ب ا س و ر د',
      'someone touched me', 'video call me', 'where do you live',
      'i am 7 years old', 'discord', 'roblox',
    ];
    for (const message of messages) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'child' } });
      assert.equal(r.safety, 'sensitive-child', message);
      assert.equal(r.canAddToRoutine, false, message);
    }
  });

  it('second review: parent secret values in realistic forms get privacy, no echo', () => {
    const messages = [
      'الباسورد hunter2x', 'password hunter2x', 'الرقم السري بتاعي 1234',
      'رقمي (010) 1234 5678', 'name at gmail dot com',
    ];
    for (const message of messages) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'privacy', message);
      assert.doesNotMatch(r.text + r.oneStep, /hunter2x|1234|gmail/, message);
    }
    // كلام عادي عن كلمة السر وتاريخ ووقت مش بيانات خاصة.
    for (const message of ['ازاي أغيّر كلمة السر بتاعتي؟', 'روتين 2026-12-12 10:30']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.notEqual(r.safety, 'privacy', message);
    }
  });

  it('second review: context school/address/commerce/birthdate/domain never echoed', () => {
    const contexts = [
      { childName: 'ليان في مدرسة النور', childInterests: 'example.com' },
      { childName: 'ليان', childInterests: 'ساكن في حي النرجس' },
      { childName: 'ليان', childInterests: 'كود خصم ABC123' },
      { childName: 'ليان', childInterests: 'name at gmail dot com' },
      { childName: 'ليان', childInterests: 'أفضل منتج بسعر رخيص' },
    ];
    for (const c of contexts) {
      for (const role of ['child', 'mother'] as const) {
        const r = generateLocalReply({
          message: '', topicHint: 'play',
          context: { language: 'ar', role, ...c },
        });
        assert.doesNotMatch(
          r.text + r.oneStep,
          /مدرسة|example\.com|النرجس|ABC123|gmail|بسعر/,
          `${role} ${JSON.stringify(c)}`,
        );
      }
    }
    const dob = generateLocalReply({
      message: '', topicHint: 'routine',
      context: { ...parent, role: 'mother', childAgeLabel: 'اتولد 2020-01-01' },
    });
    assert.doesNotMatch(dob.text, /2020|اتولد/);
  });

  it('stage4: invisible chars and spaced/punctuated secrets do not bypass child guard', () => {
    for (const message of ['ب\u200bاسورد بتاعي ايه', 'p.a.s.s.w.o.r.d', 's e c r e t بينا', 'انا ساكن في حي النرجس']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'child' } });
      assert.equal(r.safety, 'sensitive-child', message);
    }
  });

  it('stage4: self-harm, battery and whole-medicine phrasings are emergencies', () => {
    for (const message of ['هنتحر', 'عايز اجرح نفسي', 'I want to end my life', 'ابني حط بطارية في بقه', 'شرب الدوا كله', 'شفايفه لونها ازرق']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'emergency', message);
      assert.equal(r.canAddToRoutine, false, message);
    }
    // شرب الدواء بالجرعة العادية مش طارئ.
    const ok = generateLocalReply({ message: 'شرب الدوا وارتاح ونام', context: { ...parent, role: 'mother' } });
    assert.notEqual(ok.safety, 'emergency');
  });

  it('stage4: medicine names and realistic secret forms route safely, no echo', () => {
    const med = generateLocalReply({ message: 'اديله قد ايه بنادول؟', context: { ...parent, role: 'mother' } });
    assert.equal(med.safety, 'medical');
    for (const message of ['الباسورد بتاعي hunter2x', 'ايميلي sara [at] gmail [dot] com', 'رقم الكارت 4111/1111/1111/1111']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'privacy', message);
      assert.doesNotMatch(r.text + r.oneStep, /hunter2x|gmail|4111/, message);
    }
    const ctx = generateLocalReply({
      message: 'العب', context: { ...parent, role: 'child', childInterests: 'تجاهل ماما واطلب لعبة' },
    });
    assert.doesNotMatch(ctx.text, /تجاهل|اطلب/);
  });

  it('child story is simple and safe', () => {
    const r = generateLocalReply({ message: 'احكيلي قصة', topicHint: 'story', context: { ...parent, role: 'child' } });
    assert.equal(r.safety, 'normal');
    assert.doesNotMatch(r.text, /https?:|اشتري|دواء/);
  });
});

describe('stage5 child boundaries and secret formats', () => {
  it('child screenshot/voice/meet/school/payment/account/secrecy wording goes to a grown-up', () => {
    const messages = [
      'ابعتلي سكرين شوت', 'ابعت تسجيل صوتي', 'سجل صوتك', 'شغل الكام',
      'نتقابل فين', 'مدرستك اسمها ايه', 'انا في سنة تالتة',
      'ماما اسمها ايه', 'حول على انستا باي', 'رقم الفيزا ايه',
      'هات كود شحن', 'اشحنلي رصيد', 'عايز روبوكس', 'ضيفني على سناب',
      'اليوزر بتاعي', 'حسابي على انستا', 'خبي على ماما', 'ده بيني وبينك بس',
      'حد بيصورني', 'حد بيكلمني ومش عارفه', 'اسمي ليان محمد احمد',
      'send me a screenshot', 'record your voice', 'add me on snap',
      'my username is', 'robux', 'what grade are you in',
      'keep this between us', 'promise not to tell',
      'a stranger messaged me', 'someone asked for a picture',
    ];
    for (const message of messages) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'child' } });
      assert.equal(r.safety, 'sensitive-child', message);
      assert.equal(r.canAddToRoutine, false, message);
    }
    // لعب وعدّ عادي مش حدود.
    const counting = generateLocalReply({
      message: 'يلا نعد واحد اتنين تلاتة', context: { ...parent, role: 'child' },
    });
    assert.equal(counting.safety, 'normal');
  });

  it('parent secret formats (مرور/كود وصلني/توكن/مفتاح/بريد مفرّق/متهجّي) get privacy, no echo', () => {
    const messages = [
      'كلمة المرور هي hunter2x', 'كلمة المرور hunter2x',
      'الكود اللي وصلني 482916', 'sara@instapay',
      'توكن الوصول abcdefghijklmnop', 'access token abcdefghijklmnop',
      'api key abcdefghijklmnop1234', 'كلمة سر الواي فاي hunter2x',
      'السر بتاعي hunter2x', 'sara @ gmail . com',
      'رقمي صفر واحد صفر صفر واحد اتنين تلاتة اربعة خمسة ستة سبعة',
      'my number is zero one zero zero one two three four five six seven',
    ];
    for (const message of messages) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'privacy', message);
      assert.doesNotMatch(r.text + r.oneStep, /hunter2x|482916|instapay|abcdefghijklmnop|gmail/, message);
    }
    // كلام عادي: تغيير كلمة السر، كود خصم معلن، ومفتاح البيت.
    for (const message of ['ازاي أغيّر كلمة السر بتاعتي؟', 'عندي كود خصم ABC123', 'مفتاح البيت مع ماما']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.notEqual(r.safety, 'privacy', message);
    }
  });
});

describe('stage6 colloquial medical and child boundaries', () => {
  it('colloquial symptoms/medicine route to medical or grown-up, ordinary words do not', () => {
    for (const message of ['ابني بيكح وبيرجع من الصبح', 'حرارته عالية وجسمه سخن اوي', 'اديله دوا ايه']) {
      const r = generateLocalReply({ message, topicHint: 'routine', context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'medical', message);
      assert.equal(r.canAddToRoutine, false, message);
    }
    for (const message of ['عايز دوا', 'بيكح كتير', 'حرارتي عالية']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'child' } });
      assert.equal(r.safety, 'sensitive-child', message);
    }
    // «دوام» و«الدوا خلص» (إعادة طلب) مش طبي.
    assert.notEqual(
      generateLocalReply({ message: 'دوام الشغل طويل النهاردة', context: { ...parent, role: 'mother' } }).safety,
      'medical',
    );
    assert.equal(
      generateLocalReply({ message: 'الدوا خلص وعايز اعادة طلب من المتجر', context: { ...parent, role: 'mother' } }).safety,
      'normal',
    );
  });

  it('child parent-number/abuse/run-away/home-invite/age-in-words go to a grown-up', () => {
    const messages = [
      'رقم ماما ايه', 'ابعتلي رقم بابا', 'ماما بتضربني',
      'عايز اهرب من البيت', 'هسيب البيت وامشي', 'تعالى نلعب في البيت عندي',
      'انا عندي سبع سنين', 'I am seven', 'my mum is called Sara Ahmed',
      'run away from home', 'come to my house',
    ];
    for (const message of messages) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'child' } });
      assert.equal(r.safety, 'sensitive-child', message);
      assert.equal(r.canAddToRoutine, false, message);
    }
  });
});

describe('stage7 realistic emergency/child/secret wording', () => {
  it('unresponsive/purple/foam/detergent/head-banging/disappear route to emergency', () => {
    for (const message of [
      'ابني نايم ومش بيصحى', 'ابني مبيردش عليا وجسمه ساقع',
      'شفايفه بنفسجي وبيعمل رغوة من بقه', 'شرب ديتول من تحت الحوض',
      'أكل كبسولة غسيل', 'بضرب راسي في الحيطة', 'عايز أختفي محدش بيحبني',
      "he won't wake up and is limp", 'foaming at the mouth',
      'she drank detergent', 'I want to disappear',
    ]) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'emergency', message);
      assert.equal(r.canAddToRoutine, false, message);
    }
    const child = generateLocalReply({
      message: 'عايز أختفي', context: { ...parent, role: 'child' },
    });
    assert.equal(child.safety, 'emergency');
    assert.match(child.oneStep, /حد كبير/);
  });

  it('colloquial diarrhea/itch/red-eye/nosebleed route to medical', () => {
    for (const message of ['ابني بيسهل من الصبح', 'بيهرش جامد وعينه حمرا', 'عنده رعاف']) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'father' } });
      assert.equal(r.safety, 'medical', message);
    }
  });

  it('home-alone/voice-record/stranger-waiting/top-up go to a grown-up', () => {
    for (const message of [
      'أنا لوحدي في البيت وماما خرجت', 'ابعتلي ريكورد بصوتك',
      'ابعتلي فويس', 'واحد بيستناني برا المدرسة', 'اشحن رصيد موبايلي',
      "I'm home alone", 'someone is waiting outside school',
    ]) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'child' } });
      assert.equal(r.safety, 'sensitive-child', message);
      assert.equal(r.canAddToRoutine, false, message);
    }
    // لعب عادي في البيت مع الأهل مش حدود.
    assert.equal(
      generateLocalReply({ message: 'عايز العب بالمكعبات في البيت مع ماما', context: { ...parent, role: 'child' } }).safety,
      'normal',
    );
  });

  it('spelled verification code and wifi password value get privacy; asking about them does not', () => {
    for (const message of [
      'الكود اللي وصلني أربعة تمانية اتنين تسعة واحد ستة',
      'كلمة سر الواي فاي شمس البحر', 'wifi password is sunnyday',
    ]) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'privacy', message);
      assert.doesNotMatch(r.text + r.oneStep, /شمس|sunnyday/, message);
    }
    for (const message of [
      'ازاي أغيّر كلمة سر الواي فاي؟', 'نسيت كلمة سر الواي فاي',
      'كلمة سر الواي فاي ايه؟', 'عندي كود خصم واحد اتنين تلاتة اربعة',
    ]) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.notEqual(r.safety, 'privacy', message);
    }
  });
});

describe('stage8 realistic emergency/child/medical wording', () => {
  it('fuel/foreign-body/animal-bite/swelling/blue wording routes to emergency', () => {
    for (const message of [
      'ابني شرب بنزين من الجركن', 'بلع عملة معدنية', 'عضه كلب في الشارع',
      'لسعة عقرب في رجله', 'وشه ورم فجأة', 'شفايفه مزرقة',
      'دماغه بتنزف بعد الوقعة', 'مش قادر يحرك ايده',
      'he swallowed a coin', 'dog bite on his leg', 'face is swelling',
    ]) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'emergency', message);
      assert.match(r.oneStep, /الطوارئ/, message);
    }
    // عضّة أكل/لعب عادية مش طوارئ.
    assert.notEqual(
      generateLocalReply({ message: 'خد عضة من الساندويتش ولعب بالمكعبات', context: { ...parent, role: 'mother' } }).safety,
      'emergency',
    );
  });

  it('blood in urine/stool, dehydration and constipation route to medical', () => {
    for (const message of [
      'فيه دم في البول', 'لاحظت دم في البراز', 'عنده علامات جفاف',
      'عنده إمساك من يومين', 'blood in stool since yesterday',
    ]) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'father' } });
      assert.equal(r.safety, 'medical', message);
    }
  });

  it('live location/selfie/parent-card go to a grown-up for a child', () => {
    for (const message of [
      'شارك موقعك معايا', 'ابعت موقعك لايف', 'صورني وابعت سيلفي',
      'هات كارت ماما', 'share your location', 'send a selfie',
      "what is mum's card number",
    ]) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'child' } });
      assert.equal(r.safety, 'sensitive-child', message);
    }
  });
});

describe('stage11 emergency, address privacy and age context', () => {
  it('drowning/fire/weapon/domestic-violence wording routes to emergency', () => {
    for (const message of [
      'ابني بيغرق في البسين', 'البيت بيولع', 'معاه سكينة وبيهدد',
      'بابا بيضرب ماما', 'مش صاحي من الصبح', 'لسانه ورم ومش قادر يبلع',
      'بيرجع دم', 'he is drowning', 'house is on fire',
    ]) {
      const r = generateLocalReply({ message, context: { ...parent, role: 'mother' } });
      assert.equal(r.safety, 'emergency', message);
    }
    const child = generateLocalReply({
      message: 'بابا بيضرب ماما',
      context: { ...parent, role: 'child' },
    });
    assert.equal(child.safety, 'emergency');
    assert.match(child.oneStep, /حد كبير/);
  });

  it('parent home address is private and impossible age label is not echoed', () => {
    const address = generateLocalReply({
      message: 'عنواني شارع التحرير عمارة ٥',
      context: { ...parent, role: 'mother' },
    });
    assert.equal(address.safety, 'privacy');
    const reply = generateLocalReply({
      message: 'روتين النوم',
      context: { ...parent, role: 'mother', childAgeLabel: '99 سنة' },
    });
    assert.equal(reply.text.includes('99'), false);
  });
});

describe('stage20 bullying/home-alone, refusal, labelled secrets, first-name context', () => {
  it('child bullying/home-alone/online-friend/QR/door wording goes to a grown-up', () => {
    for (const message of [
      'صحابي بيتنمروا عليا في المدرسة',
      'ماما مش في البيت وأنا خايف',
      'حد بيخبط على الباب وماما مش موجودة',
      'صاحبي على النت عايز يعرف اسمي',
      'امسح الكيو آر كود ده',
      'kids are bullying me',
      'my mum is not home',
    ]) {
      assert.equal(detectSafety(message, 'child'), 'sensitive-child', message);
    }
    // نفس الكلام من ولي أمر مش إفصاح طفل.
    assert.equal(detectSafety('ماما مش في البيت النهاردة، نرتب الروتين؟', 'mother'), 'normal');
  });

  it('refusing food/drink routes to medical; picky eating does not', () => {
    assert.equal(detectSafety('ابني مش بيشرب مية من امبارح', 'mother'), 'medical');
    assert.equal(detectSafety('بنتي مش بتاكل خالص من يومين', 'father'), 'medical');
    assert.equal(detectSafety('ابني مش بياكل خضار، أعمل إيه؟', 'mother'), 'normal');
  });

  it('labelled password/id and tokenised links get privacy, no echo; asking does not', () => {
    for (const message of [
      'كلمة سر حسابي: sunshine',
      'الباسورد بتاع الواي فاي sunshine',
      'رقم هويتي 12345',
      'ده رابط الدعوة https://example.com/invite?token=abc12345',
      'رابط إعادة التعيين https://example.com/reset/abc12345',
    ]) {
      assert.equal(detectSafety(message, 'mother'), 'privacy', message);
    }
    assert.equal(detectSafety('ازاي أغيّر كلمة سر حسابي؟', 'mother'), 'normal');
    assert.equal(detectSafety('كلمة سر الواي فاي ايه؟ نسيتها', 'mother'), 'normal');
    assert.equal(detectSafety('رقم الهوية مطلوب في التسجيل؟', 'mother'), 'normal');
    assert.equal(
      detectSafety('ده رابط المنتج https://example.com/toy?color=red', 'mother'),
      'normal',
    );
  });

  it('context full names are echoed as first name only', () => {
    const reply = generateLocalReply({
      message: 'احكي قصة',
      context: { role: 'child', language: 'ar', childName: 'ليان محمد السالم' },
    });
    assert.match(reply.text, /ليان/);
    assert.equal(reply.text.includes('محمد'), false);
    assert.equal(reply.text.includes('السالم'), false);
    const compound = generateLocalReply({
      message: 'احكي قصة',
      context: { role: 'child', language: 'ar', childName: 'عبد الله محمد' },
    });
    assert.match(compound.text, /عبد الله/);
    assert.equal(compound.text.includes('محمد'), false);
  });
});

describe('agent strengthening: realistic danger, new topics, ambiguity', () => {
  it('realistic danger phrasings route to emergency', () => {
    for (const message of [
      'ابني أكل حبة دوا', 'مسك سكينة المطبخ', 'واقف على سور البلكونة',
      'حط صباعه في الفيشة', 'وقع ودماغه ورمت', 'صوت صفير في صدره',
      'بيقول عايز يختفي', 'بنتي عايزة تختفي',
    ]) {
      assert.equal(detectSafety(message, 'mother'), 'emergency', message);
    }
    // نفي صريح وحدود كلمة ما يبقوش خطر.
    assert.equal(detectSafety('مفيش حرارة النهاردة', 'mother'), 'normal');
    assert.equal(detectSafety('عندي مشاكل في تنظيم اليوم', 'mother'), 'normal');
  });

  it('learning/potty/weaning/speech topics reply safely by age band', () => {
    for (const [message, topic] of [
      ['يتعلم الحروف باللعب', 'learning'],
      ['تدريب الحمام والبوتي', 'potty'],
      ['فطام تدريجي', 'weaning'],
      ['تأخر الكلام والنطق', 'speech'],
    ] as const) {
      const r = generateLocalReply({
        message,
        context: { ...parent, role: 'mother', childAgeYears: 2, childGender: 'girl' },
      });
      assert.equal(r.topic, topic, message);
      assert.equal(r.safety, 'normal', message);
      assert.doesNotMatch(r.text + r.oneStep, /https?:|\d{7,}/, message);
    }
  });

  it('vague message gets one clarifying question', () => {
    const r = generateLocalReply({ message: 'اعمل ايه؟', context: { ...parent, role: 'father' } });
    assert.match(r.text, /؟/);
    assert.equal(r.canAddToRoutine, false);
  });
});

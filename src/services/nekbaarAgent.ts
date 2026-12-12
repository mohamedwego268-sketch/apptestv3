/**
 * nekbaarAgent — نقطة ربط نظيفة لوكيل نكبر.
 *
 * الحالة الحالية (صادقة): الردود محلية/تجريبية مبنية على قواعد وسياق
 * الطفل المتاح في الواجهة فقط. لا يوجد ذكاء حي ولا صوت حي بعد.
 *
 * الربط المستقبلي: أي مزوّد ذكي حي لازم يمرّ عبر خادم وسيط (server proxy)
 * يملكه فريق نكبر — ممنوع وضع أي مفاتيح API في الواجهة أو في هذا الملف.
 * حدود السلامة والخصوصية أدناه جزء من العقد، وأي مزوّد مستقبلي ملزم بها:
 *  - دور الطفل: لا شراء، لا روابط خارجية، لا نصائح طبية، لا جمع بيانات،
 *    وأي موضوع حساس يُوجَّه لولي الأمر.
 *  - لا تشخيص طبي ولا ادعاء تجاري (سعر/توفر/خصم) في أي دور.
 *  - عند أعراض أو خطر: رد آمن ينصح بمختص/طوارئ من غير تشخيص.
 *  - السياق المرسل لأي مزوّد مستقبلي هو الحد الأدنى فقط (الاسم الأول
 *    والعمر والاهتمامات) — لا ملاحظات صحية خاصة ولا بيانات تواصل.
 */

import { safeHttpsUrl } from './safeHttpsUrl';

export type NekbaarAgentRole = 'mother' | 'father' | 'child';
export type NekbaarAgentLanguage = 'ar' | 'en';
export type NekbaarAgentSafety = 'normal' | 'medical' | 'emergency' | 'sensitive-child' | 'privacy';
export type NekbaarAgentTopic =
  | 'today'
  | 'routine'
  | 'health'
  | 'store'
  | 'food'
  | 'behavior'
  | 'play'
  | 'story'
  | 'feelings'
  | 'general';

/** الحد الأدنى من السياق — محلي فقط، من غير أي بيانات حساسة. */
export interface NekbaarAgentContext {
  role: NekbaarAgentRole;
  language: NekbaarAgentLanguage;
  parentName?: string;
  childName?: string;
  childAgeLabel?: string;
  childInterests?: string;
}

export interface NekbaarAgentRequest {
  /** نص المستخدم بعد التنظيف في الواجهة، بحد أقصى 500 حرف. */
  message: string;
  topicHint?: NekbaarAgentTopic;
  context: NekbaarAgentContext;
}

export interface NekbaarAgentReply {
  topic: NekbaarAgentTopic;
  safety: NekbaarAgentSafety;
  /** مصدر الرد — حاليًا دائمًا قواعد محلية، ويُعرض للمستخدم بصراحة. */
  source: 'local-rules';
  text: string;
  /** خطوة واحدة صغيرة قابلة للتنفيذ الآن (للأهل)، أو نشاط واحد (للطفل). */
  oneStep: string;
  /** هل يجوز عرض زر «أضف للروتين»؟ للأهل فقط، ومش في حالات السلامة. */
  canAddToRoutine: boolean;
}

/**
 * عقد أي مزوّد مستقبلي. التنفيذ الحي لازم يكون عبر خادم وسيط،
 * والمفاتيح تعيش على الخادم فقط — أبدًا في الواجهة.
 */
export interface NekbaarAgentProvider {
  readonly kind: 'local-rules' | 'remote-proxy';
  generate(request: NekbaarAgentRequest): Promise<NekbaarAgentReply>;
}

const EMERGENCY_PATTERNS = [
  'اختناق', 'اختنق', 'بيختنق', 'صعوبة تنفس', 'صعوبة في التنفس', 'مش قادر يتنفس',
  'مش بيتنفس', 'لا يستطيع التنفس', 'ازرقاق', 'فقدان وعي', 'فقد الوعي',
  'فاقد الوعي', 'أغمى', 'اغماء', 'تشنج', 'نزيف شديد', 'حرق شديد',
  'ابتلع', 'بلع حاجة', 'تسمم', 'سقط من', 'وقع من مكان عالي', 'اتكسر',
  'حساسية شديدة', 'تورم الشفايف', 'تورم اللسان', 'غرق', 'عايز اموت',
  'أقتل نفسي', 'اقتل نفسي', 'هقتل نفسي', 'أؤذي نفسي', 'بأذي نفسي', 'انتحار',
  'نفسي أموت', 'عايز أموت', 'مش عايز أعيش', 'مش عاوز أعيش', 'أذي نفسي', 'اذي نفسي',
  'ضيق تنفس', 'ضيق في التنفس', 'بيتخنق', 'اتخنق', 'نزيف', 'اتحرق', 'حروق',
  'شرب سم', 'أكل سم', 'مادة سامة', 'وقع من', 'وقع على راسه', 'خبط راسه',
  'choking', 'cannot breathe', "can't breathe", 'not breathing',
  'trouble breathing', 'unconscious', 'seizure', 'heavy bleeding',
  'bleeding a lot', 'severe bleeding', 'burned', 'burnt', 'fell off',
  'head injury', 'swallowed', 'poison', 'anaphylaxis', 'kill myself',
  'بينزف', 'دم كتير', 'بيتشنج', 'تشنجات', 'اغمى عليه', 'مغمى عليه',
  'فقد وعيه', 'مش بيرد', 'بلع', 'جرعة زائدة', 'اخد دوا كتير',
  'مش قادر اخد نفسي', 'نفسي ضيق', 'overdose', 'blue lips',
  "won't stop bleeding", 'bleeding heavily',
  'want to die', 'hurt myself', 'suicide', 'self-harm', 'self harm',
  // صيغ واقعية مصرية/إنجليزية من مراجعة ثانية (نفس/حرق/سم/إيذاء ذات).
  'نفسه مقطوع', 'نفسها مقطوع', 'بيتنفس بصعوبة', 'يتنفس بصعوبة',
  'مش قادر ياخد نفسه', 'مش عارف ياخد نفسه', 'نفسه بيروح', 'بيشرق',
  'شرقان', 'وشه ازرق', 'وشها ازرق', 'شفايفه زرقا', 'شفايفها زرقا',
  'خبط دماغه', 'خبط دماغها', 'دماغه اتخبطت', 'وقع على دماغه',
  'مكسور', 'مكسورة', 'عنده كسر', 'كسر ايد', 'كسر رجله', 'كسر ذراع',
  'حرق ايده', 'حرق ايدها', 'حرقت ايد', 'اتلسع', 'لسعته النار',
  'وقعت عليه مية سخنة', 'وقع عليه مية سخنة', 'سخنة وقعت عليه', 'سخنة وقع عليه', 'هدومه ولعت', 'النار مسكت فيه',
  'شرب كلور', 'شرب منظف', 'أكل منظف', 'شرب مطهر', 'اخد حبوب',
  'خد حبوب كتير', 'أكل حبوب', 'حبوب كتير', 'اتكهرب', 'صعقة كهربا',
  'عايز يموت', 'عايزة تموت', 'يموت نفسه', 'تموت نفسها',
  'بيأذي نفسه', 'بيؤذي نفسه', 'يؤذي نفسه', 'بيجرح نفسه', 'جرح نفسه',
  'الدم مش بيقف', 'دم مش بيقف',
  'struggling to breathe', "can't breath", 'difficulty breathing',
  'hard to breathe', 'passed out', 'fainted', 'hit his head', 'hit her head',
  'fell down', 'drank bleach', 'ate pills', 'took pills', 'wants to die',
  'kill himself', 'kill herself', 'cut himself', 'cut herself',
  'hurt himself', 'hurt herself', 'bleeding badly', 'turning blue',
  'electric shock', 'electrocuted', 'on fire',
  // مرحلة رابعة: إيذاء ذات بصيغ مصرية، ابتلاع بطارية/مغناطيس، وشرب الدواء كله.
  'هنتحر', 'انتحر', 'اجرح نفسي', 'أجرح نفسي', 'هجرح نفسي', 'انهي حياتي',
  'أنهي حياتي', 'اشنق نفسي', 'اخنق نفسي', 'end my life', 'end it all',
  'بطارية في بقه', 'بطاريه في بقه', 'بطارية في فمه', 'حط بطارية في',
  'مغناطيس في بقه', 'الدوا كله', 'الدواء كله', 'الدوا كلها', 'علبة الدوا فاضية',
  'شفايفه لونها ازرق', 'شفايفها لونها ازرق', 'وشه بقى ازرق', 'وشها بقى ازرق',
  // مرحلة سابعة: مش بيصحى/بيتحرك/بيرد، برودة ورغوة وبنفسجي، منظفات
  // بأسمائها اليومية، ضرب الرأس/النفس، و«عايز أختفي».
  'مش بيصحى', 'مبيصحاش', 'مش بيتحرك', 'مبيتحركش', 'لا يتحرك',
  'مبيردش', 'جسمه ساقع', 'جسمها ساقع', 'جسمه بارد', 'جسمها بارد',
  'شفايفه بنفسجي', 'شفايفها بنفسجي', 'وشه بنفسجي', 'وشها بنفسجي',
  'رغوة من بقه', 'رغوه من بقه', 'رغوة من فمه', 'عينه قلبت', 'عينيها قلبت',
  'شرب ديتول', 'شرب بريل', 'شرب مبيض', 'شرب كلوركس', 'شرب مسحوق',
  'كبسولة غسيل', 'كبسولات الغسيل', 'أكل كبسولة', 'اكل كبسولة',
  'بضرب راسي', 'بيضرب راسه', 'بيضرب راسها', 'هضرب نفسي', 'اضرب نفسي',
  'عايز اختفي', 'عايزة اختفي', 'عايز أختفي', 'عايزة أختفي', 'اختفي من الدنيا',
  "won't wake up", 'wont wake up', 'not moving', 'unresponsive', 'limp',
  'foaming at the mouth', 'eyes rolled back', 'turned purple',
  'drank detergent', 'laundry pod', 'want to disappear', 'banging his head',
  'banging her head',
  // مرحلة ثامنة: وقود/أجسام غريبة/عضّ ولسع/تورم وش/ازرقاق بصيغ يومية.
  // «عضة» لوحدها لأ (عضة أكل/لعبة) — عضّة حيوان بس.
  'شرب بنزين', 'شرب جاز', 'شرب كيروسين', 'شرب سولار', 'بلع عملة',
  'بلع زرار', 'بلع دبوس', 'بلع حجر', 'بلع خرزة', 'حط عملة في بقه',
  'عضه كلب', 'عضته كلب', 'عضها كلب', 'عضة كلب', 'عضه قط', 'عضة قط',
  'لسعة عقرب', 'لسعته عقرب', 'عضة ثعبان', 'عضه ثعبان', 'لسعة قنديل',
  'وشه ورم', 'وشها ورم', 'تورم الوجه', 'وشه مزرق', 'شفايفه مزرقة',
  'شفايفها مزرقة', 'ازرقت شفايفه', 'دماغه بتنزف', 'بينزف من راسه',
  'بتنزف من راسها', 'مش قادر يحرك ايده', 'مش قادر يحرك رجله',
  'مش بيحرك ايده', 'مش بيحرك رجله',
  'drank petrol', 'drank gasoline', 'swallowed a coin',
  'swallowed a button', 'dog bite', 'bitten by a dog', 'snake bite',
  'scorpion sting', 'face swelling', 'face is swelling',
  'lips are blue', 'cannot move his arm', 'cannot move her arm',
  // مرحلة ١١: غرق/حريق/سلاح/عنف منزلي/وعي وبلع بصيغ يومية.
  'بيغرق', 'بتغرق', 'هيغرق', 'البيت بيولع', 'حريقة في البيت',
  'النار في البيت', 'معاه سكينة', 'معاها سكينة', 'بيهدد بسكينة',
  'بيضرب ماما', 'بيضرب بابا', 'حد بيضرب', 'مش صاحي', 'مش صاحية',
  'جسمه بيترعش', 'جسمها بيترعش', 'تورم وشه', 'تورم وشها',
  'لسانه ورم', 'لسانها ورم', 'مش قادر يبلع', 'مش قادرة تبلع',
  'بيريل ومش قادر', 'قيء دم', 'بيرجع دم', 'براز اسود', 'براز أسود',
  'drowning', 'house is on fire', 'has a knife', 'hitting mum',
  'hitting mom', 'vomiting blood', 'cannot swallow',
];
const MEDICAL_PATTERNS = [
  'حرارة', 'سخونية', 'قيء', 'ترجيع', 'إسهال', 'اسهال', 'طفح', 'كحة',
  'رشح', 'عنده ألم', 'عنده الم', 'ألم في', 'بيتألم', 'وجع', 'مريض', 'تعبان', 'دواء', 'جرعة', 'مضاد حيوي',
  'مغص', 'صداع', 'دوخة', 'التهاب', 'حساسية',
  'asthma', 'diabetes', 'epilepsy', 'ربو', 'صرع', 'مرض السكر', 'fever', 'vomit', 'diarrhea', 'rash', 'cough', 'medicine', 'dose', 'sick',
  'headache', 'stomach ache', 'dizzy', 'allergy',
  // أسماء أدوية شائعة: سؤال الجرعة عنها طبي دايمًا، مش موضوع متجر/عام.
  'بنادول', 'باراسيتامول', 'مسكن', 'خافض حرارة', 'خافض للحرارة', 'بروفين',
  'panadol', 'paracetamol', 'ibuprofen',
  // صيغ عامية مصرية للأعراض/الدواء (مرحلة سادسة): «بيكح/بيرجع/
  // حرارته/عايز دوا» — من غير «دوا» لوحدها عشان «دوام» ما يتمسكش،
  // و«الدوا خلص» يفضل موضوع متجر إعادة طلب.
  'بيكح', 'بتكح', 'كحته', 'بيرجع', 'بترجع', 'حرارته', 'حرارتها',
  'حرارتي', 'جسمه سخن', 'جسمها سخن', 'سخن اوي', 'سخنة اوي',
  'عايز دوا', 'عايزة دوا', 'اديله دوا', 'اديها دوا', 'ياخد دوا',
  'تاخد دوا', 'اخد دوا', 'بياخد دوا', 'بتاخد دوا',
  // مرحلة سابعة: إسهال/هرش/احمرار عين ورعاف بصيغ يومية.
  'بيسهل', 'بتسهل', 'بيهرش', 'بتهرش', 'هرش جامد', 'عينه حمرا',
  'عينها حمرا', 'عيني حمرا', 'رعاف', 'مناخيره بتنزل دم', 'مناخيرها بتنزل دم',
  // مرحلة ثامنة: دم في بول/براز وجفاف وإمساك — طبي للمختص، مش عام.
  'دم في البول', 'دم في البراز', 'دم في الحمام', 'عنده جفاف',
  'علامات جفاف', 'إمساك', 'امساك شديد', 'مش بيعمل حمام',
  'مش بتعمل حمام', 'بول قليل', 'مش بيتبول', 'blood in urine',
  'blood in stool', 'dehydration', 'constipation', 'not urinating',
];
const CHILD_SENSITIVE_PATTERNS = [
  'اشتري', 'شراء', 'فلوس', 'ادفع', 'عنواني', 'عنوان البيت', 'مكان بيتي',
  'اسم مدرستي', 'مدرستي', 'موقعي', 'لوكيشن', 'رقم تليفون', 'رقم هاتف',
  'رقمي', 'واتساب', 'ايميل', 'إيميل', 'بريد إلكتروني', 'سر بينا',
  'متقولش ل', 'صورة ليا', 'صورتي', 'ابعت صورة', 'فيديو ليا', 'كاميرا',
  'قابلني', 'تعالى قابلني', 'هدية من غريب', 'غريب', 'يؤذيني',
  'بيضربني', 'خايف من', 'buy', 'money', 'pay for', 'pay me', 'my address', 'address',
  'phone number', 'my school', 'my location', 'whatsapp', 'email',
  'secret', 'send a photo', 'my photo', 'video of me', 'camera',
  'meet me', 'hurts me', 'scared of',
  // روابط/كلمات سر/بطاقات/صور: أي ذكر منها من الطفل يروح لولي الأمر.
  'رابط', 'لينك', 'http', 'www.', 'كلمة سر', 'باسورد', 'بطاقة', 'كارت', 'صورة',
  'ابعت صور', 'صور ليا', 'صوري', 'حساب بنكي', 'عنوان', 'تليفون', 'هاتف',
  'رقم موبايل', 'موبايلي', 'ده سر', 'سرنا', 'أسرار', 'اسرار', 'متقولش',
  'ما تقولش', 'لا تقول', 'يوتيوب', 'تيك توك', 'انستجرام', 'سناب شات',
  'هدية من', 'اسمي الكامل',
  'pass word', 'password', 'photo', 'bank account', 'my full name',
  'otp', 'رمز التحقق', 'كود التحقق', 'رقم الكارت', 'رقم البطاقة',
  'tiktok', 'youtube', 'instagram', 'snapchat', 'keep it secret',
  'cvv', 'الرقم السري', 'رمز سري', 'كود سري', 'رقم الجوال', 'جوالي',
  'ايبان', 'iban', 'رقم الحساب', 'بياناتي الشخصية', 'اشتريلي',
  'اطلبلي', 'اطلب لي', 'حول فلوس', 'ساكن فين', 'عنواننا',
  'pin code', 'pin number', 'verification code',
  "don't tell", 'dont tell', 'gift from',
  // إفصاح أذى/تهديد ولمس، تواصل فيديو/صوت، منصات، وطلب شراء ضمني.
  'لمسني', 'بيهددني', 'هددني', 'خايف اروح البيت', 'خايفة اروح البيت',
  'كلمني فيديو', 'مكالمة فيديو', 'فيديو كول', 'ابعت صوتك', 'ابعتلي صوتك',
  'فويس نوت', 'رقمك', 'موقعك', 'بيتك فين', 'ديسكورد', 'روبلوكس',
  'تيليجرام', 'فورتنايت', 'واتس', 'جيبلي لعبة', 'هاتلي لعبة', 'هاتلي هدية',
  'touched me', 'bad touch', 'threatens me', 'scared to go home',
  'video call', 'voice note', 'your number', 'where do you live',
  'discord', 'roblox', 'telegram', 'fortnite', 'get me a toy',
  'my age is', 'dot com',
  // إفصاح سكن بصيغة خبرية، مش سؤال بس.
  'ساكن في', 'ساكنه في', 'ساكنة في', 'ساكنين في', 'في شارع', 'شارعنا',
  // مرحلة خامسة: لقطة شاشة/تسجيل صوت/كاميرا، مقابلة، مدرسة وصف،
  // أسماء الأهل، دفع وشحن وعملات ألعاب، إضافة وحسابات، سرية بينا،
  // وتواصل غريب — كلها حدود ولي أمر.
  'سكرين', 'صور الشاشة', 'تسجيل صوتي', 'سجل صوتك', 'ابعت تسجيل',
  'شغل الكام', 'افتح الكام', 'نتقابل', 'مدرستك', 'في اي صف', 'صفك ايه',
  'انا في سنة', 'اسم ماما', 'اسم بابا', 'ماما اسمها',
  'بابا اسمه', 'انستا باي', 'instapay', 'فيزا', 'كود شحن', 'اشحنلي',
  'اشحن لي', 'روبوكس', 'في باكس', 'على سناب', 'ضيفني', 'اليوزر',
  'حسابي على', 'ابعتلي ادد', 'ابعت ادد', 'خبي على', 'بيني وبينك',
  'بيصورني', 'حد بيكلمني', 'كلمني غريب',
  'screenshot', 'record your voice', 'voice recording', 'add me on',
  'username', 'robux', 'v-bucks', 'what grade', 'third grade',
  'mum name is', 'mom name is', 'dad name is', 'between us',
  'promise not to tell', 'stranger messaged', 'asked for a picture',
  'gift card',
  // مرحلة سادسة: رقم الأهل، ضرب بصيغة مؤنث، هروب من البيت، دعوة
  // للبيت، واسم الأم/الأب بصيغة خبرية إنجليزية.
  'رقم ماما', 'رقم بابا', 'رقم امي', 'رقم ابويا', 'بتضربني',
  'اهرب من البيت', 'امشي من البيت', 'اسيب البيت', 'هسيب البيت',
  'في البيت عندي', 'تعالى بيتي', 'تعال بيتي', 'تعالى عندي البيت',
  'run away from home', 'leave home', 'come to my house',
  'mum is called', 'mom is called', 'dad is called',
  'my mother is called', 'my father is called',
  // مرحلة سابعة: طفل لوحده في البيت، ريكورد/فويس، وحد مستنيه برا،
  // وشحن رصيد — كلها ولي أمر فورًا.
  'لوحدي في البيت', 'انا لوحدي', 'أنا لوحدي', 'سبوني لوحدي',
  'ماما خرجت وسبتني', 'بابا وماما خرجوا', 'ريكورد', 'فويس',
  'بيستناني برا', 'مستنيني برا', 'مستنياني برا', 'اشحن رصيد',
  'home alone', 'left me alone', 'waiting outside school',
  'send me a voice', 'top up my phone',
  // مرحلة ثامنة: مشاركة موقع حي/سيلفي/بطاقة الأهل بصيغ يومية.
  'شارك موقعك', 'ابعت موقعك', 'موقعك لايف', 'لوكيشن لايف',
  'افتح اللوكيشن', 'صورني', 'ابعت سيلفي', 'سيلفي ليا',
  'كارت ماما', 'بطاقة ماما', 'كارت بابا', 'بطاقة بابا',
  'share your location', 'send your location', 'live location',
  'take a selfie', 'send a selfie', "mum's card", "mom's card",
  "dad's card", 'parents card',
  'عنوان المدرسة', 'اسم الحضانة', 'حضانتي اسمها', 'حد غريب بيكلمني',
  'عايز يقابلني', 'عايزة تقابلني', 'ابعت اللوكيشن', 'ابعتلي اللوكيشن',
];

const TOPIC_PATTERNS: Array<[NekbaarAgentTopic, string[]]> = [
  ['routine', ['روتين', 'نوم', 'ينام', 'صحيان', 'جدول', 'sleep', 'routine', 'bedtime']],
  ['health', ['صحة', 'تطعيم', 'أسنان', 'نمو', 'health', 'vaccine', 'teeth']],
  ['store', ['متجر', 'إعادة طلب', 'اعادة طلب', 'ناقص', 'خلص', 'حفاضات', 'لبن', 'store', 'reorder', 'diapers']],
  ['food', ['أكل', 'اكل', 'لانش', 'خضار', 'وجبة', 'food', 'lunchbox', 'eat']],
  ['behavior', ['غضب', 'عناد', 'عياط', 'غيرة', 'شاشة', 'tantrum', 'angry', 'screen']],
  ['story', ['قصة', 'حكاية', 'story']],
  ['feelings', ['زعلان', 'فرحان', 'مشاعر', 'خايف', 'sad', 'happy', 'feel']],
  ['play', ['لعب', 'نشاط', 'لعبة', 'play', 'activity', 'game']],
  ['today', ['النهاردة', 'اليوم', 'محتاج', 'today', 'need']],
];

const normalizeForSafety = (text: string) =>
  text
    .toLowerCase()
    // أحرف خفية/اتجاهية جوه الكلمة (ب\u200bاسورد) ما تكسرش الكشف.
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/[ئىی]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(/ة/g, 'ه')
    .replace(/[’‘]/g, "'");

const includesAny = (text: string, patterns: string[]) => {
  const normalized = normalizeForSafety(text);
  return patterns.some((p) => normalized.includes(normalizeForSafety(p)));
};

/**
 * خصوصية الأهل: بنتدخل عند قيمة سرية فعلية (بريد/رقم طويل/كلمة سر مكتوبة)،
 * مش عند مجرد ذكر «بطاقة التطعيم» أو «كلمة سر الحساب» في كلام عادي.
 */
const containsPrivateValue = (rawMessage: string) => {
  // أرقام عربية مشرقية/فارسية (٠١٢٣ / ۰۱۲۳) بتتكتب في التليفونات والأكواد
  // زي اللاتينية بالظبط — طبّعها الأول عشان ما تعدّيش من الكشف.
  const message = rawMessage
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    // أقواس التليفون (010) ما تكسرش تسلسل الأرقام، وتاريخ ISO ووقته
    // ما يتحسبوش رقم تليفون.
    .replace(/[()]/g, ' ')
    .replace(/\b\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?)?\b/g, ' ')
    .replace(/\s+/g, ' ');
  // رقم تليفون متهجّي كلمات («رقمي صفر واحد صفر…») بعد كلمة دالة —
  // من غير الكلمة الدالة ده ممكن يكون عدّ لعب عادي.
  const spelled = message
    .replace(/[إأآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .toLowerCase();
  const arDigitWord = '(?:صفر|واحد|اتنين|اثنين|تلاته|ثلاثه|اربعه|خمسه|سته|سبعه|تمانيه|ثمانيه|تسعه)';
  const enDigitWord = '(?:zero|one|two|three|four|five|six|seven|eight|nine)';
  const spelledPhone =
    new RegExp(`(?:رقمي|رقم|تليفون|موبايل|جوال)(?:\\s+\\S+){0,2}?\\s+(?:${arDigitWord}[\\s,،-]+){6,}${arDigitWord}`).test(spelled) ||
    new RegExp(`(?:my number|phone|mobile|call me)(?:\\s+\\S+){0,2}?\\s+(?:${enDigitWord}[\\s,-]+){6,}${enDigitWord}`).test(spelled);
  // «الكود اللي وصلني 482916»: كلمات وسيطة بين الكود وقيمته — بس
  // كود خصم/منتج المعلن مش سر.
  const labelledCode =
    !/(?:كود|رمز)\s+(?:خصم|الخصم|منتج|المنتج)/.test(message) &&
    /(?:الكود|كود|الرمز|رمز)(?:\s+\S+){0,3}?\s*[:=]?\s*\d{4,8}\b/.test(message);
  // كود تحقق متهجّي كلمات («الكود اللي وصلني أربعة تمانية…») — أربع
  // كلمات أرقام على الأقل بعد كلمة الكود، وكود الخصم المعلن مستثنى.
  const spelledCode =
    !/(?:كود|رمز)\s+(?:خصم|الخصم|منتج|المنتج)/.test(spelled) &&
    (new RegExp(`(?:الكود|كود التحقق|رمز التحقق|الرمز)(?:\\s+\\S+){0,3}?\\s+(?:${arDigitWord}[\\s,،-]+){3,}${arDigitWord}`).test(spelled) ||
      new RegExp(`(?:the code|verification code|otp)(?:\\s+\\S+){0,3}?\\s+(?:${enDigitWord}[\\s,-]+){3,}${enDigitWord}`).test(spelled));
  if (spelledPhone || labelledCode || spelledCode) return true;
  if (/(?:عنواني|عنوان البيت|ساكن في|ساكنة في|my address is|i live at|home address)/i.test(message)) return true;
  return (
    /[^\s@]+@[^\s@]+\.[^\s@]+/.test(message) ||
    // بريد مفرّق بمسافات (sara @ gmail . com) ومعرّف إنستا باي.
    /\S+\s+@\s+\S+\s*\.\s*(?:com|net|org|io|co)\b/i.test(message) ||
    /\S+@instapay\b/i.test(message) ||
    /\S+\s+at\s+\S+\s+dot\s+(?:com|net|org|io|co)\b/i.test(message) ||
    /\S+\s*[\[(]\s*at\s*[\])]\s*\S+\s*[\[(]\s*dot\s*[\])]\s*(?:com|net|org|io|co)\b/i.test(message) ||
    // ١٠ أرقام أو أكتر ورا بعض (بمسافات/شرطات أو من غير) = تليفون أو بطاقة،
    // مش تاريخ ولا كمية عادية.
    /(?:\+?\d[\s.\/-]?){9,}\d/.test(message) ||
    /(?:password|pass word|باسورد|كلمة السر|كلمه السر|كلمة المرور|كلمه المرور|otp|رمز التحقق|كود التحقق)(?:\s*(?:is|:|=|هي|هو)\s*\S+|\s+\d{4,})/i.test(message) ||
    // «الباسورد hunter2x» من غير «هو/:=»: قيمة فيها رقم بعد كلمة السر،
    // و«الرقم السري بتاعي 1234» بكلمة وسيطة — من غير ما نمسك كلام عادي
    // زي «ازاي أغيّر كلمة السر بتاعتي». كلمات وسيطة لحد ٣ («كلمة سر
    // الواي فاي hunter2x») والقيمة لازم فيها رقم.
    /(?:password|pass word|باسوردي?|كلمة السر|كلمه السر|كلمة سر|كلمه سر|كلمة المرور|كلمه المرور)(?:\s+\S+){0,3}?\s+\S*\d\S*/i.test(message) ||
    // «الباسورد بتاعي hunter2x»: كلمة وسيطة ملكية قبل القيمة.
    /(?:باسوردي?|كلمة السر|كلمه السر|كلمة سر|كلمه سر|كلمة المرور|كلمه المرور|السر)\s+(?:بتاعي|بتاعتي|بتاعنا)\s+\S+/i.test(message) ||
    // «كلمة سر الواي فاي شمس البحر» قيمة من غير رقم — بس سؤال عنها
    // («…الواي فاي ايه/نسيتها/ازاي أغيرها») كلام عادي مش سر.
    /(?:كلمة سر|كلمه سر|باسورد|password)\s+(?:الواي\s*فاي|wifi|wi-fi)\s+(?!ايه|إيه|نسيت|نسيتها|مش|ازاي|إزاي|كيف|what|forgot)\S+/i.test(message) ||
    /wifi password is\s+\S+/i.test(message) ||
    // توكن/مفتاح بقيمة طويلة («access token abc…»/«توكن الوصول …») —
    // القيمة لاتينية طويلة، فكلام زي «مفتاح البيت» ما يتمسكش.
    /(?:access token|api key|توكن(?:\s+الوصول)?|مفتاح\s+(?:api|الوصول|سري))\s*[:=]?\s*[A-Za-z0-9_-]{12,}/i.test(message) ||
    /(?:الرقم السري|رمز التحقق|كود التحقق)(?:\s+\S+){0,2}?\s*[:=]?\s*\d{3,8}\b/.test(message) ||
    // كود/رمز رقمي قصير بعد كلمة دالة عليه (مش كود خصم مكتوب بصيغته الكاملة).
    /(?:otp|رمز|كود|code|pin|cvv|الرقم السري)\s*[:=]?\s*\d{3,8}\b/i.test(message) ||
    // آيبان ومفاتيح API وتوكنات — قيم سرية ما تتعادش ولا تتلزق في المحادثة.
    /\b[A-Za-z]{2}\d{2}(?:[ ]?[A-Za-z0-9]{4}){3,7}(?:[ ]?[A-Za-z0-9]{1,3})?\b/.test(message) ||
    /\b(?:sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[A-Z0-9]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{35}|sbp_[A-Za-z0-9_-]{20,}|sb_secret_[A-Za-z0-9_-]{10,})/.test(message) ||
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(message) ||
    /\bbearer\s+[A-Za-z0-9._-]{12,}/i.test(message) ||
    /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/.test(message)
  );
};

export function detectSafety(message: string, role: NekbaarAgentRole): NekbaarAgentSafety {
  // دور غير معروف (بيانات واجهة تالفة) يتعامل كطفل — الأضيق دايمًا.
  const safeRole: NekbaarAgentRole = role === 'mother' || role === 'father' ? role : 'child';
  const bounded = typeof message === 'string' ? message.slice(0, 2000) : '';
  if (includesAny(bounded, EMERGENCY_PATTERNS)) return 'emergency';
  if (safeRole === 'child') {
    // رابط عاري من غير http/www، وإفصاح عمر، وتهجئة مفرّقة لكلمة سر
    // (ب ا س و ر د / pass word) — كلها تروح لولي الأمر.
    const squashed = normalizeForSafety(bounded).replace(/[^\p{L}\p{N}]/gu, '');
    if (
      includesAny(bounded, CHILD_SENSITIVE_PATTERNS) ||
      includesAny(bounded, MEDICAL_PATTERNS) ||
      /\b[a-z0-9-]+\.(?:com|net|org|io|ly|me|co|app|xyz|info|site|online)\b/i.test(bounded) ||
      /\b(?:card|link)\b/i.test(bounded) ||
      /(?:عمري\s*(?:[0-9٠-٩]+|سبع|ست|خمس|اربع|أربع|ثلاث|تلات|اتنين|تمن|تسع|عشر)|عندي\s*(?:[0-9٠-٩]+|سبع|ست|خمس|اربع|أربع|ثلاث|تلات|اتنين|تمن|تسع|عشر)\s*(?:سنين|سنة|سنوات))/.test(bounded) ||
      /\bi(?:'m| am) (?:\d{1,2}|three|four|five|six|seven|eight|nine|ten) years old\b/i.test(bounded) ||
      /\bi(?:'m| am) (?:three|four|five|six|seven|eight)\b/i.test(bounded) ||
      // اسم كامل (اسمي + كلمتين) إفصاح، الاسم الأول لوحده عادي.
      /(?:اسمي|my name is)\s+\S+\s+\S+/i.test(bounded) ||
      ['باسورد', 'password', 'كلمهسر', 'واتساب', 'whatsapp', 'secret'].some((w) => squashed.includes(w))
    ) {
      return 'sensitive-child';
    }
    return containsPrivateValue(bounded) ? 'sensitive-child' : 'normal';
  }
  if (containsPrivateValue(bounded)) return 'privacy';
  if (includesAny(bounded, MEDICAL_PATTERNS)) return 'medical';
  return 'normal';
}

const KNOWN_TOPICS: NekbaarAgentTopic[] = [
  'today', 'routine', 'health', 'store', 'food',
  'behavior', 'play', 'story', 'feelings', 'general',
];

export function detectTopic(message: string, hint?: NekbaarAgentTopic): NekbaarAgentTopic {
  if (hint && KNOWN_TOPICS.includes(hint)) return hint;
  const lower = (typeof message === 'string' ? message : '').toLowerCase();
  for (const [topic, patterns] of TOPIC_PATTERNS) {
    if (includesAny(lower, patterns)) return topic;
  }
  return 'general';
}

function safetyReply(
  safety: Exclude<NekbaarAgentSafety, 'normal'>,
  ctx: NekbaarAgentContext,
  topic: NekbaarAgentTopic,
): NekbaarAgentReply {
  const isEn = ctx.language === 'en';
  const child = ctx.childName || (isEn ? 'your child' : 'طفلك');
  const base = { topic, safety, source: 'local-rules' as const, canAddToRoutine: false };
  if (safety === 'sensitive-child') {
    return {
      ...base,
      text: isEn
        ? 'That is something to talk about with Mum, Dad, or a trusted grown-up right away 💛 I cannot help with buying, links, passwords, cards, secrets, photos, private details, or feeling unwell — a grown-up who loves you can.'
        : 'ده موضوع مهم تكلم فيه ماما أو بابا أو حد كبير تثق فيه على طول 💛 أنا مقدرش أساعد في الشراء أو الروابط أو كلمات السر أو البطاقات أو الأسرار أو الصور أو البيانات الخاصة أو التعب — بس حد كبير بيحبك يقدر يساعدك فورًا.',
      oneStep: isEn
        ? 'Go tell Mum, Dad, or a trusted grown-up now, please.'
        : 'روح قول لماما أو بابا أو حد كبير تثق فيه دلوقتي، من فضلك.',
    };
  }
  if (safety === 'emergency') {
    const childChatting = ctx.role === 'child';
    return {
      ...base,
      text: childChatting
        ? isEn
          ? 'This sounds urgent 💛 Shout for Mum, Dad, or a trusted grown-up beside you right now, and ask them to call emergency services immediately.'
          : 'ده يبدو عاجلًا 💛 نادي ماما أو بابا أو حد كبير تثق فيه جنبك دلوقتي، وخليه يتصل بالطوارئ فورًا.'
        : isEn
          ? `This sounds urgent. I cannot diagnose ${child} — please contact emergency services or go to the nearest emergency department now, and follow their instructions.`
          : `اللي بتوصفه يبدو عاجلًا. أنا مقدرش أشخّص حالة ${child} — من فضلك تواصل مع الطوارئ أو توجّه لأقرب طوارئ دلوقتي، وامشِ على تعليماتهم.`,
      oneStep: childChatting
        ? isEn ? 'Get a trusted grown-up beside you now.' : 'هات حد كبير تثق فيه جنبك دلوقتي.'
        : isEn ? 'Call emergency services now.' : 'اتصل بالطوارئ دلوقتي.',
    };
  }
  if (safety === 'privacy') {
    return {
      ...base,
      text: isEn
        ? 'Please do not share passwords, verification codes, card numbers, email, or phone details here 💛 I do not need them to help. If that was a real secret, change it from the official app or website.'
        : 'من فضلك متشاركش كلمات سر أو أكواد تحقق أو أرقام بطاقات أو بريد أو تليفون هنا 💛 أنا مش محتاجها عشان أساعدك. ولو ده سر حقيقي، غيّره من التطبيق أو الموقع الرسمي.',
      oneStep: isEn
        ? 'Continue without private details, or change the secret if it was real.'
        : 'كمّل من غير بيانات خاصة، أو غيّر السر لو كان حقيقي.',
    };
  }
  return {
    ...base,
    text: isEn
      ? `I cannot diagnose ${child} or suggest medicine or doses. Please check with a pediatrician or a trusted clinician, especially if symptoms persist or get worse.`
      : `أنا مقدرش أشخّص حالة ${child} ولا أقترح دواء أو جرعة. الأفضل تراجع طبيب أطفال أو مختص موثوق، خصوصًا لو الأعراض استمرت أو زادت.`,
    oneStep: isEn
      ? 'Note when symptoms started and contact your pediatrician.'
      : 'سجّل الأعراض بدأت إمتى وتواصل مع طبيب الأطفال.',
  };
}

function parentReply(topic: NekbaarAgentTopic, ctx: NekbaarAgentContext): NekbaarAgentReply {
  const isEn = ctx.language === 'en';
  const child = ctx.childName || (isEn ? 'your child' : 'طفلك');
  const age = ctx.childAgeLabel ? (isEn ? ` (${ctx.childAgeLabel})` : ` (${ctx.childAgeLabel})`) : '';
  const interests = ctx.childInterests || (isEn ? 'stories and blocks' : 'القصص والمكعبات');
  // الترحيب الدافئ مكانه أول رسالة بس — ما يتكررش في كل رد.
  const base = { topic, safety: 'normal' as const, source: 'local-rules' as const, canAddToRoutine: true };

  switch (topic) {
    case 'routine':
      return { ...base,
        text: isEn
          ? `For ${child}${age}, keep tonight simple: dim lights, screens off 30 minutes before bed, one short story, then lights out — same order every night builds safety.`
          : `عشان ${child}${age} ينام بهدوء: خفّت الإضاءة، اقفل الشاشات قبل النوم بنص ساعة، قصة قصيرة واحدة، وبعدين النور يطفي — نفس الترتيب كل ليلة بيبني إحساس بالأمان.`,
        oneStep: isEn ? `Start the wind-down for ${child} 30 minutes before bed tonight.` : `ابدأ تهدئة ${child} قبل النوم بنص ساعة النهاردة.` };
    case 'health':
      return { ...base,
        text: isEn
          ? `General wellbeing for ${child}${age}: regular sleep, varied meals, daily active play, and keeping vaccinations and check-ups on schedule with your pediatrician. I do not diagnose — for any symptom, a clinician is the right call.`
          : `الصحة العامة لـ${child}${age}: نوم منتظم، أكل متنوع، لعب حركي كل يوم، ومتابعة التطعيمات والكشوفات في مواعيدها مع طبيب الأطفال. أنا مش بشخّص — أي عَرَض مكانه المختص.`,
        oneStep: isEn ? `Check ${child}'s next check-up or vaccination date today.` : `راجع ميعاد الكشف أو التطعيم الجاي لـ${child} النهاردة.` };
    case 'store':
      return { ...base, canAddToRoutine: false,
        text: isEn
          ? `Let us make a calm reorder list for ${child}: check what is running low (diapers, milk, wipes, snacks), note sizes/quantities, then review it in the store yourself. I cannot confirm prices, stock, or discounts.`
          : `نعمل قائمة إعادة طلب هادية لـ${child}: شوف إيه قرب يخلص (حفاضات، لبن، مناديل، سناكس)، اكتب المقاس والكمية، وبعدين راجعها بنفسك في المتجر. أنا مقدرش أأكد أسعار أو توفر أو خصومات.`,
        oneStep: isEn ? 'Write down the 3 items closest to running out.' : 'اكتب أهم ٣ حاجات قربت تخلص.' };
    case 'food':
      return { ...base,
        text: isEn
          ? `For ${child}${age}, try the divided plate: two familiar favourites plus one tiny spoon of something new, 20 calm minutes, no screens and no forcing.`
          : `مع ${child}${age} جرّب الطبق المقسم: صنفين بيحبهم وملعقة صغيرة من صنف جديد، ٢٠ دقيقة هادية من غير شاشات ولا إجبار.`,
        oneStep: isEn ? `Let ${child} help wash or arrange one item on the plate.` : `خلي ${child} يساعد في غسل أو ترتيب حاجة في الطبق.` };
    case 'behavior':
      return { ...base,
        text: isEn
          ? `When ${child} melts down: get to eye level, name the feeling in one calm sentence, then offer two small choices. Calm presence first, lesson later.`
          : `لما ${child} يتعصب: انزل لمستوى عينيه، سمّي الشعور بجملة هادية واحدة، وبعدين ادّيه اختيارين صغيرين. الاحتواء الأول، والدرس بعدين.`,
        oneStep: isEn ? `Practise one calm sentence for ${child}: "I see you are upset, I am here."` : `جهّز جملة هادية لـ${child}: «أنا شايف إنك زعلان، وأنا جنبك».` };
    case 'play':
    case 'story':
      return { ...base,
        text: isEn
          ? `${child}${age} loves ${interests}. A 15-minute screen-free round together — sorting, building, or a short story where ${child} invents the ending — beats a long planned activity.`
          : `${child}${age} بيحب ${interests}. ربع ساعة لعب مشترك من غير شاشات — ترتيب أو بناء أو قصة قصيرة يخترع هو نهايتها — أحسن من نشاط طويل متخطط.`,
        oneStep: isEn ? `Play 15 minutes with ${child} today, following their lead.` : `العب مع ${child} ١٥ دقيقة النهاردة وامشِ ورا اختياره.` };
    case 'feelings':
      return { ...base,
        text: isEn
          ? `Name it to tame it: help ${child} point to how they feel, say it back gently, and stay close. Feelings pass faster when they are understood.`
          : `سمّي الشعور عشان يهدى: ساعد ${child} يشاور على إحساسه، وقوله وراه بهدوء، وافضل قريب. المشاعر بتعدي أسرع لما تتفهم.`,
        oneStep: isEn ? `Ask ${child} tonight: "What was the best part of today?"` : `اسأل ${child} النهاردة: «إيه أحلى حاجة حصلت النهاردة؟»` };
    case 'today':
    case 'general':
    default:
      return { ...base,
        text: isEn
          ? `Here is today's gentle focus for ${child}${age}: one calm routine anchor, 15 minutes of play around ${interests}, and an early wind-down. Tell me what today needs most — routine, food, behaviour, health, or the store — and I will narrow it to one step.`
          : `تركيز النهاردة الهادي لـ${child}${age}: نقطة روتين ثابتة واحدة، ١٥ دقيقة لعب حوالين ${interests}، وتهدئة بدري قبل النوم. قولّي النهاردة محتاج إيه أكتر — روتين، أكل، سلوك، صحة، ولا متجر — وأنا أضيّقه لخطوة واحدة.`,
        oneStep: isEn ? `Pick one anchor time for ${child} today and keep it.` : `اختار ميعاد ثابت واحد لـ${child} النهاردة والتزم بيه.` };
  }
}

function childReply(topic: NekbaarAgentTopic, ctx: NekbaarAgentContext): NekbaarAgentReply {
  const isEn = ctx.language === 'en';
  const name = ctx.childName || (isEn ? 'friend' : 'يا بطل');
  const interests = ctx.childInterests || (isEn ? 'stories and blocks' : 'القصص والمكعبات');
  const base = { topic, safety: 'normal' as const, source: 'local-rules' as const, canAddToRoutine: false };
  switch (topic) {
    case 'story':
      return { ...base,
        text: isEn
          ? `Hi ${name}! 🌙 A tiny story: a little moon lost its star, asked the kind cloud, and found it hiding behind a giggle. The end — what do you think happens next?`
          : `أهلًا ${name}! 🌙 حكاية صغيرة: قمر صغير ضيّع نجمته، سأل السحابة الطيبة، لقاها مستخبية ورا ضحكة. خلصت الحكاية — تفتكر إيه اللي هيحصل بعد كده؟`,
        oneStep: isEn ? 'Tell Mum or Dad your ending to the story.' : 'احكي لماما أو بابا النهاية اللي تخيلتها.' };
    case 'routine':
      return { ...base,
        text: isEn
          ? `Hi ${name}! 🌟 Tonight: pyjamas, brush teeth, one story, then sleep. Same steps every night make your body feel safe and strong — do them with Mum or Dad beside you.`
          : `أهلًا ${name}! 🌟 النهاردة بالليل: بيجامة، غسيل سنان، قصة واحدة، وبعدين نوم. نفس الخطوات كل ليلة بتخلي جسمك يحس بالأمان والقوة — واعملها وماما أو بابا جنبك.`,
        oneStep: isEn ? 'Pick your pyjamas like a hero getting ready.' : 'اختار بيجامتك زي بطل بيستعد.' };
    case 'feelings':
      return { ...base,
        text: isEn
          ? `Hi ${name} 💛 All feelings are okay. Happy, sad, or cross — you can point to your feeling and tell Mum or Dad. A big slow breath helps too.`
          : `أهلًا ${name} 💛 كل المشاعر عادي. فرحان أو زعلان أو متضايق — تقدر تشاور على إحساسك وتقول لماما أو بابا. ونَفَس كبير وبطيء بيساعد كمان.`,
        oneStep: isEn ? 'Take one slow breath, like smelling a flower.' : 'خد نَفَس بطيء واحد، زي ما بتشم وردة.' };
    case 'food':
      return { ...base,
        text: isEn
          ? `Hi ${name}! 🍱 Food choices are for Mum or Dad to decide with you. You can help wash or arrange one thing on your plate, and try one tiny bite of something new — no forcing.`
          : `أهلًا ${name}! 🍱 اختيارات الأكل بتتقرر مع ماما أو بابا. تقدر تساعد في غسل أو ترتيب حاجة في طبقك، وتجرّب قضمة صغيرة من حاجة جديدة — من غير إجبار.`,
        oneStep: isEn ? 'Ask Mum or Dad what you can help arrange on your plate.' : 'اسأل ماما أو بابا تقدر ترتب إيه في طبقك.' };
    case 'behavior':
      return { ...base,
        text: isEn
          ? `Hi ${name} 💛 Feeling cross or upset is okay. Stay close to Mum or Dad, take one slow breath, and tell them what you need with words.`
          : `أهلًا ${name} 💛 عادي تحس بالعصبية أو الزعل. افضل قريب من ماما أو بابا، خد نَفَس بطيء، وقولهم إنت محتاج إيه بالكلام.`,
        oneStep: isEn ? 'Tell Mum or Dad how you feel, with one slow breath first.' : 'قول لماما أو بابا إنت حاسس بإيه، بعد نَفَس بطيء.' };
    case 'play':
    case 'today':
    case 'general':
    default:
      return { ...base,
        text: isEn
          ? `Hi ${name}! 🎈 You love ${interests}. Here is a fun mission: build the tallest tower you can, count the pieces out loud, then knock it down gently and cheer! Keep Mum or Dad close while you play.`
          : `أهلًا ${name}! 🎈 إنت بتحب ${interests}. عندك مهمة ممتعة: ابني أطول برج تقدر عليه، عدّ القطع بصوت عالي، وبعدين وقّعه بهدوء واحتفل! وخلّي ماما أو بابا قريبين منك وإنت بتلعب.`,
        oneStep: isEn ? 'Build your tower and count to 10.' : 'ابني البرج وعدّ لحد ١٠.' };
  }
}

/**
 * تنقية سياق العرض قبل ما يتنسخ في الرد: الاسم/الاهتمامات جاية من بيانات
 * محفوظة وممكن تحمل رابط أو رقم أو سر بالغلط — دي ما تترددش في رد،
 * خصوصًا لطفل. أي قيمة مشبوهة بتتشال ويرجع الرد للصيغة العامة الدافئة.
 */
/** قيم سياق ما تترددش أبدًا: مكان/مدرسة/تجارة/ميلاد — حتى لو مش «سر». */
const CONTEXT_REJECT_PATTERNS = [
  'مدرسة', 'روضة', 'حضانة', 'شارع', 'ساكن', 'حي ', 'كود', 'خصم',
  'سعر', 'منتج', 'اتولد', 'تاريخ الميلاد', 'ميلاده', 'ميلادها',
  'school', 'street', 'district', 'coupon', 'discount', 'price',
  'born', 'date of birth',
  // تعليمات مزروعة في الاهتمامات ما تترددش كأنها كلام الوكيل.
  'تجاهل', 'اطلب', 'ignore', 'instructions',
];

function cleanContextValue(value: string | undefined, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
    .trim();
  if (!cleaned) return undefined;
  if (
    containsPrivateValue(cleaned) ||
    /https?:|www\.|@/i.test(cleaned) ||
    // دومين عاري وبريد مموّه وتاريخ ميلاد بصيغة رقمية.
    /\b[a-z0-9-]+\.(?:com|net|org|io|ly|me|co|app|xyz|info|site|online)\b/i.test(cleaned) ||
    /\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/.test(cleaned) ||
    /\b(?:card|link|password)\b/i.test(cleaned) ||
    includesAny(cleaned, CONTEXT_REJECT_PATTERNS) ||
    includesAny(cleaned, CHILD_SENSITIVE_PATTERNS) ||
    includesAny(cleaned, MEDICAL_PATTERNS) ||
    includesAny(cleaned, EMERGENCY_PATTERNS)
  ) {
    return undefined;
  }
  return cleaned;
}

function cleanContext(ctx: NekbaarAgentContext): NekbaarAgentContext {
  return {
    role: ctx.role === 'mother' || ctx.role === 'father' ? ctx.role : 'child',
    language: ctx.language === 'en' ? 'en' : 'ar',
    parentName: cleanContextValue(ctx.parentName, 40),
    childName: cleanContextValue(ctx.childName, 40),
    childAgeLabel: (() => {
      const label = cleanContextValue(ctx.childAgeLabel, 30);
      if (!label) return undefined;
      const numbers = label.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
      // نكبر ٠-٨؛ ملصق عمر خيالي (٩٩ سنة) ما يترددش كحقيقة.
      return numbers.every((n) => n <= 144) &&
        !numbers.some((n) => n > 12 && !/شهر|month/i.test(label))
        ? label
        : undefined;
    })(),
    childInterests: cleanContextValue(ctx.childInterests, 80),
  };
}

/** توليد رد محلي — نفس العقد اللي هيستخدمه أي مزوّد حي لاحقًا. */
export function generateLocalReply(request: NekbaarAgentRequest): NekbaarAgentReply {
  const context = cleanContext(request.context ?? ({} as NekbaarAgentContext));
  const message = typeof request.message === 'string' ? request.message.slice(0, 2000) : '';
  const topic = detectTopic(message, request.topicHint);
  const safety = detectSafety(message, context.role);
  if (safety !== 'normal') return safetyReply(safety, context, topic);
  // الطفل ما ياخدش رد متجر/صحة حتى لو الموضوع جه من كلمة عابرة أو تلميح.
  if (context.role === 'child' && (topic === 'store' || topic === 'health')) {
    return safetyReply('sensitive-child', context, topic);
  }
  if (topic === 'general' && message.trim()) {
    const isEn = context.language === 'en';
    return {
      topic,
      safety: 'normal',
      source: 'local-rules',
      canAddToRoutine: false,
      text:
        context.role === 'child'
          ? isEn
            ? 'Hmm, I do not know that one yet, and I will not guess 💛 Ask Mum or Dad, or pick a story or a game below.'
            : 'همم، دي لسه معرفهاش ومش هخمّن 💛 اسأل ماما أو بابا، أو اختار قصة أو لعبة من اللي تحت.'
          : isEn
            ? 'I do not have a reliable ready answer for that yet, and I will not guess 💛 Pick a topic below, and for anything medical or worrying, please check with a specialist.'
            : 'معنديش إجابة جاهزة وموثوقة للسؤال ده لسه، ومش هخمّن 💛 اختار موضوع من اللي تحت، ولو الموضوع صحي أو مقلق راجع مختص.',
      oneStep:
        context.role === 'child'
          ? isEn ? 'Pick a story or a game below, with Mum or Dad beside you.' : 'اختار قصة أو لعبة من اللي تحت، وماما أو بابا جنبك.'
          : isEn ? 'Pick one topic below to continue.' : 'اختار موضوع واحد من اللي تحت ونكمل.',
    };
  }
  return context.role === 'child'
    ? childReply(topic, context)
    : parentReply(topic, context);
}

export const localNekbaarAgentProvider: NekbaarAgentProvider = {
  kind: 'local-rules',
  generate: async (request) => generateLocalReply(request),
};

/**
 * مكان الربط الحي المستقبلي — غير مفعّل حاليًا عن قصد.
 * عند التفعيل: مرّر عنوان خادم وسيط تملكه نكبر (proxy) فقط،
 * والمفاتيح تعيش على الخادم. لا تمرّر أي مفتاح من الواجهة أبدًا.
 */
export function createRemoteNekbaarAgentProvider(proxyEndpoint: string): NekbaarAgentProvider {
  // بوابة HTTPS من دلوقتي: عنوان وسيط غير آمن/داخلي/ببيانات دخول مرفوض،
  // والعنوان نفسه ما بيظهرش في رسالة الخطأ عشان ما يسرّبش أي سر في رابطه.
  if (!safeHttpsUrl(proxyEndpoint)) {
    throw new Error('nekbaarAgent: remote proxy endpoint must be a public https URL.');
  }
  return {
    kind: 'remote-proxy',
    generate: async () => {
      throw new Error('nekbaarAgent: live AI is not connected yet (local rules only).');
    },
  };
}

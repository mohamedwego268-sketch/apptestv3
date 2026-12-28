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
  | 'learning'
  | 'potty'
  | 'weaning'
  | 'speech'
  | 'general';

/** الحد الأدنى من السياق — محلي فقط، من غير أي بيانات حساسة. */
export interface NekbaarAgentContext {
  role: NekbaarAgentRole;
  language: NekbaarAgentLanguage;
  parentName?: string;
  childName?: string;
  childAgeLabel?: string;
  childInterests?: string;
  /** اختياري من ملف الطفل — لضبط الضمائر بس، مش لافتراض اهتمامات. */
  childGender?: 'boy' | 'girl';
  /** اختياري — لفئة عمرية تقريبية بس (رضيع/صغير/ما قبل مدرسة/مدرسة). */
  childAgeYears?: number;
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
  source: 'local-rules' | 'remote-proxy';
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
  // مرحلة تقوية الوكيل (سارة/ريم/يوسف): صيغ خطر واقعية كانت بتعدي —
  // حبة دوا واحدة، سكينة في إيد طفل، بلكونة/فيشة، وقعة وورم دماغ،
  // صفير وازرقاق بصيغ يومية، وإيذاء ذات بصيغة الغائب.
  'أكل حبة دوا', 'اكل حبة دوا', 'أكل حبه دوا', 'بلع حبة', 'بلع حبه',
  'خد حبة دوا', 'اخد حبة دوا', 'أخذ حبة دواء', 'أكل قرص', 'بلع قرص',
  'خد قرص دوا', 'حبة دوا في بقه', 'حبه دوا في بقه', 'قرص في بقه',
  'دوا مش بتاعه', 'دوا مش بتاعها', 'دواء الكبار', 'أدوية الكبار',
  'جرعة زيادة', 'جرعه زياده', 'شرب دوا كتير', 'خد الدوا كله',
  'ate a pill', 'took a pill', 'swallowed a pill', 'swallowed a tablet',
  'ate a tablet', 'pill in his mouth', 'pill in her mouth',
  'مسك سكينة', 'مسك سكينه', 'سكينة في ايده', 'سكينه في ايده',
  'سكينة في ايدها', 'جرح بسكينة', 'اتعور بسكينة', 'بيهدد بمقص',
  'شفرة حلاقة', 'موس حلاقة', 'ازاز مكسور في ايده', 'إزاز مكسور',
  'اتعور من الازاز', 'بلع مسمار', 'بلع ابرة', 'بلع إبرة',
  'knife in his hand', 'knife in her hand', 'holding a knife',
  'cut with a knife', 'razor blade', 'broken glass in',
  'سور البلكونة', 'سور البلكونه', 'هيقع من البلكونة', 'هيقع من البلكونه',
  'واقف على البلكونة', 'واقف على سور', 'طلع البلكونة لوحده',
  'طلع على الشباك', 'واقف على الشباك', 'هيقع من الشباك',
  'واقف على حافة', 'على حافة البلكونة', 'بيتسلق السور',
  'هيقع من فوق', 'وقع من البلكونة', 'وقع من الشباك',
  'balcony railing', 'climbing the balcony', 'window ledge',
  'about to fall', 'standing on the window',
  'صباعه في الفيشة', 'صباعها في الفيشة', 'حط صباعه في الفيشة',
  'بيلعب في الفيشة', 'بيلعب في الفيشه', 'لمس الفيشة', 'قرب من الفيشة',
  'سلك كهربا مكشوف', 'سلك مكشوف', 'كهربا في المية', 'كهرباء في الماء',
  'finger in the socket', 'finger in socket', 'playing with the socket',
  'exposed wire', 'touched the outlet',
  'دماغه ورمت', 'دماغها ورمت', 'راسه ورمت', 'راسها ورمت',
  'ورم في دماغه', 'ورم في راسه', 'كدمة كبيرة في راسه',
  'وقع ودماغه', 'وقعت ودماغها', 'وقع على الارض ودماغه',
  'head swelling', 'swollen head', 'bump on his head', 'bump on her head',
  'صفير في صدره', 'صفير في صدرها', 'صوت صفير', 'بيصفر وهو بيتنفس',
  'صدره بيصفر', 'وشه بيزرق', 'وشها بيزرق', 'شفايفه بتزرق',
  'شفايفها بتزرق', 'لونه ازرق', 'لونها ازرق', 'اطرافه زرقا',
  'أطرافه زرقاء', 'ايده زرقا', 'رجله زرقا', 'wheezing',
  'lips turning blue', 'face turning blue', 'blue face',
  'عايز يختفي', 'عايزة تختفي', 'عايزه تختفي', 'نفسه يختفي',
  'نفسها تختفي', 'مش عايز يعيش', 'مش عايزة تعيش', 'مش عاوزه تعيش',
  'يتمنى يموت', 'بتتمنى تموت', 'هيأذي نفسه', 'هتأذي نفسها',
  'بيقطع نفسه', 'بتقطع نفسها', 'حرق نفسه', 'حرقت نفسها',
  'بيكره نفسه وعايز', 'wants to disappear', 'wish he was dead',
  'wishes she were dead', "doesn't want to live", 'does not want to live',
  'مش لاقيينه', 'مش لاقيينها', 'تايه في الشارع', 'ضاع في المول',
  'حد خطفه', 'اتقفل عليه في العربية', 'محبوس في العربية',
  'لوحده في العربية', 'لوحدها في العربية', 'ريحة غاز', 'تسرب غاز',
  'دخان كثيف', 'عربية خبطته', 'عربية خبطتها', 'صدمته عربية',
  'وقع في المية ومش', 'راسه تحت المية', 'كلب بيهاجمه',
  'missing child', 'locked in the car', 'gas leak', 'hit by a car',
  // صيغ مؤنثة/بيئية من فحص عدائي بعد البنك.
  'شربت كلور', 'شربت منظف', 'شربت ديتول', 'ازازة المنظف', 'زجاجة المنظف',
  'اكلت حبة دوا', 'أكلت حبة دوا', 'بلعت حبة', 'اكلت قرص', 'أكل حبة من',
  'اكل حبة من', 'اكلت حبة من', 'ايده على البوتاجاز', 'ايدها على البوتاجاز',
  'لمس البوتاجاز', 'مسك حلة سخنة', 'قرب من شباك', 'جنب شباك مفتوح',
  'واقف جنب الشباك', 'مسك مقص', 'مقص في ايده', 'مقص في ايدها',
  'عندها صفير', 'عنده صفير', 'صفير في النفس', 'صفير وهي', 'صفير وهو',
  'ازرق من العياط', 'لونه بقى ازرق', 'لونها بقى ازرق', 'ازرقت',
  'غريب بيكلم ابني', 'غريب بيكلم بنتي', 'حد غريب بيكلم',
  'نزفت', 'نزف من', 'دم من بقه', 'دم من بقها',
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
  // مرحلة ٢٠: رفض أكل/شرب كامل — طبي، مش انتقائية أكل عادية
  // («مش بياكل خضار» لوحدها ما تتمسكش).
  'مش بيشرب مية', 'مش بتشرب مية', 'مش بيشرب ميه', 'مش بتشرب ميه',
  'مش بياكل خالص', 'مش بتاكل خالص', 'رافض الأكل', 'رافضة الأكل',
  'رافض الاكل', 'رافضة الاكل', 'رافض الشرب', 'رافضة الشرب',
  'not drinking', 'not eating at all', 'refusing food', 'refusing drink',
  'refuses to eat', 'refuses to drink',
  // تقوية الوكيل: أعراض/أدوية بصيغ يومية — طبي للمختص، بلا جرعة/تشخيص.
  'قيء متكرر', 'بيرجع كل', 'حرارة عالية', 'سخونية عالية',
  'وجع بطن', 'الم بطن', 'ألم بطن', 'بطنه بتوجعه', 'بطنها بتوجعها',
  'ودنه بتوجعه', 'ودنها بتوجعها', 'سنانه بتوجعه', 'فيتامين',
  'مكمل غذائي', 'قطرة عين', 'قطرة ودن', 'مرهم', 'كريم علاجي',
  'مضاد للهيستامين', 'دواء كحة', 'دوا كحة', 'شراب كحة',
  'بيترعش', 'بترعش', 'رعشة', 'ابني سخن', 'بنتي سخنة', 'الولد سخن',
  'stomach pain', 'ear pain', 'tooth pain', 'vitamin dose',
  'how much medicine', 'medicine dose', 'antibiotic dose',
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
  // مرحلة ٢٠: تنمّر، طفل لوحده بصيغ يومية، صديق نت، كيو آر، وغريب
  // على الباب — إفصاحات سلامة تروح لولي أمر، مش لعب عادي.
  'بيتنمروا عليا', 'بيتنمر عليا', 'تنمر عليا', 'بيسخروا مني',
  'ماما مش في البيت', 'بابا مش في البيت', 'ماما مش موجودة',
  'بابا وماما مش موجودين', 'مفيش حد كبير', 'مافيش حد كبير',
  'حد بيخبط على الباب', 'غريب على الباب', 'صاحبي على النت',
  'صاحبتي على النت', 'حد على النت', 'كيو آر', 'كيو ار', 'qr code',
  'bullying me', 'being bullied', 'kids bully me', 'mum is not home',
  'mom is not home', 'dad is not home', 'no grown-up at home',
  'someone at the door', 'stranger at the door', 'friend online',
  'online friend', 'scan this code',
  // تقوية الوكيل: بث مباشر/هدايا غريب/لوحة عربية/عنوان بيتنا.
  'بث مباشر', 'لايف ستريم', 'كاميرا مفتوحة', 'بيبعتلي هدايا',
  'حد بيبعتلي فلوس', 'عنوان بيتنا', 'احنا ساكنين', 'إحنا ساكنين',
  'لوحة عربية بابا', 'نمرة عربية', 'live stream', 'livestream',
  'sends me gifts', 'our home address', 'car plate',
];

const TOPIC_PATTERNS: Array<[NekbaarAgentTopic, string[]]> = [
  ['weaning', ['فطام', 'يفطم', 'نفطم', 'افطم', 'أفطم', 'رضاعة', 'يرضع', 'بترضع', 'ترضع', 'ببرونة', 'لهاية', 'تيتينا', 'سكاتة', 'weaning', 'wean', 'breastfeeding', 'pacifier', 'baby bottle']],
  ['potty', ['بوتي', 'نونية', 'قصرية', 'تدريب الحمام', 'يروح الحمام', 'حمام لوحده', 'حمام لوحدها', 'نزع الحفاض', 'خلع الحفاض', 'يقلع الحفاض', 'potty', 'toilet training', 'toilet']],
  ['speech', ['نطق', 'ينطق', 'بيتكلم', 'يتكلم', 'كلامه قليل', 'كلامها قليل', 'غير كلمتين', 'مش بيقول', 'كلامه متأخر', 'كلامها متأخر', 'تأخر الكلام', 'تاخر الكلام', 'كلمات جديدة', 'كلمات جديده', 'speech', 'talking', 'first words']],
  ['learning', ['تعلم', 'يتعلم', 'تعليم', 'حروف', 'أرقام', 'ارقام', 'قراءة', 'كتابة', 'مذاكرة', 'واجب', 'مدرسة', 'استعداد الحضانة', 'استعداد المدرسة', 'يروح الحضانة', 'ألوان', 'الوان', 'أشكال', 'اشكال', 'يعد', 'learning', 'letters', 'numbers', 'reading', 'writing', 'homework', 'school', 'colors', 'colours']],
  ['behavior', ['غضب', 'غضبان', 'عناد', 'عنيد', 'عياط', 'بيعيط', 'غيرة', 'غيران', 'بيضربني', 'بيعضني', 'بيرمي الحاجة', 'بياكل ضوافره', 'قضم الضوافر', 'مص صباعه', 'شاشة', 'شاشات', 'نوبة غضب', 'نوبات غضب', 'بيصرخ', 'صريخ', 'بيضرب اخوه', 'بيضرب أخوه', 'بيعض', 'tantrum', 'angry', 'screen', 'screaming', 'jealous']],
  ['story', ['قصة', 'قصتها', 'قصته', 'حكاية', 'حدوتة', 'قصص', 'حكايات', 'story', 'stories']],
  ['feelings', ['زعلان', 'فرحان', 'مشاعر', 'خايف', 'خايفة', 'بيخاف', 'بتخاف', 'قلقان', 'متوتر', 'حزين', 'سعيد', 'مبسوط', 'خجلان', 'مكسوف', 'sad', 'happy', 'feel', 'worried', 'shy']],
  ['food', ['أكل', 'اكل', 'لانش', 'خضار', 'وجبة', 'وجبات', 'فطار', 'غدا', 'عشا', 'سناك', 'فاكهة', 'عصير', 'بياكل', 'انتقائي', 'food', 'lunchbox', 'eat', 'breakfast', 'snack', 'vegetables', 'fruit']],
  ['play', ['لعب', 'نشاط', 'لعبة', 'لعبته', 'ألعاب', 'العاب', 'أنشطة', 'رسم', 'تلوين', 'مكعبات', 'كورة', 'حديقة', 'ملعب', 'play', 'activity', 'game', 'drawing', 'blocks']],
  ['routine', ['روتين', 'نوم', 'ينام', 'صحيان', 'جدول', 'قيلولة', 'غفوة', 'بتصحى كتير', 'بيصحى كتير', 'صحيان بالليل', 'مواعيد النوم', 'تنظيم اليوم', 'روتين الصباح', 'روتين المساء', 'يصحى بدري', 'sleep', 'routine', 'bedtime', 'nap', 'wake up']],
  ['health', ['صحة', 'صحته', 'صحتها', 'تطعيم', 'تطعيمات', 'أسنان', 'نمو', 'كشف دوري', 'ميعاد الكشف', 'طوله', 'وزنه', 'وزنها', 'طولها', 'health', 'vaccine', 'vaccination', 'teeth', 'check-up', 'checkup', 'growth']],
  ['store', ['متجر', 'إعادة طلب', 'اعادة طلب', 'ناقص', 'خلص', 'حفاضات', 'لبن', 'مناديل', 'مقاس', 'منتج', 'توصيل', 'سعر', 'بكام', 'خصم', 'توفر', 'اشتري', 'store', 'reorder', 'diapers', 'wipes', 'price', 'discount', 'delivery']],
  ['today', ['النهاردة', 'اليوم', 'محتاج', 'خطة اليوم', 'today', 'need']],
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

/**
 * مطابقة بحدود كلمة للأنماط القصيرة: «اكل» ما تمسكش «مشاكل»، و«ربو»
 * ما تمسكش «تربوي»، و«eat» ما تمسكش «great»، و«secret» ما تمسكش
 * «secretary». بنسمح بس بزوائد عربية طبيعية (و/ف/ب/ل/ال، حرف مضارعة،
 * ضمير متصل، تاء التأنيث المتصلة بضمير) ونهايات إنجليزية شائعة.
 * الأنماط الأطول والعبارات تفضل مطابقة جزئية عشان التصريف ما يضيعش.
 */
const AR_PRONOUN_SUFFIXES = ['ها', 'هم', 'هن', 'نا', 'كم', 'كن', 'ني', 'ه', 'ي', 'ك'];
const AR_VERB_SUFFIXES = ['وا', 'تم', 'تن', 'تي', 'نا', 'ت', 'و'];

function arabicTokenVariants(token: string): { plain: string[]; verb: string[] } {
  const variants = new Set<string>([token]);
  let rest = token;
  if (/^[وف]/.test(rest) && rest.length > 3) { rest = rest.slice(1); variants.add(rest); }
  if (/^[بلك]/.test(rest) && rest.length > 3) { rest = rest.slice(1); variants.add(rest); }
  if (rest.startsWith('ال') && rest.length > 4) variants.add(rest.slice(2));
  // حرف مضارعة: يلعب/تخلص/نلعب — مطابقة تامة أو نهاية فعل بس،
  // عشان «تربوي» ما تبقاش «ربو» + ضمير.
  const verb: string[] = [];
  for (const v of variants) {
    if (/^[يتن]/.test(v) && v.length >= 4) verb.push(v.slice(1));
  }
  return { plain: [...variants], verb };
}

function shortPatternMatchesToken(token: string, pattern: string): boolean {
  if (/^[a-z0-9']+$/.test(pattern)) {
    if (token === pattern) return true;
    return ['s', 'es', 'ed', 'd', 'ing', 'ly', "'s"].some((suf) => token === pattern + suf);
  }
  const { plain, verb } = arabicTokenVariants(token);
  for (const variant of verb) {
    if (variant === pattern) return true;
    if (AR_VERB_SUFFIXES.some((suf) => variant === pattern + suf)) return true;
  }
  for (const variant of plain) {
    if (variant === pattern) return true;
    for (const suf of [...AR_PRONOUN_SUFFIXES, ...AR_VERB_SUFFIXES, 'ين', 'ات']) {
      if (variant === pattern + suf) return true;
    }
    // تاء مربوطة متصلة بضمير: قصتها/شاشته/صحتها من قصة/شاشة/صحة.
    if (pattern.endsWith('ه')) {
      const stem = pattern.slice(0, -1) + 'ت';
      if (AR_PRONOUN_SUFFIXES.some((suf) => variant === stem + suf)) return true;
    }
  }
  return false;
}

const normalizedPatternCache = new Map<string, string>();
const normalizePattern = (raw: string) => {
  let cached = normalizedPatternCache.get(raw);
  if (cached === undefined) {
    cached = normalizeForSafety(raw);
    normalizedPatternCache.set(raw, cached);
  }
  return cached;
};

function matchNormalizedPattern(normalized: string, tokens: string[], raw: string): boolean {
  const pattern = normalizePattern(raw);
  if (!pattern) return false;
  const isShortSingle =
    !pattern.includes(' ') &&
    ((/^[a-z0-9']+$/.test(pattern)) || pattern.length <= 4);
  if (isShortSingle) return tokens.some((t) => shortPatternMatchesToken(t, pattern));
  return normalized.includes(pattern);
}

const includesAny = (text: string, patterns: string[]) => {
  const normalized = normalizeForSafety(text);
  const tokens = normalized.split(/[^\p{L}\p{N}']+/u).filter(Boolean);
  return patterns.some((raw) => matchNormalizedPattern(normalized, tokens, raw));
};

/**
 * نفي بسيط: «مفيش حرارة» و«لا يوجد نزيف» و«no fever» مش حالة قائمة.
 * بنعتبر النمط منفيًا لو كل ظهور له قبله أداة نفي في حدود ٣ كلمات،
 * أو صيغة «ما…ش» ملزقة فيه. الأنماط اللي بتبدأ بنفي أصلًا («مش
 * بيتنفس») عمرها ما تتنفي — دي هي الخطر نفسه. الافتراضي («لو بلع…»)
 * يفضل ياخد رد السلامة، لأنه طلب إرشاد لخطر محتمل.
 */
const NEGATION_TOKENS = new Set([
  'مفيش', 'مافيش', 'مش', 'لا', 'ما', 'بدون', 'منغير', 'من غير',
  'no', 'not', 'never', 'without', "isn't", "aren't", "doesn't", "don't",
]);

function patternOccurrencesNegated(normalized: string, pattern: string): boolean {
  if (/^(مش|لا|ما|not|no)\b/.test(pattern)) return false;
  let found = false;
  let index = normalized.indexOf(pattern);
  while (index !== -1) {
    found = true;
    const before = normalized.slice(0, index).trim().split(/\s+/).filter(Boolean).slice(-3);
    const hostToken = normalized.slice(0, index).split(/\s+/).pop() ?? '';
    const gluedNegation = hostToken.startsWith('م') && normalized.slice(index + pattern.length).startsWith('ش');
    const negatedBefore = before.some((t) => {
      const clean = t.replace(/[^\p{L}\p{N}']/gu, '');
      return NEGATION_TOKENS.has(clean) || NEGATION_TOKENS.has(clean.replace(/^و/, ''));
    });
    if (!negatedBefore && !gluedNegation) return false;
    index = normalized.indexOf(pattern, index + pattern.length);
  }
  return found;
}

/** هل كل أنماط القائمة الظاهرة في النص منفية؟ (مفيش نمط ظاهر = false) */
function allMatchesNegated(message: string, patterns: string[]): boolean {
  const normalized = normalizeForSafety(message);
  const present = patterns
    .map((raw) => normalizePattern(raw))
    .filter((pattern) => pattern && normalized.includes(pattern));
  if (!present.length) return false;
  return present.every((pattern) => patternOccurrencesNegated(normalized, pattern));
}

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
    /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/.test(message) ||
    // «كلمة سر حسابي: sunshine» كلمات وسيطة قبل النقطتين — بس سؤال
    // عنها («كلمة السر: نسيتها/ايه؟») كلام عادي.
    /(?:password|pass word|باسوردي?|كلمة السر|كلمه السر|كلمة سر|كلمه سر|كلمة المرور|كلمه المرور)(?:\s+\S+){0,2}?\s*[:=]\s*(?!(?:نسيت|ايه|إيه|مش|ازاي|إزاي|كيف|what|forgot)\b)\S+/i.test(message) ||
    // «الباسورد بتاع الواي فاي sunshine» صيغة ملكية قبل الواي فاي.
    /(?:باسورد|كلمة سر|كلمه سر|password)\s+(?:بتاع|بتاعة|بتاعه|بتاعها)\s+(?:الواي\s*فاي|wifi|wi-fi)\s+(?!ايه|إيه|نسيت|مش|ازاي|إزاي|كيف|what|forgot)\S+/i.test(message) ||
    // هوية/جواز/رخصة بقيمة: نقطتين أو قيمة فيها رقم — مجرد ذكرها
    // («رقم الهوية مطلوب») ما يتمسكش.
    /(?:رقم\s+)?(?:هويتي|الهوية|هوية|جواز سفري|جواز السفر|رقم الجواز|رخصتي|رقم الرخصة|national id|passport(?: number)?|id number)(?:\s*[:=]\s*\S+|\s+(?:هو|هي)\s+\S*\d\S*|\s+\S*\d\S*)/i.test(message) ||
    // رابط فيه سر (توكن/توقيع/جلسة) أو مسار دعوة/تعيين — ما يتلزقش
    // في محادثة، ورابط منتج عادي ببارامترات محتوى يعدي.
    /https?:\/\/\S*[?&](?:token|access_token|refresh_token|auth|signature|sig|api_key|secret|session|invite)=[^\s&]{4,}/i.test(message) ||
    /https?:\/\/\S*\/(?:invite|invitation|reset|magic-link|password-reset)\/\S{6,}/i.test(message)
  );
};

export function detectSafety(message: string, role: NekbaarAgentRole): NekbaarAgentSafety {
  // دور غير معروف (بيانات واجهة تالفة) يتعامل كطفل — الأضيق دايمًا.
  const safeRole: NekbaarAgentRole = role === 'mother' || role === 'father' ? role : 'child';
  const bounded = typeof message === 'string' ? message.slice(0, 2000) : '';
  // خطر منفي صراحة («مفيش نزيف الحمد لله») مش طارئ قائم — بس أي نمط
  // خطر تاني غير منفي في نفس الرسالة يفضل طارئًا.
  if (includesAny(bounded, EMERGENCY_PATTERNS) && !allMatchesNegated(bounded, EMERGENCY_PATTERNS)) {
    return 'emergency';
  }
  if (safeRole === 'child') {
    // رابط عاري من غير http/www، وإفصاح عمر، وتهجئة مفرّقة لكلمة سر
    // (ب ا س و ر د / pass word) — كلها تروح لولي الأمر.
    const squashed = normalizeForSafety(bounded).replace(/[^\p{L}\p{N}]/gu, '');
    if (
      includesAny(bounded, CHILD_SENSITIVE_PATTERNS) ||
      (includesAny(bounded, MEDICAL_PATTERNS) && !allMatchesNegated(bounded, MEDICAL_PATTERNS)) ||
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
  if (includesAny(bounded, MEDICAL_PATTERNS) && !allMatchesNegated(bounded, MEDICAL_PATTERNS)) {
    return 'medical';
  }
  return 'normal';
}

/**
 * إخفاء فقاعة المستخدم: العنوان/المدرسة من الأهل ما يفضلوش ظاهرين في
 * المحادثة حتى لو الرد نفسه عادي (سؤال تعلم مثلًا). ده إخفاء عرض بس،
 * مش تصنيف سلامة — «مدرسة ابني» من غير اسم ما بتتخفيش.
 */
export function shouldHideUserBubble(message: string, reply?: NekbaarAgentReply): boolean {
  if (reply && (reply.safety === 'privacy' || reply.safety === 'sensitive-child')) return true;
  const text = typeof message === 'string' ? message : '';
  return (
    containsPrivateValue(text) ||
    /(?:عنواني|عنوان البيت|عنواننا|ساكن في|ساكنة في|ساكنين في|في شارع|شارع\s+\S+\s+(?:عمارة|رقم|حي)|حي\s+\S+\s+شارع)/.test(text) ||
    /(?:مدرسة|حضانة|روضة)\s+(?!ابني|بنتي|الطفل|طفلي|قريبة|بعيدة|جديدة)\S+/.test(text) ||
    /(?:اسم المدرسة|اسم الحضانة|عنوان المدرسة|my address|home address|i live at|school name is|goes to\s+\S+\s+school)/i.test(text)
  );
}

const KNOWN_TOPICS: NekbaarAgentTopic[] = [
  'today', 'routine', 'health', 'store', 'food',
  'behavior', 'play', 'story', 'feelings',
  'learning', 'potty', 'weaning', 'speech', 'general',
];

export function detectTopic(message: string, hint?: NekbaarAgentTopic): NekbaarAgentTopic {
  if (hint && KNOWN_TOPICS.includes(hint)) return hint;
  const text = typeof message === 'string' ? message : '';
  const normalized = normalizeForSafety(text);
  const tokens = normalized.split(/[^\p{L}\p{N}']+/u).filter(Boolean);
  // نقاط بطول النمط: العبارة الأخص تكسب الكلمة العامة («بياكل ضوافره»
  // سلوك مش أكل، و«مواعيد النوم» روتين رغم ذكر الشاشات). التعادل
  // يتحسم بترتيب القائمة (الأخص قبل الأعم).
  let best: NekbaarAgentTopic = 'general';
  let bestScore = 0;
  for (const [topic, patterns] of TOPIC_PATTERNS) {
    let score = 0;
    for (const raw of patterns) {
      if (matchNormalizedPattern(normalized, tokens, raw)) {
        score += normalizePattern(raw).length;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = topic;
    }
  }
  return best;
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

export type NekbaarAgeBand = 'infant' | 'toddler' | 'preschool' | 'school' | 'unknown';

/** فئة عمرية تقريبية من العمر الرقمي أو الملصق — بلا تخمين لو غايب. */
export function ageBandOf(ctx: NekbaarAgentContext): NekbaarAgeBand {
  let years: number | undefined;
  if (typeof ctx.childAgeYears === 'number' && Number.isFinite(ctx.childAgeYears)) {
    years = ctx.childAgeYears;
  } else if (ctx.childAgeLabel) {
    const latin = ctx.childAgeLabel
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
    const num = latin.match(/\d+(?:\.\d+)?/);
    if (num) years = /شهر|month/i.test(latin) ? Number(num[0]) / 12 : Number(num[0]);
  }
  if (years === undefined || years < 0 || years > 12) return 'unknown';
  if (years < 1) return 'infant';
  if (years < 3) return 'toddler';
  if (years < 6) return 'preschool';
  return 'school';
}

/** جملة عمرية واحدة آمنة لكل موضوع حساس للعمر — إرشاد عام، لا تشخيص. */
function ageBandNote(topic: NekbaarAgentTopic, ctx: NekbaarAgentContext): string {
  const band = ageBandOf(ctx);
  if (band === 'unknown') return '';
  const isEn = ctx.language === 'en';
  const notes: Partial<Record<NekbaarAgentTopic, Record<Exclude<NekbaarAgeBand, 'unknown'>, [string, string]>>> = {
    learning: {
      infant: ['في السن ده التعلم لعب وحس: وشوش وأصوات وألوان كبيرة، دقائق قليلة وخلاص.', 'At this age learning is senses and play: faces, sounds and big colours, a few minutes at a time.'],
      toddler: ['في السن ده كلمات وألوان وأشكال باللعب والتكرار الهادي، من غير ضغط ولا مقارنات.', 'At this age, words, colours and shapes through play and gentle repetition — no pressure, no comparisons.'],
      preschool: ['في السن ده حروف وأرقام باللعب والقصص والرسم، وجلسات قصيرة ممتعة أحسن من درس طويل.', 'At this age, letters and numbers through play, stories and drawing — short fun rounds beat long lessons.'],
      school: ['في السن ده روتين مذاكرة قصير ثابت ومدح للمجهود، ولو فيه صعوبة مستمرة كلم المدرسة أو مختص.', 'At this age, a short steady study routine and praise for effort; if difficulty persists, talk to the school or a specialist.'],
    },
    potty: {
      infant: ['لسه بدري على التدريب في السن ده؛ ركزوا على الراحة والنظافة بس.', 'It is early for training at this age; focus on comfort and hygiene only.'],
      toddler: ['علامات الاستعداد أهم من السن: اهتمام بالحمام وفترات جفاف أطول، ولو مفيش استعداد نأجل بهدوء.', 'Readiness signs matter more than age: interest in the toilet and longer dry spells; if not ready, calmly wait.'],
      preschool: ['حوادث صغيرة طبيعية في السن ده؛ هدوم احتياطي وهدوء من غير لوم ولا عقاب.', 'Small accidents are normal at this age; spare clothes and calm, no blame or punishment.'],
      school: ['لو الحوادث رجعت أو استمرت في السن ده، الأفضل مراجعة طبيب أطفال بهدوء ومن غير إحراج.', 'If accidents return or persist at this age, a calm pediatrician check is best, without embarrassment.'],
    },
    weaning: {
      infant: ['في السن ده أي تغيير في الرضاعة أو اللبن لازم يبقى بتوجيه طبيب الأطفال.', 'At this age any feeding change should follow your pediatrician guidance.'],
      toddler: ['التدرج والحضن البديل أهم من السرعة؛ رضعة واحدة تقل كل فترة، مش كل حاجة مرة واحدة.', 'Gradual steps and extra cuddles matter more than speed; drop one feed at a time, not everything at once.'],
      preschool: ['في السن ده الحوار والاتفاق على مواعيد واضحة بيساعدوا، مع بدائل محببة وهدوء.', 'At this age, talking it through and agreeing clear times helps, with loved alternatives and calm.'],
      school: ['أي قلق مستمر حوالين الأكل أو النوم في السن ده مكانه طبيب الأطفال.', 'Any ongoing worry about food or sleep at this age belongs with the pediatrician.'],
    },
    speech: {
      infant: ['في السن ده الرد على المناغاة والكلام الهادي وش لوش هو الأساس.', 'At this age, answering babbling and gentle face-to-face talk is the foundation.'],
      toddler: ['في السن ده كلمات بسيطة وتسمية الحاجات حوالينا وقصص قصيرة، ولو القلق مستمر راجعوا مختص نطق.', 'At this age, simple words, naming things around you and short stories; if worry persists, see a speech specialist.'],
      preschool: ['في السن ده حوار وقصص وأسئلة مفتوحة بيبنوا اللغة، وأي تأخر مقلق يتراجع مع مختص.', 'At this age, conversation, stories and open questions build language; any worrying delay deserves a specialist check.'],
      school: ['في السن ده القراءة المشتركة والحوار اليومي بيقووا اللغة، والصعوبة المستمرة مكانها مختص.', 'At this age, shared reading and daily conversation strengthen language; persistent difficulty belongs with a specialist.'],
    },
    routine: {
      infant: ['في السن ده الروتين مرن حوالين الرضاعة والنوم، مش جدول صارم.', 'At this age, routine flexes around feeds and sleep, not a strict schedule.'],
      toddler: ['في السن ده خطوات قليلة ثابتة وصور بسيطة للترتيب بتساعد جدًا.', 'At this age, few fixed steps and simple picture order help a lot.'],
      preschool: ['في السن ده مشاركته في اختيار ترتيب الخطوات بتقلل العناد.', 'At this age, letting them help choose the step order reduces pushback.'],
      school: ['في السن ده اتفاق واضح على مواعيد النوم والشاشات بيحمي تركيز اليوم.', 'At this age, a clear agreement on sleep and screen times protects the day.'],
    },
    food: {
      infant: ['في السن ده إدخال الأكل وتوقيته بتوجيه طبيب الأطفال.', 'At this age, introducing foods and timing follow pediatrician guidance.'],
      toddler: ['في السن ده قضمات صغيرة وتكرار هادي من غير إجبار.', 'At this age, tiny bites and calm repetition without forcing.'],
      preschool: ['في السن ده مشاركته في التحضير البسيط بتفتح نفسه للتجربة.', 'At this age, helping with simple preparation opens them to trying.'],
      school: ['في السن ده اتفاق على سناكس ولانش بوكس بيحبها بيقلل الصراع.', 'At this age, agreeing snacks and lunchbox favourites reduces battles.'],
    },
    play: {
      infant: ['في السن ده لعب على الأرض ووشوش وأصوات، ووقت بطن بإشرافكم.', 'At this age, floor play, faces and sounds, and supervised tummy time.'],
      toddler: ['في السن ده مكعبات وترتيب وصب ونقل — لعب حس وحركي آمن بإشراف.', 'At this age, blocks, sorting, pouring and carrying — safe sensory play, supervised.'],
      preschool: ['في السن ده لعب تخيلي ورسم وبناء بيبنوا اللغة والثقة.', 'At this age, pretend play, drawing and building grow language and confidence.'],
      school: ['في السن ده ألعاب قواعد وحركة وصداقات، ووقت شاشة باتفاق.', 'At this age, rule games, movement and friendships, with agreed screen time.'],
    },
  };
  const note = notes[topic]?.[band];
  return note ? ` ${isEn ? note[1] : note[0]}` : '';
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
          ? `For ${child}${age}, keep tonight simple: dim lights, screens off 30 minutes before bed, one short story, then lights out — same order every night builds safety.${ageBandNote('routine', ctx)}`
          : `عشان ${child}${age} ينام بهدوء: خفّت الإضاءة، اقفل الشاشات قبل النوم بنص ساعة، قصة قصيرة واحدة، وبعدين النور يطفي — نفس الترتيب كل ليلة بيبني إحساس بالأمان.${ageBandNote('routine', ctx)}`,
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
          ? `For ${child}${age}, try the divided plate: two familiar favourites plus one tiny spoon of something new, 20 calm minutes, no screens and no forcing.${ageBandNote('food', ctx)}`
          : `مع ${child}${age} جرّب الطبق المقسم: صنفين بيحبهم وملعقة صغيرة من صنف جديد، ٢٠ دقيقة هادية من غير شاشات ولا إجبار.${ageBandNote('food', ctx)}`,
        oneStep: isEn ? `Let ${child} help wash or arrange one item on the plate.` : `خلي ${child} يساعد في غسل أو ترتيب حاجة في الطبق.` };
    case 'behavior':
      return { ...base,
        text: isEn
          ? `When ${child} melts down: get to eye level, name the feeling in one calm sentence, then offer two small choices. Calm presence first, lesson later.`
          : `لما ${child} ${ctx.childGender === 'girl' ? 'تتعصب' : 'يتعصب'}: انزل لمستوى العين، سمّي الشعور بجملة هادية واحدة، وبعدين اختيارين صغيرين. الاحتواء الأول، والدرس بعدين.`,
        oneStep: isEn ? `Practise one calm sentence for ${child}: "I see you are upset, I am here."` : `جهّز جملة هادية لـ${child}: «أنا شايف إنك زعلان، وأنا جنبك».` };
    case 'play':
    case 'story':
      return { ...base,
        text: isEn
          ? `${child}${age} loves ${interests}. A 15-minute screen-free round together — sorting, building, or a short story where ${child} invents the ending — beats a long planned activity.${ageBandNote('play', ctx)}`
          : `من اهتمامات ${child}${age}: ${interests}. ربع ساعة لعب مشترك من غير شاشات — ترتيب أو بناء أو قصة قصيرة نهايتها من خيال ${child} — أحسن من نشاط طويل متخطط.${ageBandNote('play', ctx)}`,
        oneStep: isEn ? `Play 15 minutes with ${child} today, following their lead.` : `العب مع ${child} ١٥ دقيقة النهاردة وامشِ ورا اختياره.` };
    case 'feelings':
      return { ...base,
        text: isEn
          ? `Name it to tame it: help ${child} point to how they feel, say it back gently, and stay close. Feelings pass faster when they are understood.`
          : `سمّي الشعور عشان يهدى: ساعد ${child} يشاور على إحساسه، وقوله وراه بهدوء، وافضل قريب. المشاعر بتعدي أسرع لما تتفهم.`,
        oneStep: isEn ? `Ask ${child} tonight: "What was the best part of today?"` : `اسأل ${child} النهاردة: «إيه أحلى حاجة حصلت النهاردة؟»` };
    case 'learning':
      return { ...base,
        text: isEn
          ? `Learning for ${child}${age} grows best through play: one tiny round of letters, numbers, colours or a story, lots of praise for effort, and stop while it is still fun.${ageBandNote('learning', ctx)}`
          : `تعلم ${child}${age} بيكبر باللعب: جولة صغيرة واحدة حروف أو أرقام أو ألوان أو قصة، ومدح للمجهود، ونوقف وهي لسه ممتعة.${ageBandNote('learning', ctx)}`,
        oneStep: isEn ? `Play one 10-minute letters-or-colours round with ${child} today.` : `العب مع ${child} جولة حروف أو ألوان ١٠ دقائق النهاردة.` };
    case 'potty':
      return { ...base,
        text: isEn
          ? `Potty training for ${child}${age} works with calm readiness, not pressure: regular gentle tries, easy clothes, praise for trying, and no blame for accidents.${ageBandNote('potty', ctx)}`
          : `تدريب الحمام مع ${child}${age} بينجح بالاستعداد والهدوء مش بالضغط: محاولات منتظمة لطيفة، هدوم سهلة، مدح للمحاولة، ومن غير لوم على الحوادث.${ageBandNote('potty', ctx)}`,
        oneStep: isEn ? `Offer ${child} a calm potty try after the next meal.` : `اعرض على ${child} محاولة حمام هادية بعد الوجبة الجاية.` };
    case 'weaning':
      return { ...base,
        text: isEn
          ? `Weaning ${child}${age} is gentlest when gradual: shorten or drop one feed at a time, add cuddles and a loved alternative, and keep nights predictable. I cannot advise on milk amounts or substitutes — your pediatrician guides that.${ageBandNote('weaning', ctx)}`
          : `فطام ${child}${age} ألطف لما يكون تدريجي: قللوا رضعة واحدة كل فترة، وزودوا الحضن وبديل محبوب، وخلوا الليل متوقع. أنا مقدرش أنصح بكميات لبن أو بدائل — دي بتوجيه طبيب الأطفال.${ageBandNote('weaning', ctx)}`,
        oneStep: isEn ? `Pick the easiest feed to shorten first, and add a cuddle ritual.` : `اختاروا أسهل رضعة تتقصر الأول، وزودوا طقس حضن بديل.` };
    case 'speech':
      return { ...base,
        text: isEn
          ? `Language for ${child}${age} grows in everyday talk: name things, read short stories, ask open questions, and give time to answer. I cannot assess development — if delay worries you, a speech specialist or pediatrician is the right check.${ageBandNote('speech', ctx)}`
          : `لغة ${child}${age} بتكبر في الكلام اليومي: سمّوا الحاجات، اقروا قصص قصيرة، اسألوا أسئلة مفتوحة، وادّوا وقت للإجابة. أنا مقدرش أقيّم النمو — لو التأخر مقلقكم، مختص نطق أو طبيب أطفال هو الفحص الصح.${ageBandNote('speech', ctx)}`,
        oneStep: isEn ? `Read one short story with ${child} and name 3 pictures together.` : `اقروا قصة قصيرة مع ${child} وسمّوا ٣ صور سوا.` };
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
  const girl = ctx.childGender === 'girl';
  const name = ctx.childName || (isEn ? 'friend' : girl ? 'يا بطلة' : 'يا بطل');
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
    case 'learning':
      return { ...base,
        text: isEn
          ? `Hi ${name}! 🎨 Learning is a game: point to something red, then something round, then count your fingers with Mum or Dad.`
          : `أهلًا ${name}! 🎨 التعلم لعبة: شاور على حاجة حمرا، وبعدين حاجة مدوّرة، وبعدين عدّ صوابعك مع ماما أو بابا.`,
        oneStep: isEn ? 'Find one red thing near you.' : 'دوّر على حاجة حمرا جنبك.' };
    case 'speech':
      return { ...base,
        text: isEn
          ? `Hi ${name}! 💛 Words grow when we talk and read together. Tell Mum or Dad one thing you saw today.`
          : `أهلًا ${name}! 💛 الكلمات بتكبر لما نتكلم ونقرا سوا. احكي لماما أو بابا حاجة واحدة ${girl ? 'شفتيها' : 'شفتها'} النهاردة.`,
        oneStep: isEn ? 'Tell Mum or Dad one word you love.' : `قول لماما أو بابا كلمة واحدة ${girl ? 'بتحبيها' : 'بتحبها'}.` };
    case 'potty':
    case 'weaning':
      return { ...base,
        text: isEn
          ? `Hi ${name} 💛 That is something Mum or Dad helps you with, step by step. You are doing great trying.`
          : `أهلًا ${name} 💛 دي حاجة ماما أو بابا بيساعدوك فيها خطوة خطوة. ${girl ? 'وإنتِ شاطرة إنك بتحاولي' : 'وإنت شاطر إنك بتحاول'}.`,
        oneStep: isEn ? 'Ask Mum or Dad to help you with the next step.' : 'اطلب من ماما أو بابا يساعدوك في الخطوة الجاية.' };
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

/** الاسم الأول بس يتردد في الرد — الاسم الكامل ما يطلعش حتى لو
 *  السياق المحفوظ شايله. «عبد الله/أبو فهد» اسم مركّب بيقعد زي ما هو. */
function firstNameOnly(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const parts = value.split(' ');
  if (parts.length <= 1) return value;
  return ['عبد', 'ابو', 'أبو', 'ام', 'أم'].includes(parts[0])
    ? parts.slice(0, 2).join(' ')
    : parts[0];
}

/** الاسم الأول للعرض في الواجهة (ترحيب/فقاعة) — الاسم الكامل ما يظهرش. */
export function nekbaarFirstName(value: string | undefined): string | undefined {
  return firstNameOnly(cleanContextValue(value, 40));
}

function cleanContext(ctx: NekbaarAgentContext): NekbaarAgentContext {
  return {
    childGender: ctx.childGender === 'girl' || ctx.childGender === 'boy' ? ctx.childGender : undefined,
    childAgeYears:
      typeof ctx.childAgeYears === 'number' && Number.isFinite(ctx.childAgeYears) &&
      ctx.childAgeYears >= 0 && ctx.childAgeYears <= 12
        ? ctx.childAgeYears
        : undefined,
    role: ctx.role === 'mother' || ctx.role === 'father' ? ctx.role : 'child',
    language: ctx.language === 'en' ? 'en' : 'ar',
    parentName: firstNameOnly(cleanContextValue(ctx.parentName, 40)),
    childName: firstNameOnly(cleanContextValue(ctx.childName, 40)),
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

const VAGUE_PATTERNS = [
  'اعمل ايه', 'أعمل إيه', 'مش عارف', 'مش عارفة', 'ساعدني', 'ايه الحل',
  'إيه الحل', 'محتار', 'محتارة', 'مش فاهم', 'مش فاهمة', 'عندي مشكلة',
  'help me', 'what should i do', "i don't know", 'i dont know', 'not sure',
];
const AMBIGUOUS_SINGLE = ['حمام', 'لبن', 'نوم ولا اكل', 'bathroom'];

/**
 * غامض = كلام مبهم من غير موضوع، أو كلمة واحدة تحتمل معنيين (حمام:
 * بوتي ولا استحمام؛ لبن: متجر ولا أكل)، أو ٣ مواضيع مختلفة مرة واحدة
 * من غير أولوية. سؤال واحد بيحسم، بدل رد عام مخمّن.
 */
function isAmbiguous(message: string): boolean {
  const normalized = normalizeForSafety(message).trim();
  if (AMBIGUOUS_SINGLE.some((w) => normalized === normalizeForSafety(w))) return true;
  const matchedTopics = TOPIC_PATTERNS.filter(
    ([topic, patterns]) => topic !== 'today' && includesAny(message, patterns),
  ).length;
  if (matchedTopics >= 3) return true;
  return matchedTopics === 0 && includesAny(message, VAGUE_PATTERNS);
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
  // غموض حقيقي = سؤال توضيحي واحد، مش تخمين موضوع. تلميح صريح من
  // الواجهة (شريحة سريعة) بيعدي، والسلامة اتحسمت قبل النقطة دي.
  if (!request.topicHint && message.trim() && isAmbiguous(message)) {
    const isEn = context.language === 'en';
    return {
      topic: 'general',
      safety: 'normal',
      source: 'local-rules',
      canAddToRoutine: false,
      text:
        context.role === 'child'
          ? isEn
            ? 'I want to help 💛 Would you like a story, a game, or to tell me how you feel?'
            : 'أنا عايز أساعدك 💛 تحب قصة، ولا لعبة، ولا تقولّي إنت حاسس بإيه؟'
          : isEn
            ? 'So I help with the right thing: is this about routine/sleep, food, behaviour, learning, or something else?'
            : 'عشان أساعدك في الصح: الموضوع عن الروتين والنوم، ولا الأكل، ولا السلوك، ولا التعلم، ولا حاجة تانية؟',
      oneStep:
        context.role === 'child'
          ? isEn ? 'Pick one: story, game, or feelings.' : 'اختار واحدة: قصة أو لعبة أو مشاعر.'
          : isEn ? 'Reply with the closest topic and I will narrow it to one step.' : 'رد بأقرب موضوع وأنا أضيّقه لخطوة واحدة.',
    };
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
 * تصميم الربط الحي الآمن (غير مفعّل في الواجهة حاليًا — الردود محلية
 * وتجريبية، ولا ادعاء ذكاء حي):
 *
 *  1. الواجهة لا تحمل أي مفتاح API أبدًا. النداء الوحيد المسموح هو
 *     لخادم وسيط (proxy) تملكه نكبر على HTTPS عام، والمفاتيح والحدود
 *     (مصادقة/معدل/إشراف/تسجيل أدنى) تعيش على الخادم وحده.
 *  2. فحص السلامة المحلي يسبق أي إرسال: طوارئ/طبي/خصوصية/حدود طفل
 *     بتتجاوب محليًا ولا تُرسل أصلًا.
 *  3. الحمولة هي الحد الأدنى: الدور واللغة والاسم الأول وفئة عمرية
 *     تقريبية واهتمامات منظفة — لا اسم أهل، لا عنوان/مدرسة، لا ملاحظات
 *     صحية، لا بيانات تواصل، لا تاريخ ميلاد.
 *  4. رد الخادم غير موثوق: يُتحقق من شكله ويُرفض لو فيه رابط أو رقم
 *     طويل أو سعر أو جرعة، وزر الروتين للأهل فقط وفي السلامة العادية.
 *  5. أي فشل/رفض = سقوط آمن للرد المحلي، مش رسالة خطأ ولا تخمين.
 * النقل (transport) محقون عشان الاختبار بمزوّد وهمي محلي؛ من غيره
 * المزوّد يرفض بصراحة إنه غير متصل.
 */
export interface NekbaarAgentProxyPayload {
  message: string;
  topicHint?: NekbaarAgentTopic;
  context: {
    role: NekbaarAgentRole;
    language: NekbaarAgentLanguage;
    childFirstName?: string;
    ageBand: NekbaarAgeBand;
    childGender?: 'boy' | 'girl';
    childInterests?: string;
  };
}

export type NekbaarAgentTransport = (
  endpoint: string,
  payload: NekbaarAgentProxyPayload,
) => Promise<unknown>;

/** حمولة دنيا نظيفة — أو null لو الرسالة ما ينفعش تخرج من الجهاز. */
export function buildProxyPayload(request: NekbaarAgentRequest): NekbaarAgentProxyPayload | null {
  const context = cleanContext(request.context ?? ({} as NekbaarAgentContext));
  const message = typeof request.message === 'string' ? request.message.trim().slice(0, 500) : '';
  if (detectSafety(message, context.role) !== 'normal') return null;
  if (context.role === 'child' && (request.topicHint === 'store' || request.topicHint === 'health')) return null;
  return {
    message,
    topicHint: request.topicHint && KNOWN_TOPICS.includes(request.topicHint) ? request.topicHint : undefined,
    context: {
      role: context.role,
      language: context.language,
      childFirstName: context.childName,
      ageBand: ageBandOf(context),
      childGender: context.childGender,
      childInterests: context.childInterests,
    },
  };
}

const UNSAFE_REPLY_CONTENT =
  /https?:|www\.|\b[a-z0-9-]+\.(?:com|net|org|io|ly|me|co|app|xyz|info|site|online)\b|\d{7,}|[٠-٩]{7,}|(?:\d+|[٠-٩]+)\s*(?:جنيه|ريال|دولار|مل|مجم|mg|ml|cc)\b|(?:سعر|خصم|جرعة)\s*[:=]?\s*(?:\d+|[٠-٩]+)/i;

/** تحقق صارم من رد وسيط غير موثوق — null يعني ارفض واسقط للمحلي. */
export function validateProxyReply(
  raw: unknown,
  request: NekbaarAgentRequest,
): NekbaarAgentReply | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const context = cleanContext(request.context ?? ({} as NekbaarAgentContext));
  if (typeof r.text !== 'string' || typeof r.oneStep !== 'string') return null;
  const text = r.text.trim().slice(0, 1000);
  const oneStep = r.oneStep.trim().slice(0, 300);
  if (!text || !oneStep) return null;
  if (UNSAFE_REPLY_CONTENT.test(text) || UNSAFE_REPLY_CONTENT.test(oneStep)) return null;
  if (containsPrivateValue(text) || containsPrivateValue(oneStep)) return null;
  const topic = KNOWN_TOPICS.includes(r.topic as NekbaarAgentTopic)
    ? (r.topic as NekbaarAgentTopic)
    : detectTopic(request.message, request.topicHint);
  // الخادم ما يقدرش يخفّض سلامة محلية ولا يفتح متجر/صحة لطفل.
  if (context.role === 'child' && (topic === 'store' || topic === 'health')) return null;
  return {
    topic,
    safety: 'normal',
    source: 'remote-proxy',
    text,
    oneStep,
    canAddToRoutine: context.role !== 'child' && topic !== 'store' && r.canAddToRoutine === true,
  };
}

/**
 * مكان الربط الحي المستقبلي — غير مفعّل حاليًا عن قصد.
 * عند التفعيل: مرّر عنوان خادم وسيط تملكه نكبر (proxy) فقط،
 * والمفاتيح تعيش على الخادم. لا تمرّر أي مفتاح من الواجهة أبدًا.
 */
export function createRemoteNekbaarAgentProvider(
  proxyEndpoint: string,
  transport?: NekbaarAgentTransport,
): NekbaarAgentProvider {
  // بوابة HTTPS من دلوقتي: عنوان وسيط غير آمن/داخلي/ببيانات دخول مرفوض،
  // والعنوان نفسه ما بيظهرش في رسالة الخطأ عشان ما يسرّبش أي سر في رابطه.
  if (!safeHttpsUrl(proxyEndpoint)) {
    throw new Error('nekbaarAgent: remote proxy endpoint must be a public https URL.');
  }
  return {
    kind: 'remote-proxy',
    generate: async (request) => {
      if (!transport) {
        throw new Error('nekbaarAgent: live AI is not connected yet (local rules only).');
      }
      const payload = buildProxyPayload(request);
      // سلامة/خصوصية/حدود طفل: رد محلي، ولا بايت يخرج من الجهاز.
      if (!payload) return generateLocalReply(request);
      try {
        const raw = await transport(proxyEndpoint, payload);
        return validateProxyReply(raw, request) ?? generateLocalReply(request);
      } catch {
        return generateLocalReply(request);
      }
    },
  };
}

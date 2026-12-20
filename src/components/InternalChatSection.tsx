import React, { useEffect, useRef, useState } from 'react';
import { LanguageCode, getEmptyStateCopy, sanitizeUserText } from '../domain/familySpaceCore';
import { getCardBackgroundSpec } from '../domain/cardBackgrounds';
import { FriendlyEmptyState, PrimaryCtaButton, SoftFilledIcon } from './DesignSystem';

interface ChatMessage {
  id: number;
  sender: 'me' | 'other';
  senderNameAr: string;
  senderNameEn: string;
  textAr: string;
  textEn: string;
  timestamp: string;
}

interface ChatThread {
  id: string;
  category: 'doctor' | 'nursery' | 'family';
  participantNameAr: string;
  participantNameEn: string;
  roleTitleAr: string;
  roleTitleEn: string;
  scopedChildAr: string;
  scopedChildEn: string;
  onlineStatusAr: string;
  onlineStatusEn: string;
  unreadCount: number;
  messages: ChatMessage[];
}

const INITIAL_CHAT_THREADS: ChatThread[] = [
  {
    id: 'thread-nursery',
    category: 'nursery',
    participantNameAr: 'أ. ريم — مشرفة حضانة (نموذج معاينة)',
    participantNameEn: 'Ms. Reem — Nursery supervisor (preview example)',
    roleTitleAr: 'مشرفة فصل الحضانة والخيال (نموذج معاينة)',
    roleTitleEn: 'Nursery Supervisor (preview example)',
    scopedChildAr: 'ليلى (٤ سنوات)',
    scopedChildEn: 'Laila (4 yrs)',
    onlineStatusAr: 'نموذج محادثة · مش متصلة دلوقتي',
    onlineStatusEn: 'Sample conversation · not online',
    unreadCount: 1,
    messages: [
      {
        id: 1,
        sender: 'other',
        senderNameAr: 'أ. ريم',
        senderNameEn: 'Ms. Reem',
        textAr: 'صباح الخير يا مريم وأحمد 🌸 ليلى فطرت كويس النهاردة، واستمتعت أوي بالرسم بالألوان المائية ومسرح العرايس.',
        textEn: 'Good morning Maryam & Ahmad! Laila finished her entire breakfast today and happily joined watercolor painting and puppet theater.',
        timestamp: '10:45 AM',
      },
      {
        id: 2,
        sender: 'me',
        senderNameAr: 'أحمد ومريم (ولي الأمر)',
        senderNameEn: 'Ahmad & Maryam (Parents)',
        textAr: 'شكرًا أوي يا أستاذة ريم على المتابعة الحلوة، شاركت صحابها حكايتها الجديدة؟',
        textEn: 'Thank you so much Ms. Reem! Did she share her new imaginative story with her friends?',
        timestamp: '12:15 PM',
      },
      {
        id: 3,
        sender: 'other',
        senderNameAr: 'أ. ريم',
        senderNameEn: 'Ms. Reem',
        textAr: 'أيوه، حكت لهم قصة الفراشة الملونة واستمتعت بيومها.',
        textEn: 'Yes, she told them the colorful butterfly story and enjoyed her day.',
        timestamp: '01:20 PM',
      },
    ],
  },
  {
    id: 'thread-doctor',
    category: 'doctor',
    participantNameAr: 'جهة طبية — نموذج محادثة',
    participantNameEn: 'Healthcare Provider — Sample Conversation',
    roleTitleAr: 'تواصل مع مقدم الرعاية الصحية',
    roleTitleEn: 'Healthcare provider contact',
    scopedChildAr: 'حمزة وليلى ويوسف',
    scopedChildEn: 'Hamza, Laila & Youssef',
    onlineStatusAr: 'نموذج محادثة · الرد مش بيتم من هنا لسه',
    onlineStatusEn: 'Sample conversation · replies are not handled here yet',
    unreadCount: 0,
    messages: [
      {
        id: 10,
        sender: 'other',
        senderNameAr: 'جهة طبية',
        senderNameEn: 'Healthcare Provider',
        textAr: 'مرحبًا بكم. هذه رسالة توضيحية لشكل التواصل داخل التطبيق؛ المواعيد الفعلية لا تُؤكَّد إلا من الجهة الطبية.',
        textEn: 'Hello! This is a sample message showing how in-app communication may look. Actual appointments must be confirmed by the healthcare provider.',
        timestamp: 'أمس',
      },
    ],
  },
  {
    id: 'thread-coparent',
    category: 'family',
    participantNameAr: 'أحمد ومريم (ركن تناغم الوالدين)',
    participantNameEn: 'Ahmad & Maryam (Co-Parenting Sync)',
    roleTitleAr: 'الحساب العائلي المشترك',
    roleTitleEn: 'Unified Family Account',
    scopedChildAr: 'كل الأطفال (حمزة وليلى ويوسف)',
    scopedChildEn: 'All Children (Hamza, Laila & Youssef)',
    onlineStatusAr: 'نموذج محادثة',
    onlineStatusEn: 'Sample conversation',
    unreadCount: 0,
    messages: [
      {
        id: 20,
        sender: 'other',
        senderNameAr: 'أحمد',
        senderNameEn: 'Ahmad',
        textAr: 'خلصت تمرين الكورة والسباحة مع يوسف، وهنقرأ قصة بالليل مع ليلى ونجهز حمزة للقيلولة أول ما نرجع البيت إن شاء الله.',
        textEn: 'Finished football and swimming practice with Youssef! We will read the bedtime story with Laila and settle Hamza as soon as we get home.',
        timestamp: '06:10 PM',
      },
    ],
  },
];

const isChatThread = (value: unknown): value is ChatThread => {
  if (!value || typeof value !== 'object') return false;
  const thread = value as Partial<ChatThread>;
  const shortText = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;
  return shortText(thread.id, 80)
    && (thread.category === 'doctor' || thread.category === 'nursery' || thread.category === 'family')
    && shortText(thread.participantNameAr, 160)
    && shortText(thread.participantNameEn, 160)
    && shortText(thread.roleTitleAr, 200)
    && shortText(thread.roleTitleEn, 200)
    && shortText(thread.scopedChildAr, 160)
    && shortText(thread.scopedChildEn, 160)
    && shortText(thread.onlineStatusAr, 160)
    && shortText(thread.onlineStatusEn, 160)
    && typeof thread.unreadCount === 'number'
    && Number.isFinite(thread.unreadCount)
    && thread.unreadCount >= 0
    && thread.unreadCount <= 999
    && Array.isArray(thread.messages)
    && thread.messages.length <= 200
    && thread.messages.every((message) => Boolean(message)
      && typeof message === 'object'
      && typeof (message as ChatMessage).id === 'number'
      && Number.isFinite((message as ChatMessage).id)
      && ((message as ChatMessage).sender === 'me' || (message as ChatMessage).sender === 'other')
      && shortText((message as ChatMessage).senderNameAr, 120)
      && shortText((message as ChatMessage).senderNameEn, 120)
      && shortText((message as ChatMessage).textAr, 1000)
      && shortText((message as ChatMessage).textEn, 1000)
      && shortText((message as ChatMessage).timestamp, 40));
};

interface InternalChatSectionProps {
  language: LanguageCode;
  darkMode?: boolean;
  onShowToast: (msg: string) => void;
  initialPersistedState?: Record<string, unknown>;
  onPersistState?: (value: Record<string, unknown>) => void;
}

export const InternalChatSection: React.FC<InternalChatSectionProps> = ({
  language,
  darkMode = false,
  onShowToast,
  initialPersistedState,
  onPersistState,
}) => {
  const isEn = language === 'en';
  const restoreThreads = (value: unknown): ChatThread[] => {
    if (!Array.isArray(value)) return INITIAL_CHAT_THREADS;
    const seen = new Set<string>();
    const restored = value.slice(0, 100).filter(isChatThread)
      .filter((thread) => !seen.has(thread.id) && seen.add(thread.id))
      .slice(0, 20)
      .map((thread) => {
        const messageSeen = new Set<number>();
        return { ...thread, messages: thread.messages.filter((m) => !messageSeen.has(m.id) && messageSeen.add(m.id)) };
      });
    return restored.length ? restored : INITIAL_CHAT_THREADS;
  };
  const [threads, setThreads] = useState<ChatThread[]>(() => restoreThreads(initialPersistedState?.threads));
  const messageInputRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesViewportRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchHadFocusRef = useRef(false);
  const savingMessageRef = useRef(false);
  // آخر حالة محفوظة عندنا، عشان حفظ جديد ما يرجّعش مفاتيح قديمة فوق أحدث.
  const persistedRef = useRef<Record<string, unknown>>(initialPersistedState || {});
  const [activeThreadId, setActiveThreadId] = useState<string>('thread-nursery');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'doctor' | 'nursery' | 'family'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  // المسودات ذاكرة جلسة بس: ما بتتحفظش في الحالة المتزامنة ولا ترجع بعد تحديث.
  const [messageDrafts, setMessageDrafts] = useState<Record<string, string>>({});
  // عزل حساب/أسرة: حالة محفوظة جديدة غير اللي بعتّناها = حساب تاني؛
  // محادثات ومسودات السابق ما تظهرش ولا تتحفظ على الجديد.
  const lastPersistedRef = useRef<Record<string, unknown> | undefined>(initialPersistedState);
  const persistState = (value: Record<string, unknown>) => {
    // أي مسودة قديمة محفوظة من نسخة سابقة بتتشال من أول حفظ جاي.
    const { drafts: _legacyDrafts, ...rest } = value;
    persistedRef.current = rest;
    lastPersistedRef.current = rest;
    onPersistState?.(rest);
  };
  useEffect(() => {
    if (initialPersistedState === lastPersistedRef.current) return;
    lastPersistedRef.current = initialPersistedState;
    persistedRef.current = initialPersistedState || {};
    setThreads(restoreThreads(initialPersistedState?.threads));
    setMessageDrafts({});
    setActiveThreadId('thread-nursery');
    setCategoryFilter('all');
    setSearchQuery('');
    setChatsArchived(false);
    // restore helpers ثابتة منطقيًا؛ الأثر لتبديل الحالة المحفوظة بس.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPersistedState]);
  const [chatsArchived, setChatsArchived] = useState<boolean>(false);
  const emptyChatCopy = getEmptyStateCopy('chats', language);

  const filteredThreads = chatsArchived
    ? []
    : threads.filter((t) => {
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        const hay = `${t.participantNameAr} ${t.participantNameEn} ${t.roleTitleAr} ${t.roleTitleEn} ${t.scopedChildAr} ${t.scopedChildEn} ${t.messages.slice(-50).map((m) => `${m.textAr} ${m.textEn}`).join(' ')}`.toLowerCase();
        return hay.includes(q);
      });

  const activeThread =
    filteredThreads.find((t) => t.id === activeThreadId) || filteredThreads[0] || null;
  // مسودة كل محادثة لوحدها: كلام موجه للحضانة ما يتحفظش عند الطبيب بالغلط.
  const messageInput = activeThread ? messageDrafts[activeThread.id] || '' : '';
  const setMessageInput = (value: string) => {
    if (!activeThread) return;
    const nextDrafts = Object.fromEntries(
      Object.entries({ ...messageDrafts, [activeThread.id]: value.slice(0, 500) }).slice(-20),
    ) as Record<string, string>;
    setMessageDrafts(nextDrafts);
  };

  // المحادثة المعروضة فعلًا ما تفضلش «غير مقروءة» بعد تحديث الصفحة.
  useEffect(() => {
    if (!activeThread || activeThread.unreadCount === 0) return;
    const nextThreads = threads.map((t) => t.id === activeThread.id ? { ...t, unreadCount: 0 } : t);
    setThreads(nextThreads);
    persistState({ ...persistedRef.current, threads: nextThreads });
    // threads/onPersistState مقصودين برّه: الأثر لما المحادثة المعروضة تتغيّر بس.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeThread?.id, activeThread?.unreadCount]);

  const nearBottomRef = useRef(true);
  const lastThreadRef = useRef<string | null>(null);
  useEffect(() => {
    const viewport = messagesViewportRef.current;
    if (!viewport || !activeThread) return;
    const switched = lastThreadRef.current !== activeThread.id;
    const last = activeThread.messages[activeThread.messages.length - 1];
    if (switched || nearBottomRef.current || last?.sender === 'me') {
      viewport.scrollTop = viewport.scrollHeight;
      nearBottomRef.current = true;
    }
    lastThreadRef.current = activeThread.id;
  }, [activeThread?.id, activeThread?.messages.length]);

  const handleDeleteMyMessage = (messageId: number) => {
    if (!activeThread) return;
    const nextThreads = threads.map((th) => th.id === activeThread.id
      ? { ...th, messages: th.messages.filter((m) => !(m.id === messageId && m.sender === 'me')) }
      : th);
    setThreads(nextThreads);
    persistState({ ...persistedRef.current, threads: nextThreads });
    onShowToast(isEn ? 'Your message was deleted from your family space.' : 'اتحذفت رسالتكم من مساحة أسرتكم.');
  };

  const handleSendMessage = (customText?: string) => {
    // دوسة مزدوجة في نفس اللحظة ما تحفظش الرسالة مرتين.
    if (savingMessageRef.current) return;
    savingMessageRef.current = true;
    queueMicrotask(() => { savingMessageRef.current = false; });
    const text = sanitizeUserText(customText ?? messageInput, 500);
    if (!activeThread) return;
    if (!text) {
      onShowToast(isEn ? 'Write a little message first, then save it here.' : 'اكتبوا رسالة صغيرة الأول، وبعدها احفظوها هنا.');
      return;
    }

    const userMsg: ChatMessage = {
      // معرّف فريد جوه المحادثة حتى لو اتبعتت ردود سريعة ورا بعض.
      id: Math.max(0, ...activeThread.messages.map((m) => m.id)) + 1,
      sender: 'me',
      senderNameAr: 'أنت (ولي الأمر)',
      senderNameEn: 'You (Parent)',
      textAr: text,
      textEn: text,
      timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    };

    const nextThreads = threads.map((th) =>
      th.id === activeThread.id
        ? {
            ...th,
            unreadCount: 0,
            // سقف الاستعادة ٢٠٠ رسالة؛ الأقدم يخرج بهدوء بدل ما المحادثة كلها تقع.
            messages: [...th.messages, userMsg].slice(-200),
          }
        : th
    );
    setThreads(nextThreads);
    persistState({ ...persistedRef.current, threads: nextThreads });
    setMessageInput('');
    messageInputRef.current?.focus({ preventScroll: true });
    onShowToast(onPersistState
      ? (isEn ? 'Saved in your shared family space — the other parent may see it; it was not sent to the doctor, nursery, or outside your family.' : 'اتحفظت رسالتكم داخل مساحة أسرتكم المشتركة وممكن ولي الأمر الآخر يشوفها — ما وصلتش للطبيب أو الحضانة أو برّه الأسرة.')
      : (isEn ? 'Message shown here for now — it is not saved after leaving this screen, and was not sent.' : 'رسالتكم ظاهرة هنا دلوقتي، ومش محفوظة بعد ما تسيبوا الشاشة، ولسه ما اتبعتتش.'));
  };

  return (
    <section className="space-y-5" aria-label={isEn ? 'Internal Family & Provider Chat' : 'المحادثات الداخلية والرسائل'}>
      {/* Image Background Hero & Category Filter Tabs Bar */}
      <div
        className="image-bg-card rounded-[24px] p-5 space-y-4"
        style={{ backgroundImage: getCardBackgroundSpec('chat', darkMode).backgroundImageCss }}
      >
        <div className="flex flex-col items-center justify-center text-center gap-2">
          <span className="image-card-badge px-3 py-1 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5">
            <SoftFilledIcon id="shield" size={24} />
            <span>{isEn ? 'Family Messages · Child-Specific Access' : 'رسائل الأسرة · كل محادثة خاصة بطفل'}</span>
          </span>
          <h2 className="section-heading-centered image-card-title">
            {isEn ? 'Family & Care Team Messages' : 'رسائل الأسرة ومقدمي الرعاية'}
          </h2>
          <p className="image-card-subtitle text-xs font-semibold max-w-xl">
            {isEn ? 'Welcome — these are preview conversations. A message you save stays in your shared family space and may be visible to the other parent; it is not sent to the doctor, the nursery, or anyone outside your family.' : 'أهلاً بيكم — دي محادثات للمعاينة. الرسالة اللي تحفظوها بتفضل داخل مساحة أسرتكم المشتركة، وممكن تظهر لولي الأمر الآخر، ومش بتوصل للطبيب أو الحضانة أو أي حد برّه الأسرة.'}
          </p>
        </div>

        <div role="group" aria-label={isEn ? 'Conversation filters' : 'تصفية المحادثات'} className="flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl bg-white/95 border border-white/80 max-w-xl mx-auto shadow-2xs">
          {[
            { id: 'all', labelAr: 'الكل', labelEn: 'All' },
            { id: 'nursery', labelAr: 'الحضانة', labelEn: 'Nursery' },
            { id: 'doctor', labelAr: 'العيادات', labelEn: 'Doctors' },
            { id: 'family', labelAr: 'الأسرة', labelEn: 'Family' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id as typeof categoryFilter)}
              aria-pressed={categoryFilter === tab.id}
              className={`min-h-11 px-3 py-1 rounded-lg text-[11px] font-extrabold motion-safe:transition-colors whitespace-nowrap cursor-pointer ${
                categoryFilter === tab.id
                  ? 'bg-[#FF8C61] text-[#431407] shadow-2xs'
                  : 'text-slate-700 hover:bg-orange-50'
              }`}
            >
              {isEn ? tab.labelEn : tab.labelAr}
            </button>
          ))}
          <button
            id="toggle-empty-chats-btn"
            type="button"
            aria-pressed={chatsArchived}
            onClick={() => {
              const next = !chatsArchived;
              setChatsArchived(next);
              onShowToast(
                next
                  ? isEn
                    ? 'Conversations hidden here for now'
                    : 'اتخفت المحادثات هنا مؤقتًا للمعاينة'
                  : isEn
                  ? 'Conversations shown again'
                  : 'رجعت المحادثات تظهر تاني'
              );
            }}
            className="min-h-11 px-3 py-1 rounded-lg text-[11px] font-extrabold border border-orange-200 bg-orange-50 text-orange-950 hover:bg-orange-100 motion-safe:transition-colors whitespace-nowrap cursor-pointer"
          >
            {chatsArchived
              ? isEn
                ? 'Show Chats'
                : 'عرض المحادثات'
              : isEn
              ? 'Hide preview chats'
              : 'إخفاء محادثات المعاينة'}
          </button>
        </div>
      </div>

      {filteredThreads.length === 0 ? (
        <div className="space-y-3">
          {searchQuery.trim() && (
            <div className="flex items-center gap-1.5">
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                maxLength={80}
                autoFocus={searchHadFocusRef.current}
                onFocus={(e) => { searchHadFocusRef.current = true; const end = e.currentTarget.value.length; e.currentTarget.setSelectionRange(end, end); }}
                onBlur={() => { searchHadFocusRef.current = false; }}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? '🔍 Search conversations...' : '🔍 ابحث في المحادثات...'}
                aria-label={isEn ? 'Search conversations' : 'البحث في المحادثات'}
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 py-2 text-xs font-semibold text-[var(--color-text)]"
              />
              <button type="button" onClick={() => { setSearchQuery(''); searchInputRef.current?.focus({ preventScroll: true }); }} aria-label={isEn ? 'Clear conversation search' : 'مسح بحث المحادثات'} className="min-h-11 min-w-11 shrink-0 rounded-xl bg-[var(--color-control-muted)] text-sm font-black text-[var(--color-text)]">×</button>
            </div>
          )}
        <FriendlyEmptyState
          id="empty-chats-state"
          iconId="shield"
          tone="sky"
          title={searchQuery.trim() ? (isEn ? 'No conversation matches that search' : 'مفيش محادثة مطابقة لبحثكم') : emptyChatCopy.title}
          subtitle={searchQuery.trim() ? (isEn ? 'Try a shorter name, or clear the search to see everyone again.' : 'جرّبوا اسم أقصر، أو امسحوا البحث عشان تشوفوا الكل تاني.') : emptyChatCopy.subtitle}
          actionLabel={searchQuery.trim() ? (isEn ? 'Clear search' : 'مسح البحث') : chatsArchived ? (isEn ? 'Show chats' : 'عرض المحادثات') : emptyChatCopy.actionLabel}
          onAction={() => {
            setChatsArchived(false);
            setCategoryFilter('all');
            setSearchQuery('');
            window.requestAnimationFrame(() => searchInputRef.current?.focus({ preventScroll: true }));
            onShowToast(
              isEn
                ? 'Conversations shown again'
                : 'رجعت المحادثات تظهر تاني'
            );
          }}
        />
        </div>
      ) : (
        /* Two-Column Messaging Workspace */
        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-5 items-stretch">
          {/* Conversation List */}
          <div className="rounded-[24px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-3.5 space-y-2.5 shadow-2xs">
            <div className="flex items-center justify-between px-2 py-0.5 text-xs font-extrabold text-[var(--color-muted)]">
              <span>{isEn ? 'Conversations' : 'المحادثات'}</span>
              <span className="text-[11px] font-bold text-[var(--color-muted)]">
                {isEn ? 'Preview conversations' : 'محادثات للمعاينة'}
              </span>
            </div>
            {searchQuery.trim() && <span role="status" className="sr-only">{isEn ? `${filteredThreads.length} matching conversations` : `${filteredThreads.length} محادثة مطابقة`}</span>}
            <div className="flex items-center gap-1.5">
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              maxLength={80}
              onFocus={() => { searchHadFocusRef.current = true; }}
              onBlur={() => { searchHadFocusRef.current = false; }}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isEn ? '🔍 Search conversations...' : '🔍 ابحث في المحادثات...'}
              aria-label={isEn ? 'Search conversations' : 'البحث في المحادثات'}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 py-2 text-xs font-semibold text-[var(--color-text)]"
            />
            {searchQuery && (
              <button type="button" onClick={() => { setSearchQuery(''); searchInputRef.current?.focus({ preventScroll: true }); }} aria-label={isEn ? 'Clear conversation search' : 'مسح بحث المحادثات'} className="min-h-11 min-w-11 shrink-0 rounded-xl bg-[var(--color-control-muted)] text-sm font-black text-[var(--color-text)]">×</button>
            )}
            </div>
          {filteredThreads.map((thread) => {
            const isSelected = thread.id === activeThread?.id;
            const lastMsg = thread.messages[thread.messages.length - 1];
            return (
              <button
                key={thread.id}
                type="button"
                aria-current={isSelected ? 'true' : undefined}
                aria-label={`${isEn ? thread.participantNameEn : thread.participantNameAr} — ${isEn ? `Scope: ${thread.scopedChildEn}` : `المحادثة تخص: ${thread.scopedChildAr}`}${thread.unreadCount > 0 ? (isEn ? ` — ${thread.unreadCount} unread` : ` — ${thread.unreadCount} غير مقروءة`) : ''}`}
                onClick={() => {
                  setActiveThreadId(thread.id);
                  if (thread.unreadCount > 0) {
                    const nextThreads = threads.map((t) =>
                      t.id === thread.id ? { ...t, unreadCount: 0 } : t
                    );
                    setThreads(nextThreads);
                    // «اتقرت» تتسجل زي الرسايل، ما ترجعش غير مقروءة بعد تحديث.
                    persistState({ ...persistedRef.current, threads: nextThreads });
                  }
                }}
                className={`w-full p-3.5 rounded-2xl border text-start motion-safe:transition-colors space-y-1 cursor-pointer ${
                  isSelected
                    ? 'border-blue-600 dark:border-[#38BDF8] bg-sky-50/90 dark:bg-[#142430] shadow-2xs'
                    : 'border-transparent hover:bg-[var(--color-control-muted)] dark:hover:bg-[#142430]/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 flex-1 text-xs font-extrabold text-[var(--color-text)] truncate">
                    {isEn ? thread.participantNameEn : thread.participantNameAr}
                  </span>
                  {thread.unreadCount > 0 && (
                    <span aria-label={isEn ? `${thread.unreadCount} unread` : `${thread.unreadCount} غير مقروءة`} className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[11px] font-extrabold leading-4 tabular-nums">
                      {thread.unreadCount}
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-bold text-blue-800 dark:text-[#7DD3FC] truncate">
                  🔒 {isEn ? `Scope: ${thread.scopedChildEn}` : `المحادثة تخص: ${thread.scopedChildAr}`}
                </div>
                {lastMsg && (
                  <p className="text-xs text-[var(--color-muted)] line-clamp-1">
                    {isEn ? lastMsg.textEn : lastMsg.textAr}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {/* Active Chat Screen */}
        {activeThread && (
          <div className="rounded-[24px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] flex flex-col justify-between min-h-[460px] overflow-hidden shadow-2xs">
            {/* Chat Header */}
            <div className="p-4 border-b border-[var(--color-border)] dark:border-[#1E3646] bg-sky-50/60 dark:bg-[#142430] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[var(--color-text)]">
                  {isEn ? activeThread.participantNameEn : activeThread.participantNameAr}
                </h3>
                <div className="text-xs font-semibold text-[var(--color-muted)]">
                  {isEn ? activeThread.roleTitleEn : activeThread.roleTitleAr} ·{' '}
                  <span className="font-bold">
                    {isEn ? 'Preview conversation · not online' : 'محادثة معاينة · مش متصلة دلوقتي'}
                  </span>
                </div>
              </div>
              <div className="text-[11px] font-extrabold text-blue-900 dark:text-[#7DD3FC] bg-white dark:bg-[#101D26] border border-sky-200 dark:border-[#1E3646] px-3 py-1 rounded-xl shadow-2xs">
                🛡️ {isEn ? activeThread.scopedChildEn : activeThread.scopedChildAr}
              </div>
            </div>

            {/* Messages Viewport */}
            <div ref={messagesViewportRef} onScroll={(e) => { const el = e.currentTarget; nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }} role="log" aria-live="polite" aria-relevant="additions" tabIndex={0} aria-label={isEn ? 'Conversation messages (preview)' : 'رسائل المحادثة (معاينة)'} className="p-4 space-y-3 flex-1 overflow-y-auto overscroll-contain max-h-[330px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600">
              {activeThread.messages.map((msg) => {
                const isMe = msg.sender === 'me';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                        isMe
                          ? 'bg-blue-600 text-white rounded-ee-xs'
                          : 'bg-sky-50/80 dark:bg-[#142430] border border-sky-100 dark:border-[#1E3646] text-[var(--color-text)] rounded-es-xs'
                      }`}
                    >
                      <div className="font-extrabold text-[11px] mb-0.5 break-words">
                        {isEn ? msg.senderNameEn : msg.senderNameAr}
                      </div>
                      <div className="font-medium break-words">{isEn ? msg.textEn : msg.textAr}</div>
                    </div>
                    <span className="mt-1 flex items-center gap-2 px-1">
                      <span dir="auto" className="text-[11px] text-[var(--color-muted)] tabular-nums">
                        {msg.timestamp}
                      </span>
                      {isMe && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMyMessage(msg.id)}
                          aria-label={isEn ? 'Delete my message' : 'حذف رسالتي'}
                          className="min-h-11 px-2 text-[11px] font-extrabold text-red-700 dark:text-red-300 underline underline-offset-2 cursor-pointer"
                        >
                          {isEn ? 'Delete my message' : 'حذف رسالتي'}
                        </button>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Quick Reply Chips & Input Composer */}
            <div className="p-4 border-t border-[var(--color-border)] dark:border-[#1E3646] space-y-2.5 bg-[var(--color-surface)] dark:bg-[#101D26]">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  isEn ? 'Thank you for the update! 🌸' : 'شكرًا جزيلًا على المتابعة 🌸',
                  isEn ? 'On our way for pickup 🚗' : 'نحن في الطريق للاستلام الآن 🚗',
                  isEn ? 'Share today’s meal note 🍎' : 'ملاحظة وجبة الغداء اليوم 🍎',
                ].map((quick, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={isEn ? `Use quick reply: ${quick}` : `استخدام رد سريع: ${quick}`}
                    onClick={() => {
                      const next = messageInput.trim() ? `${messageInput.trim()} ${quick}` : quick;
                      if (next.length > 500) {
                        onShowToast(isEn ? 'That quick reply would pass the 500-character limit — shorten the draft first.' : 'الرد السريع ده هيعدّي حد ٥٠٠ حرف — قصّروا المسودة الأول.');
                      } else {
                        setMessageInput(next);
                      }
                      messageInputRef.current?.focus({ preventScroll: true });
                    }}
                    className="min-h-11 max-w-full break-words px-3 py-1.5 rounded-xl text-start text-[11px] font-extrabold leading-5 bg-sky-50 dark:bg-[#142430] border border-sky-200/70 dark:border-[#1E3646] text-sky-950 dark:text-[#7DD3FC] hover:bg-sky-100 motion-safe:transition-colors cursor-pointer"
                  >
                    {quick}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <textarea
                  ref={messageInputRef}
                  rows={2}
                  maxLength={500}
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={
                    isEn
                      ? 'Write a preview message...'
                      : 'اكتبوا رسالة للمعاينة هنا...'
                  }
                  aria-label={isEn ? 'Type a message' : 'اكتب رسالتك'}
                  aria-describedby="chat-composer-hint"
                  className="min-h-11 min-w-0 flex-1 resize-y rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] px-4 py-2.5 text-xs leading-5 sm:text-sm font-semibold text-[var(--color-text)]"
                />
                <PrimaryCtaButton
                  variant="blue"
                  size="md"
                  onClick={() => handleSendMessage()}
                >
                  {isEn ? 'Save message' : 'حفظ الرسالة'}
                </PrimaryCtaButton>
              </div>
              <p id="chat-composer-hint" className="text-[11px] font-semibold leading-5 text-[var(--color-muted)]">
                {isEn ? 'Enter saves in your shared family space (the other parent may see it; never sent to the doctor, nursery, or outside your family). Shift+Enter adds a line. Drafts stay in this session only.' : 'Enter بيحفظ داخل مساحة أسرتكم المشتركة (وممكن ولي الأمر الآخر يشوفها، ومش بتوصل للطبيب أو الحضانة أو برّه الأسرة)، وShift+Enter بينزّل سطر. المسودة في الجلسة دي بس ومش بتتحفظ.'}
                {messageInput.length > 400 ? ` ${messageInput.length}/500` : ''}
              </p>
            </div>
          </div>
        )}
      </div>
      )}
    </section>
  );
};

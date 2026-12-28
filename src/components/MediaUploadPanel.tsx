import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { CheckCircle2, LoaderCircle, UploadCloud, XCircle } from 'lucide-react';
import { supabaseClient } from '../services/supabaseService';
import { InternalVideoPlayer } from './InternalVideoPlayer';
import { NekbaarAgentMoment, useNekbaarAgentProfile } from './NekbaarAgentAvatar';

type MediaAsset = {
  id: string;
  asset_code: string;
  title: string;
  description: string | null;
  category: string;
  storage_path: string;
  poster_path: string | null;
  approval_status: 'draft' | 'pending_review' | 'approved' | 'rejected' | 'archived';
  file_size_bytes: number;
  created_at: string;
  owner_type: 'platform' | 'partner';
  partner_id?: string | null;
};

type MediaUploadPanelProps = {
  ownerType: 'platform' | 'partner';
  partnerId?: string;
  language?: 'ar' | 'en';
  allowUpload?: boolean;
  allowModeration?: boolean;
};

// Same identity, allowing first auth resolution ('?' -> the operator).
const sameIdentity = (a: string, b: string) => a === b
  || (a.startsWith('?|') && b.slice(b.indexOf('|')) === a.slice(1))
  || (b.startsWith('?|') && a.slice(a.indexOf('|')) === b.slice(1));

const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

// Auth-user identity, shared module-wide: one subscription serves every
// mounted panel/card, and a user switch is seen even when this component
// never unmounts (same partner/product, different signed-in user).
// undefined = not resolved yet (first resolution is not a switch).
type AuthUserId = string | null | undefined;
let sharedAuthUserId: AuthUserId = undefined;
let sharedAuthStarted = false;
const sharedAuthListeners = new Set<(value: AuthUserId) => void>();
const publishAuthUserId = (next: AuthUserId) => {
  if (next === sharedAuthUserId) return;
  sharedAuthUserId = next;
  sharedAuthListeners.forEach((listener) => listener(next));
};
const ensureSharedAuth = () => {
  if (sharedAuthStarted) return;
  sharedAuthStarted = true;
  if (!supabaseClient) { publishAuthUserId(null); return; }
  let eventSeen = false;
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    eventSeen = true;
    publishAuthUserId(session?.user?.id || null);
  });
  supabaseClient.auth.getSession()
    .then(({ data }) => { if (!eventSeen) publishAuthUserId(data.session?.user?.id || null); })
    .catch(() => { if (!eventSeen) publishAuthUserId(null); });
};
const useAuthUserId = (): AuthUserId => {
  const [authUserId, setAuthUserId] = useState<AuthUserId>(sharedAuthUserId);
  useEffect(() => {
    ensureSharedAuth();
    setAuthUserId(sharedAuthUserId);
    const listener = (value: AuthUserId) => setAuthUserId(value);
    sharedAuthListeners.add(listener);
    return () => { sharedAuthListeners.delete(listener); };
  }, []);
  return authUserId;
};

const normalizeSearch = (value: string) => value
  .toLocaleLowerCase()
  .normalize('NFKD')
  .replace(/[\u0300-\u036f\u064b-\u065f\u0640\u0670\u06d6-\u06ed]/g, '').replace(/ی/g,'ي').replace(/[کگ]/g,'ك').replace(/چ/g,'ج').replace(/پ/g,'ب').replace(/ڤ/g,'ف').replace(/ء/g,'')
  .replace(/[ٱأإآ]/g, 'ا')
  .replace(/ى/g, 'ي')
  .replace(/ة/g, 'ه')
  .replace(/ؤ/g, 'و')
  .replace(/ئ/g, 'ي')
  .replace(/[٠-٩۰-۹]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit) >= 0 ? '٠١٢٣٤٥٦٧٨٩'.indexOf(digit) : '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
  .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
  // «الفيديو» and «فيديو» are the same search (definite article dropped).
  // «والألعاب»/«باللعبة»/«للأطفال» = «ألعاب»/«لعبة»/«أطفال»: drop a glued
  // conjunction/preposition before the article, then the article itself.
  .replace(/(^|\s)[وفبلك](?=ال\p{L}{2,})/gu, '$1')
  .replace(/(^|\s)لل(?=\p{L}{2,})/gu, '$1ال')
  .replace(/(^|\s)ال(?!له(?=\s|$))(?=\p{L}{2,})/gu, '$1')
  // Twice: «والألعاب»/«الألعاب»/«ألعاب» all land on the same token.
  .replace(/(^|\s)ال(?!له(?=\s|$))(?=\p{L}{2,})/gu, '$1')
  .replace(/(^|\s)ال(?=\s|$)/g, '$1');

const statusText = (status: MediaAsset['approval_status'], en: boolean) => ({
  draft: en ? 'Draft' : 'مسودة',
  pending_review: en ? 'Pending review' : 'بانتظار المراجعة',
  approved: en ? 'Reviewed' : 'تمت مراجعته',
  rejected: en ? 'Rejected' : 'مرفوض',
  archived: en ? 'Archived' : 'مؤرشف',
}[status] || (en ? 'Status recorded' : 'حالة مسجلة'));

export const MediaUploadPanel: React.FC<MediaUploadPanelProps> = ({
  ownerType,
  partnerId,
  language = 'ar',
  allowUpload = true,
  allowModeration = false,
}) => {
  const en = language === 'en';
  const authUserId = useAuthUserId();
  const { profile: agentProfile, motionEnabled } = useNekbaarAgentProfile();
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('parenting');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  // Busy/reviewing are scoped to the identity that started them: switching
  // partner/user mid-operation must not lock the new panel.
  const [busyIdentities, setBusyIdentities] = useState<ReadonlySet<string>>(new Set());
  const [reviewing, setReviewing] = useState<ReadonlyMap<string, string>>(new Map());
  const [confirmRejectId, setConfirmRejectId] = useState<string | null>(null);
  const [assetQuery, setAssetQuery] = useState('');
  const [visibleAssetCount, setVisibleAssetCount] = useState(6);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const libraryHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const refreshButtonRef = useRef<HTMLButtonElement | null>(null);
  const uploadButtonRef = useRef<HTMLButtonElement | null>(null);
  const panelId = useId().replace(/:/g, '');
  // Instant locks (state alone allows a same-tick double submit to insert
  // twice) and a load sequence so a slow older response never overwrites a
  // newer list — or another partner's list after an identity switch.
  const busyIdentitiesRef = useRef(new Set<string>());
  const reviewingIdentitiesRef = useRef(new Set<string>());
  const isBusyIdentity = (id: string) => [...busyIdentitiesRef.current].some((entry) => sameIdentity(entry, id));
  const isReviewingIdentity = (id: string) => [...reviewingIdentitiesRef.current].some((entry) => sameIdentity(entry, id));
  const loadSeqRef = useRef(0);
  const fileInputId = useId();
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string; detail?: string } | null>(null);

  // Full identity: owner/partner AND the signed-in user. Same partner under
  // another user is a different panel — nothing of the previous user stays.
  const identity = `${authUserId === undefined ? '?' : authUserId || ''}|${ownerType}|${partnerId || ''}`;
  const identityRef = useRef(identity);
  identityRef.current = identity;
  const busy = [...busyIdentities].some((entry) => sameIdentity(entry, identity));
  const reviewingId = [...reviewing.entries()].find(([entry]) => sameIdentity(entry, identity))?.[1] ?? null;

  const loadAssets = useCallback(async (): Promise<boolean> => {
    // Wait for the auth identity: loading under an unknown user could paint
    // the previous user's list for a frame (or longer on a slow switch).
    if (authUserId === undefined) { setLoading(true); return false; }
    const seq = ++loadSeqRef.current;
    const isCurrent = () => loadSeqRef.current === seq;
    if (!supabaseClient) {
      if (!isCurrent()) return false;
      setLoading(false);
      setMessage({ kind: 'error', text: en ? 'The video service is unavailable right now.' : 'خدمة الفيديوهات مش متاحة دلوقتي.', detail: en ? 'This does not mean the library is empty — try Refresh in a moment.' : 'ده مش معناه إن المكتبة فاضية، جرّب «تحديث» بعد شوية.' });
      return false;
    }
    setLoading(true);
    try {
      let query = supabaseClient
        .from('media_assets')
        .select('id,asset_code,title,description,category,storage_path,poster_path,approval_status,file_size_bytes,created_at,owner_type,partner_id')
        .order('created_at', { ascending: false })
        .limit(40);
      // Filter before the limit: a partner's newest 40, not whichever of
      // theirs happen to sit inside the platform-wide newest 40.
      if (ownerType === 'partner') query = query.eq('owner_type', 'partner').eq('partner_id', partnerId || '');
      const { data, error } = await query;
      if (!isCurrent()) return false;
      if (error) { setMessage({ kind: 'error', text: en ? 'Videos could not be loaded.' : 'الفيديوهات ما اتحمّلتش.', detail: en ? 'What is already on screen stays as it is. Try Refresh in a moment.' : 'اللي ظاهر قدامك زي ما هو، جرّب «تحديث» بعد شوية.' }); return false; }
      else {
        const seen = new Set<string>();
        setAssets(((data || []) as MediaAsset[]).filter((asset) => {
          if (!asset.id || seen.has(asset.id)) return false;
          seen.add(asset.id);
          // شريك ما يشوفش غير فيديوهاته حتى لو رجعت قائمة أوسع.
          return ownerType !== 'partner' || (asset.owner_type === 'partner' && asset.partner_id === partnerId);
        }).map((asset) => ({
          ...asset,
          title: String(asset.title || '').slice(0, 180),
          asset_code: String(asset.asset_code || '').slice(0, 80),
          description: asset.description ? String(asset.description).slice(0, 400) : null,
        })));
        return true;
      }
    } catch {
      if (isCurrent()) setMessage({ kind: 'error', text: en ? 'Videos could not be loaded.' : 'الفيديوهات ما اتحمّلتش.', detail: en ? 'Check the connection and try Refresh.' : 'راجع الاتصال وجرّب «تحديث» تاني.' });
      return false;
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [en, ownerType, partnerId, authUserId]);
  // Upload/review finish with the closure from click time; if the auth
  // identity resolved mid-operation, that closure's loadAssets would bail
  // and the fresh list would never load. Always call the latest one.
  const loadAssetsRef = useRef(loadAssets);
  loadAssetsRef.current = loadAssets;

  // Identity switch: never keep the previous user's videos (or a half-filled
  // upload aimed at them) on screen. identityRef updates during render so an
  // upload/review finishing right after the switch already sees the new
  // identity and stays silent instead of leaking its result. The first auth
  // resolution ('?' -> user, same owner/partner) is not a switch: the form
  // the user may already be filling stays untouched.
  const previousIdentityRef = useRef(identity);
  useEffect(() => {
    if (previousIdentityRef.current === identity) return;
    const previousIdentity = previousIdentityRef.current;
    previousIdentityRef.current = identity;
    if (previousIdentity.startsWith('?|') && previousIdentity.slice(1) === identity.slice(identity.indexOf('|'))) return;
    // loadAssets re-runs for the new identity (seq bump there invalidates
    // any in-flight response for the previous one).
    setAssets([]);
    setTitle('');
    setCategory('parenting');
    setFile(null);
    setAssetQuery('');
    setVisibleAssetCount(6);
    setConfirmRejectId(null);
    setMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    // A focused review/search control may unmount with the old list: land
    // focus on the library heading instead of dropping it to <body>.
    window.setTimeout(() => {
      if (document.activeElement === document.body) libraryHeadingRef.current?.focus({ preventScroll: true });
    }, 0);
  }, [identity]);
  useEffect(() => () => { loadSeqRef.current += 1; }, []);

  useEffect(() => { void loadAssets(); }, [loadAssets]);

  useEffect(() => {
    if (message?.kind !== 'success') return;
    const timer = window.setTimeout(() => setMessage(null), 10000);
    return () => window.clearTimeout(timer);
  }, [message]);

  const uploadVideo = async () => {
    if (!supabaseClient || !file || title.trim().length < 2 || isBusyIdentity(identity)) return;
    if (ownerType === 'partner' && !partnerId) {
      setMessage({ kind: 'error', text: en ? 'This account is not linked yet.' : 'الحساب لسه مش مربوط بجهة شريكة.', detail: en ? 'Ask Nekbaar admin to link it before uploading.' : 'اطلب من إدارة نكبر ربط الحساب قبل الرفع.' });
      return;
    }
    if (!['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'].includes(file.type)) {
      setMessage({ kind: 'error', text: en ? 'That format will not work here.' : 'الصيغة دي مش مناسبة هنا.', detail: en ? 'Choose MP4, WebM or MOV.' : 'اختار MP4 أو WebM أو MOV وحاول تاني.' });
      return;
    }
    if (file.size <= 0) {
      setMessage({ kind: 'error', text: en ? 'That file is empty.' : 'الملف ده فاضي.', detail: en ? 'Choose the video again and retry.' : 'اختار الفيديو من جديد وحاول تاني.' });
      return;
    }
    if (!['parenting', 'health', 'learning', 'services', 'promotions'].includes(category)) {
      setMessage({ kind: 'error', text: en ? 'That category will not work here.' : 'التصنيف ده مش مناسب هنا.', detail: en ? 'Choose a category from the list and try again.' : 'اختار تصنيف من القائمة وحاول تاني.' });
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setMessage({ kind: 'error', text: en ? 'The video is too large.' : 'الفيديو أكبر من اللازم.', detail: en ? 'Keep it under 50 MB.' : 'خلّي حجمه أقل من 50 ميجابايت.' });
      return;
    }
    const operationIdentity = identity;
    busyIdentitiesRef.current.add(operationIdentity);
    setBusyIdentities((current) => new Set(current).add(operationIdentity));
    setMessage(null);
    let operationUserId: string | null = null;
    let userSwitched = false;
    // Current = same owner/partner and (once known) same signed-in user.
    // First auth resolution mid-upload ('?' -> the operator) still counts.
    const stillCurrent = () => !userSwitched && (identityRef.current === operationIdentity
      || (operationIdentity.startsWith('?|') && operationUserId !== null
        && identityRef.current === `${operationUserId}${operationIdentity.slice(1)}`));
    // A switch between steps would run the next write as the new user:
    // re-check before every write and stop instead of misattributing it.
    const assertSameUser = async () => {
      const client = supabaseClient;
      const { data, error } = client ? await client.auth.getUser() : { data: { user: null }, error: new Error('Storage unavailable.') };
      if (error || !operationUserId || data.user?.id !== operationUserId) {
        userSwitched = true;
        throw new Error('Auth identity changed during upload.');
      }
    };
    let assetId: string | null = null;
    let storagePath = '';
    try {
      const { data: userResult, error: userError } = await supabaseClient.auth.getUser();
      if (userError || !userResult.user) throw userError || new Error('Sign in is required.');
      const userId = userResult.user.id;
      operationUserId = userId;
      // الامتداد من نوع الملف المعلن، مش من اسمه: اسم مضلل ما يغيّرش طبيعة المسار.
      const extension = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'video/x-m4v': 'm4v' }[file.type] || 'mp4';
      const safeBase = file.name.normalize('NFKD').replace(/\.[^.]*$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(-64) || 'video';
      const safeName = `${safeBase}.${extension}`;
      const folder = ownerType === 'platform'
        ? `platform/${userId}`
        : `partners/${partnerId}/${userId}`;
      storagePath = `${folder}/${crypto.randomUUID()}-${safeName}`;
      await assertSameUser();

      const { data: asset, error: insertError } = await supabaseClient
        .from('media_assets')
        .insert({
          owner_type: ownerType,
          partner_id: ownerType === 'partner' ? partnerId : null,
          uploader_auth_user_id: userId,
          title: title.trim(),
          category,
          media_type: 'video',
          storage_path: storagePath,
          mime_type: file.type,
          file_size_bytes: file.size,
          visibility: 'public',
          approval_status: 'draft',
        })
        .select('id')
        .single();
      if (insertError || !asset) throw insertError || new Error('Could not create media record.');
      assetId = asset.id;
      await assertSameUser();

      const { error: uploadError } = await supabaseClient.storage
        .from('nekbaar-media')
        .upload(storagePath, file, { contentType: file.type, cacheControl: '3600', upsert: false });
      if (uploadError) throw uploadError;
      await assertSameUser();

      const { data: submitted, error: submitError } = await supabaseClient
        .from('media_assets')
        .update({ approval_status: 'pending_review', updated_at: new Date().toISOString() })
        .eq('id', assetId)
        .select('id')
        .maybeSingle();
      if (submitError || !submitted) throw submitError || new Error('Review submission was not recorded.');

      if (stillCurrent()) {
        setTitle('');
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        setMessage({ kind: 'success', text: en ? 'Nice — video uploaded.' : 'تمام، الفيديو اترفع.', detail: en ? 'Status: pending review. It is not shown to families yet.' : 'حالته دلوقتي: بانتظار المراجعة، ولسه مش ظاهر للأسر.' });
        if (!(await loadAssetsRef.current()) && stillCurrent()) {
          setMessage({ kind: 'success', text: en ? 'Nice — video uploaded.' : 'تمام، الفيديو اترفع.', detail: en ? 'Status: pending review. The list could not refresh, so it may not show here yet — try Refresh.' : 'حالته: بانتظار المراجعة. القائمة ما اتحدّثتش، فممكن ما يبانش هنا لسه — جرّب «تحديث».' });
        }
        window.setTimeout(() => { if (document.activeElement === document.body) libraryHeadingRef.current?.focus({ preventScroll: true }); }, 0);
      }
    } catch {
      // Cleanup itself may fail; the gentle error must still reach the user.
      // It is also a delete: after a user switch it must not run as the new
      // user, so an unlinked orphan is left for admin cleanup instead.
      try {
        if (assetId && supabaseClient) {
          const { data: cleanupAuth } = await supabaseClient.auth.getUser();
          if (operationUserId && cleanupAuth.user?.id === operationUserId) {
            if (storagePath) await supabaseClient.storage.from('nekbaar-media').remove([storagePath]);
            await supabaseClient.from('media_assets').delete().eq('id', assetId);
          }
        }
      } catch { /* orphan cleanup is best-effort; status stays not-uploaded */ }
      if (stillCurrent()) {
        setMessage({ kind: 'error', text: en ? 'The video was not uploaded.' : 'الفيديو ما اترفعش.', detail: en ? 'Check the file and connection, then try again.' : 'راجع الملف والاتصال وحاول تاني بهدوء.' });
        window.setTimeout(() => { if (document.activeElement === document.body) uploadButtonRef.current?.focus({ preventScroll: true }); }, 0);
      }
    } finally {
      busyIdentitiesRef.current.delete(operationIdentity);
      setBusyIdentities((current) => { const next = new Set(current); next.delete(operationIdentity); return next; });
    }
  };

  const reviewAsset = async (asset: MediaAsset, approved: boolean) => {
    if (!supabaseClient || isReviewingIdentity(identity)) return;
    const operationIdentity = identity;
    reviewingIdentitiesRef.current.add(operationIdentity);
    setConfirmRejectId(null);
    setReviewing((current) => new Map(current).set(operationIdentity, asset.id));
    setMessage(null);
    let userSwitched = false;
    let operationUserId: string | null = null;
    const stillCurrent = () => !userSwitched && (identityRef.current === operationIdentity
      || (operationIdentity.startsWith('?|') && operationUserId !== null
        && identityRef.current === `${operationUserId}${operationIdentity.slice(1)}`));
    try {
    const { data: userResult, error: userError } = await supabaseClient.auth.getUser();
    operationUserId = userResult.user?.id || null;
    if (userError || !userResult.user) {
      if (stillCurrent()) setMessage({ kind: 'error', text: en ? 'Review status was not updated.' : 'حالة المراجعة ما اتحدّثتش.', detail: en ? 'Sign in again, then retry.' : 'سجّل الدخول من جديد وحاول تاني.' });
      return;
    }
    // Re-check right before the write: a user switch must not let the new
    // user silently complete the previous user's review decision.
    const { data: recheck, error: recheckError } = await supabaseClient.auth.getUser();
    if (recheckError || recheck.user?.id !== userResult.user.id) { userSwitched = true; return; }
    const { data: reviewed, error } = await supabaseClient
      .from('media_assets')
      .update({
        approval_status: approved ? 'approved' : 'rejected',
        approved_by: approved ? userResult.user?.id || null : null,
        approved_at: approved ? new Date().toISOString() : null,
        review_note: approved ? null : (en ? 'Not accepted after review.' : 'المحتوى مش هيظهر بعد المراجعة.'),
        updated_at: new Date().toISOString(),
      })
      .eq('id', asset.id)
      // مراجعة واحدة بس: لو حد راجع قبلك، ما نكتبش فوق قراره.
      .eq('approval_status', 'pending_review')
      .select('id')
      .maybeSingle();
    if (error || !reviewed) {
      if (stillCurrent()) {
        setMessage({ kind: 'error', text: en ? 'Review status was not updated.' : 'حالة المراجعة ما اتحدّثتش.', detail: en ? 'Nothing changed. Try again in a moment.' : 'مفيش حاجة اتغيرت، حاول تاني بعد شوية.' });
        window.setTimeout(() => document.getElementById(`${panelId}-${approved ? 'approve' : 'reject'}-${asset.id}`)?.focus({ preventScroll: true }), 0);
      }
    } else if (stillCurrent()) {
      setMessage({ kind: 'success', text: en ? 'Review status updated.' : 'تمام، حالة المراجعة اتحدّثت.', detail: approved ? (en ? 'Accepted for showing; actual display follows platform settings.' : 'اتقبل للظهور، والظهور الفعلي حسب إعدادات المنصة.') : (en ? 'It will not be shown to families.' : 'مش هيظهر للأسر.') });
      if (!(await loadAssetsRef.current()) && stillCurrent()) {
        setMessage({ kind: 'success', text: en ? 'Review status updated.' : 'تمام، حالة المراجعة اتحدّثت.', detail: en ? 'The list could not refresh, so the old status may still show here — try Refresh.' : 'القائمة ما اتحدّثتش، فالحالة القديمة ممكن تفضل ظاهرة هنا — جرّب «تحديث».' });
      }
      // The review buttons unmount with the decided status.
      window.setTimeout(() => { if (document.activeElement === document.body) libraryHeadingRef.current?.focus({ preventScroll: true }); }, 0);
    }
    } catch {
      if (stillCurrent()) {
        setMessage({ kind: 'error', text: en ? 'Review status was not updated.' : 'حالة المراجعة ما اتحدّثتش.', detail: en ? 'Nothing changed. Try again in a moment.' : 'مفيش حاجة اتغيرت، حاول تاني بعد شوية.' });
        window.setTimeout(() => document.getElementById(`${panelId}-${approved ? 'approve' : 'reject'}-${asset.id}`)?.focus({ preventScroll: true }), 0);
      }
    } finally {
      reviewingIdentitiesRef.current.delete(operationIdentity);
      setReviewing((current) => { const next = new Map(current); next.delete(operationIdentity); return next; });
    }
  };

  // Search only filters the videos already loaded here (newest 40 at most);
  // it never queries or exposes anything beyond this panel's own list.
  const assetHaystacks = useMemo(() => assets.map((asset) => {
    const categoryLabels: Record<string, string> = { parenting: 'تربية ورعاية parenting', health: 'الصحة والتغذية health nutrition', learning: 'التعلم واللعب learning play', services: 'خدمات الشركاء partner services', promotions: 'جديد الشركاء partner updates' };
    return normalizeSearch(`${asset.title} ${asset.description || ''} ${asset.asset_code} ${asset.category} ${categoryLabels[asset.category] || ''} ${statusText(asset.approval_status, en)} ${statusText(asset.approval_status, false)}`);
  }), [assets, en]);
  const identityChanged = previousIdentityRef.current !== identity
    && !(previousIdentityRef.current.startsWith('?|') && previousIdentityRef.current.slice(1) === identity.slice(identity.indexOf('|')));
  const scopedAssets = identityChanged ? [] : assets;
  const visibleAssets = useMemo(() => {
    const assetTokens = normalizeSearch(assetQuery).split(/\s+/).filter(Boolean);
    if (!assetTokens.length) return scopedAssets;
    return scopedAssets.filter((asset, index) =>
      assetTokens.every((token) => assetHaystacks[index]?.includes(token)));
  }, [scopedAssets, assets, assetHaystacks, assetQuery]);
  const shownAssets = visibleAssets.slice(0, visibleAssetCount);
  const visibleTitle = identityChanged ? '' : title;
  const visibleFile = identityChanged ? null : file;

  const formatSize = (bytes: number) => {
    if (!Number.isFinite(bytes) || bytes <= 0) return '—';
    const locale = en ? 'en-US' : 'ar-SA';
    if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toLocaleString(locale, { maximumFractionDigits: 1 })} ${en ? 'GB' : 'جيجابايت'}`;
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toLocaleString(locale, { maximumFractionDigits: 1 })} ${en ? 'MB' : 'ميجابايت'}`;
    return `${Math.ceil(bytes / 1024).toLocaleString(locale)} ${en ? 'KB' : 'كيلوبايت'}`;
  };

  return (
    <section aria-busy={loading || identityChanged || busy} aria-label={en ? 'Video library' : 'مكتبة الفيديوهات'} className={"mt-5 space-y-4 " + (motionEnabled ? "" : "[&_*]:!animate-none [&_*]:!transition-none ") + " rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm dark:border-[#1E3646] dark:bg-[#101D26]"} dir={en ? 'ltr' : 'rtl'}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="mt-1 text-base font-black leading-7 text-[var(--color-text)]">{en ? 'Internal video library' : 'مكتبة الفيديوهات الداخلية'}</h3>
          <p className="mt-1 text-xs leading-6 text-[var(--color-muted)]">{en ? 'Upload from your device. Partner videos stay pending review and are not shown to families before review.' : 'ارفع من جهازك. فيديوهات الشركاء بتفضل بانتظار المراجعة، ومش بتظهر للأسر قبل مراجعتها.'}</p>
        </div>
      </div>

      {allowUpload && (
        <div className="grid gap-3 rounded-2xl border border-dashed border-teal-300 bg-teal-50/60 p-3 dark:border-teal-900 dark:bg-[#142430]">
          <label className="block text-xs font-extrabold text-[var(--color-text)]">
            {en ? 'Video title' : 'عنوان الفيديو'}
            <input value={visibleTitle} disabled={busy || identityChanged} onChange={(event) => setTitle(event.target.value)} maxLength={180} placeholder={en ? 'e.g. Simple bedtime routine' : 'مثال: روتين نوم هادي للطفل'} className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"/>
          </label>
          <label className="block text-xs font-extrabold text-[var(--color-text)]">
            {en ? 'Content category' : 'تصنيف المحتوى'}
            <select value={identityChanged ? 'parenting' : category} disabled={busy || identityChanged} onChange={(event) => setCategory(event.target.value)} className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
              <option value="parenting">{en ? 'Parenting' : 'تربية ورعاية'}</option>
              <option value="health">{en ? 'Health & nutrition' : 'الصحة والتغذية'}</option>
              <option value="learning">{en ? 'Learning & play' : 'التعلّم واللعب'}</option>
              <option value="services">{en ? 'Partner services' : 'خدمات الشركاء'}</option>
              <option value="promotions">{en ? 'Partner updates' : 'جديد الشركاء'}</option>
            </select>
          </label>
          <label className="block text-xs font-extrabold text-[var(--color-text)]">
            {en ? 'Video file · MP4 / WebM / MOV · up to 50 MB' : 'ملف الفيديو · MP4 / WebM / MOV · حتى 50 ميجابايت'}
            <input key={identityChanged ? identity : 'stable'} id={fileInputId} ref={fileInputRef} type="file" accept="video/mp4,video/webm,video/quicktime,video/x-m4v" disabled={busy || identityChanged} onChange={(event) => setFile(event.target.files?.[0] || null)} className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"/>
          </label>
          <button ref={uploadButtonRef} type="button" aria-busy={busy} disabled={identityChanged || !file || title.trim().length < 2 || (ownerType === 'partner' && !partnerId)} aria-disabled={busy} onClick={() => void uploadVideo()} className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-4 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
            {busy ? <LoaderCircle className={motionEnabled ? "animate-spin motion-reduce:animate-none" : ""} size={17} aria-hidden="true"/> : <UploadCloud size={17} aria-hidden="true"/>}
            {busy ? (en ? 'Uploading…' : 'جاري الرفع…') : (en ? 'Upload and send for review' : 'رفع الفيديو وإرساله للمراجعة')}
          </button>
          <p className="text-[11px] leading-5 text-[var(--color-muted)]">{visibleTitle.trim().length < 2
            ? (en ? 'Add a title first, then choose the video file.' : 'اكتب عنوان الفيديو الأول، وبعدين اختار الملف.')
            : !visibleFile
              ? (en ? 'Choose the video file to enable upload.' : 'اختار ملف الفيديو عشان زر الرفع يشتغل.')
              : (en ? 'After upload it stays pending review — uploading is not publishing.' : 'بعد الرفع بيبقى بانتظار المراجعة — الرفع مش نشر.')}</p>
        </div>
      )}

      {message && !loading && !identityChanged && <NekbaarAgentMoment kind={message.kind} size={44} language={language} profile={agentProfile} motionEnabled={motionEnabled} message={message.text} detail={message.detail} />}

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0"><h4 ref={libraryHeadingRef} tabIndex={-1} className="text-sm font-black text-[var(--color-text)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">{en ? 'Uploaded videos' : 'الفيديوهات المرفوعة'}</h4>{scopedAssets.length >= 40 && <p className="mt-0.5 text-[11px] font-semibold leading-5 text-[var(--color-muted)]">{en ? 'Showing the 40 most recent videos at most.' : `بنعرض أحدث ${(40).toLocaleString('ar-SA')} فيديو كحد أقصى.`}</p>}</div>
          <button ref={refreshButtonRef} type="button" aria-busy={loading} onClick={() => { if (loading) return; void loadAssets().then(() => window.setTimeout(() => { if (document.activeElement === document.body) refreshButtonRef.current?.focus({ preventScroll: true }); }, 0)); }} aria-disabled={loading} className="min-h-[44px] rounded-xl border border-[var(--color-border)] px-3 text-xs font-bold text-[var(--color-text)] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">{en ? 'Refresh' : 'تحديث'}</button>
        </div>
        {!identityChanged && (scopedAssets.length > 1 || assetQuery.trim()) && (
          <div className="flex flex-wrap items-center gap-2">
            <input ref={searchInputRef} type="search" disabled={identityChanged} value={identityChanged ? '' : assetQuery} maxLength={80} onChange={(event) => { setAssetQuery(event.target.value); setVisibleAssetCount(6); }} enterKeyHint="search" autoComplete="off" spellCheck={false} aria-label={en ? 'Search uploaded videos' : 'البحث في الفيديوهات المرفوعة'} placeholder={en ? 'Search by title or status…' : 'ابحث بالعنوان أو الحالة…'} className="min-h-[44px] min-w-0 flex-1 basis-[180px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"/>
            {assetQuery.trim() && <button type="button" onClick={() => { setAssetQuery(''); setVisibleAssetCount(6); window.setTimeout(() => searchInputRef.current?.focus(), 0); }} className="min-h-[44px] min-w-[44px] rounded-xl px-3 text-xs font-extrabold text-teal-800 hover:bg-teal-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:text-teal-200">{en ? 'Clear search' : 'امسح البحث'}</button>}
            <span aria-live="polite" className="text-[11px] font-bold text-[var(--color-muted)]">{en ? `Showing ${shownAssets.length} of ${visibleAssets.length} matching (${scopedAssets.length} loaded)` : `بنعرض ${shownAssets.length.toLocaleString('ar-SA')} من ${visibleAssets.length.toLocaleString('ar-SA')} مطابقة (${scopedAssets.length.toLocaleString('ar-SA')} محمّلة)`}</span>
          </div>
        )}
        {loading || identityChanged ? <div className="py-2"><NekbaarAgentMoment kind="loading" variant="inline" size={44} language={language} profile={agentProfile} motionEnabled={motionEnabled} message={en ? 'One moment — loading videos.' : 'لحظة واحدة، بنحمّل الفيديوهات.'} /></div> : visibleAssets.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {shownAssets.map((asset) => (
              <article key={asset.id} className="min-w-0 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-page)] p-3 dark:border-[#1E3646] dark:bg-[#0B1821]">
                <InternalVideoPlayer storagePath={asset.storage_path} posterPath={asset.poster_path} title={asset.title} language={language}/>
                <div className="mt-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h5 className="break-words text-sm font-extrabold leading-6 text-[var(--color-text)]">{asset.title}</h5>
                    <p className="mt-1 text-[11px] text-[var(--color-muted)]">{asset.asset_code} · {formatSize(asset.file_size_bytes)}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-200 px-2 py-1 text-[11px] font-extrabold text-slate-700 dark:bg-[#1E3646] dark:text-slate-100">{statusText(asset.approval_status, en)}</span>
                </div>
                {allowModeration && asset.approval_status === 'pending_review' && (
                  <>
                  <div className="mt-3 flex gap-2">
                    <button id={`${panelId}-approve-${asset.id}`} type="button" aria-disabled={reviewingId !== null} aria-busy={reviewingId === asset.id} aria-label={en ? `Accept “${asset.title}” for showing` : `قبول «${asset.title}» للظهور`} onClick={() => void reviewAsset(asset, true)} className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl bg-teal-700 px-3 text-center text-xs font-extrabold leading-5 text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"><CheckCircle2 size={15} aria-hidden="true"/>{en ? 'Accept for showing' : 'قبول للظهور'}</button>
                    <button id={`${panelId}-reject-${asset.id}`} type="button" aria-disabled={reviewingId !== null} aria-expanded={confirmRejectId === asset.id} aria-label={en ? `Do not show “${asset.title}”` : `عدم إظهار «${asset.title}»`} onClick={() => { if (reviewingId === null) setConfirmRejectId(asset.id); }} className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl bg-rose-100 px-3 text-center text-xs font-extrabold leading-5 text-rose-800 disabled:opacity-50 dark:bg-rose-950/40 dark:text-rose-200 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"><XCircle size={15} aria-hidden="true"/>{en ? 'Do not show' : 'عدم الظهور'}</button>
                  </div>
                  {confirmRejectId === asset.id && (
                    <div role="group" aria-label={en ? `Confirm not showing “${asset.title}”` : `تأكيد عدم إظهار «${asset.title}»`} onKeyDown={(event) => { if (event.key === 'Escape') { setConfirmRejectId(null); window.setTimeout(() => document.getElementById(`${panelId}-reject-${asset.id}`)?.focus(), 0); } }} className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 dark:border-rose-900 dark:bg-rose-950/30">
                      <p className="text-[11px] font-bold leading-5 text-rose-900 dark:text-rose-100">{en ? `Not show “${asset.title}” to families? The video is not deleted — its status becomes rejected.` : `ما نظهرش «${asset.title}» للأسر؟ الفيديو مش هيتحذف، حالته بس هتبقى مرفوض.`}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" autoFocus aria-disabled={reviewingId !== null} onClick={() => { setConfirmRejectId(null); window.setTimeout(() => document.getElementById(`${panelId}-reject-${asset.id}`)?.focus(), 0); }} className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-3 text-[11px] font-extrabold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">{en ? 'Keep in review' : 'لأ، خلّيه في المراجعة'}</button>
                        <button type="button" aria-disabled={reviewingId !== null} aria-label={en ? `Confirm not showing “${asset.title}”` : `تأكيد عدم إظهار «${asset.title}»`} onClick={() => void reviewAsset(asset, false)} className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-rose-700 px-3 text-[11px] font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"><XCircle size={14} aria-hidden="true"/>{en ? 'Yes, do not show' : 'أيوه، ما تظهروش'}</button>
                      </div>
                    </div>
                  )}
                  </>
                )}
              </article>
            ))}
          </div>
        ) : null}
        {!loading && !identityChanged && visibleAssets.length > shownAssets.length && (
          <button type="button" onClick={() => { const next = visibleAssetCount + 6; setVisibleAssetCount(next); if (next >= visibleAssets.length) window.setTimeout(() => libraryHeadingRef.current?.focus({ preventScroll: true }), 0); }} className="min-h-[44px] w-full rounded-xl border border-teal-700/40 px-4 text-xs font-extrabold text-teal-800 hover:bg-teal-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:text-teal-200">
            {en ? `Show ${Math.min(6, visibleAssets.length - shownAssets.length)} more videos (${visibleAssets.length - shownAssets.length} remaining)` : `شوف ${Math.min(6, visibleAssets.length - shownAssets.length).toLocaleString('ar-SA')} فيديو كمان (فاضل ${(visibleAssets.length - shownAssets.length).toLocaleString('ar-SA')})`}
          </button>
        )}
        {!loading && !identityChanged && visibleAssets.length === 0 && (scopedAssets.length && assetQuery.trim() ? (
          <div className="rounded-2xl border border-dashed border-[var(--color-border)] px-4 py-5 text-center">
            <p className="text-sm font-bold text-[var(--color-text)]">{en ? 'No video matches that search.' : 'مفيش فيديو مطابق لبحثك.'}</p>
            <button type="button" onClick={() => { setAssetQuery(''); setVisibleAssetCount(6); window.setTimeout(() => searchInputRef.current?.focus(), 0); }} className="mt-3 min-h-[44px] rounded-xl bg-teal-700 px-4 text-xs font-extrabold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">{en ? 'Show all videos' : 'شوف كل الفيديوهات'}</button>
          </div>
        ) : message ? null : <div className="rounded-2xl border border-dashed border-[var(--color-border)] px-4 py-5"><div className="mx-auto max-w-md"><NekbaarAgentMoment kind="empty" variant="inline" size={48} announce={false} language={language} profile={agentProfile} motionEnabled={motionEnabled} message={en ? 'No videos yet.' : 'لسه مفيش فيديوهات هنا.'} detail={allowUpload ? (en ? 'Your first upload will appear here as pending review.' : 'أول فيديو ترفعه هيظهر هنا بحالة «بانتظار المراجعة».') : (en ? 'Uploaded videos will appear here with their review status.' : 'الفيديوهات المرفوعة هتظهر هنا مع حالة مراجعتها.')} /></div></div>)}
      </div>
    </section>
  );
};

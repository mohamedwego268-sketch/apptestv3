import { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, LoaderCircle, Trash2 } from 'lucide-react';
import { supabaseClient } from '../services/supabaseService';
import { NekbaarAgentMoment, useNekbaarAgentProfile } from './NekbaarAgentAvatar';

const BUCKET = 'nekbaar-product-images';

// Auth-user identity, shared module-wide: one subscription serves every
// mounted card, and a user switch is seen even when this card never
// unmounts (same partner/product, different signed-in user).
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

// Same identity, allowing first auth resolution ('?' -> the operator).
const sameIdentity = (a: string, b: string) => a === b
  || (a.startsWith('?|') && b.slice(b.indexOf('|')) === a.slice(1))
  || (b.startsWith('?|') && a.slice(a.indexOf('|')) === b.slice(1));

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

type B2BProductImageManagerProps = {
  productId: string;
  // Named in every image control so repeated cards are distinguishable by
  // screen reader / voice control. Optional: older callers stay generic.
  productName?: string;
  imagePath?: string | null;
  ownerType: 'platform' | 'partner';
  partnerId?: string | null;
  language?: 'ar' | 'en';
  canManage?: boolean;
  compact?: boolean;
  onChanged?: (imagePath: string | null) => void;
};

export function B2BProductImageManager({
  productId,
  productName,
  imagePath,
  ownerType,
  partnerId,
  language = 'ar',
  canManage = true,
  compact = false,
  onChanged,
}: B2BProductImageManagerProps) {
  const en = language === 'en';
  const authUserId = useAuthUserId();
  const { profile: agentProfile, motionEnabled } = useNekbaarAgentProfile();
  const [currentPath, setCurrentPath] = useState<string | null>(imagePath || null);
  // Busy is scoped to the identity that started the operation: switching
  // product/partner/user mid-upload must not lock (or spin on) the new card.
  const [busyIdentities, setBusyIdentities] = useState<ReadonlySet<string>>(new Set());
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const displayName = productName?.trim() || (en ? 'this product' : 'المنتج ده');
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string; detail?: string } | null>(null);
  // Instant lock + identity of the product this card currently shows. An
  // upload that finishes after the card was reused for another product must
  // not paint its result (or call onChanged) onto the new product.
  const busyIdentitiesRef = useRef(new Set<string>());
  const isBusyIdentity = (id: string) => [...busyIdentitiesRef.current].some((entry) => sameIdentity(entry, id));
  // Full identity: same product under another partner/owner — or the same
  // partner/product under another signed-in user — is a different card:
  // an in-flight result must never paint onto it.
  const identity = `${authUserId === undefined ? '?' : authUserId || ''}|${ownerType}|${partnerId || ''}|${productId}`;
  const identityRef = useRef(identity);
  identityRef.current = identity;
  const busy = [...busyIdentities].some((entry) => sameIdentity(entry, identity));
  const deleteButtonRef = useRef<HTMLButtonElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const syncedIdentityRef = useRef(identity);
  const syncedPathRef = useRef(imagePath || null);
  useEffect(() => {
    const previousIdentity = syncedIdentityRef.current;
    const firstAuthResolution = previousIdentity.startsWith('?|')
      && previousIdentity.slice(1) === identity.slice(identity.indexOf('|'));
    const identityChanged = previousIdentity !== identity && !firstAuthResolution;
    // While this identity's own upload/delete is in flight, a parent
    // re-render with the old path must not revert the preview
    // mid-operation — but a switch to another product/partner always
    // syncs immediately and drops the previous identity's message.
    if (!isBusyIdentity(identity) || identityChanged) setCurrentPath(imagePath || null);
    if (identityChanged) setMessage(null);
    syncedIdentityRef.current = identity;
    // First auth resolution alone must not close a confirm the same user
    // just opened; a real switch or a new image path always does.
    if (!firstAuthResolution || syncedPathRef.current !== (imagePath || null)) setConfirmingDelete(false);
    syncedPathRef.current = imagePath || null;
    setImageFailed(false);
    if (identityChanged) {
      // A focused confirm control may unmount with the switch: land focus
      // back on this card's delete/upload control instead of <body>.
      window.setTimeout(() => {
        if (document.activeElement === document.body) (deleteButtonRef.current || fileInputRef.current)?.focus({ preventScroll: true });
      }, 0);
    }
  }, [imagePath, identity]);

  useEffect(() => { setImageFailed(false); }, [currentPath]);

  useEffect(() => {
    if (message?.kind !== 'success') return;
    const timer = window.setTimeout(() => setMessage(null), 10000);
    return () => window.clearTimeout(timer);
  }, [message]);

  // During the render where identity just changed (effect not run yet),
  // show the incoming identity's path/message state, never the previous
  // user's preview, confirm box, or result message for a frame.
  const identityChangedRender = syncedIdentityRef.current !== identity
    && !(syncedIdentityRef.current.startsWith('?|')
      && syncedIdentityRef.current.slice(1) === identity.slice(identity.indexOf('|')));
  const displayPath = identityChangedRender ? (imagePath || null) : currentPath;
  const imageUrl = useMemo(() => {
    if (!displayPath || !supabaseClient) return null;
    return supabaseClient.storage.from(BUCKET).getPublicUrl(displayPath).data.publicUrl;
  }, [displayPath]);

  const persistImagePath = async (nextPath: string | null) => {
    if (!supabaseClient) throw new Error(en ? 'Storage is unavailable.' : 'خدمة التخزين غير متاحة.');
    const rpc = ownerType === 'platform' ? 'admin_set_b2b_product_image' : 'vendor_set_b2b_product_image';
    const { error } = await supabaseClient.rpc(rpc, {
      p_product_id: productId,
      p_image_path: nextPath,
    });
    if (error) throw error;
  };

  const uploadImage = async (file: File) => {
    if (!supabaseClient || isBusyIdentity(identity)) return;
    if (!EXTENSIONS[file.type]) {
      setMessage({ kind: 'error', text: en ? 'That format will not work here.' : 'الصيغة دي مش مناسبة هنا.', detail: en ? 'Use JPG, PNG, WebP or AVIF.' : 'اختار JPG أو PNG أو WebP أو AVIF وحاول تاني.' });
      return;
    }
    if (file.size <= 0) {
      setMessage({ kind: 'error', text: en ? 'That file is empty.' : 'الملف ده فاضي.', detail: en ? 'Choose the image again and retry.' : 'اختار الصورة من جديد وحاول تاني.' });
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setMessage({ kind: 'error', text: en ? 'The image is too large.' : 'الصورة أكبر من اللازم.', detail: en ? 'Keep it under 5 MB and try again.' : 'خلّي حجمها أقل من 5 ميجابايت وحاول تاني.' });
      return;
    }
    if (!/^[A-Za-z0-9_-]+$/.test(productId) || (ownerType === 'partner' && partnerId && !/^[A-Za-z0-9_-]+$/.test(partnerId))) {
      setMessage({ kind: 'error', text: en ? 'This product record cannot take an image yet.' : 'سجل المنتج ده لسه مش جاهز لصورة.', detail: en ? 'Ask Nekbaar admin to check the product record, then retry.' : 'اطلب من إدارة نكبر مراجعة سجل المنتج، وبعدين حاول تاني.' });
      return;
    }
    if (ownerType === 'partner' && !partnerId) {
      setMessage({ kind: 'error', text: en ? 'This account is not linked yet.' : 'الحساب لسه مش مربوط بمنشأة.', detail: en ? 'Ask Nekbaar admin to link it before uploading.' : 'اطلب من إدارة نكبر ربط الحساب قبل الرفع.' });
      return;
    }

    const operationIdentity = identity;
    busyIdentitiesRef.current.add(operationIdentity);
    setBusyIdentities((current) => new Set(current).add(operationIdentity));
    setMessage(null);
    let operationUserId: string | null = null;
    let userSwitched = false;
    const stillCurrent = () => !userSwitched && (identityRef.current === operationIdentity
      || (operationIdentity.startsWith('?|') && operationUserId !== null
        && identityRef.current === `${operationUserId}${operationIdentity.slice(1)}`));
    // A switch between steps would run the next write as the new user:
    // re-check before persisting/removing and stop instead.
    const assertSameUser = async () => {
      const client = supabaseClient;
      const { data, error } = client ? await client.auth.getUser() : { data: { user: null }, error: new Error('Storage unavailable.') };
      if (error || !operationUserId || data.user?.id !== operationUserId) {
        userSwitched = true;
        throw new Error('Auth identity changed during upload.');
      }
    };
    let uploadedPath: string | null = null;
    try {
      const { data: authData, error: authError } = await supabaseClient.auth.getUser();
      if (authError || !authData.user) throw authError || new Error('Sign in is required.');
      const userId = authData.user.id;
      operationUserId = userId;
      const folder = ownerType === 'platform'
        ? `platform/${userId}/${productId}`
        : `partners/${partnerId}/${userId}/${productId}`;
      uploadedPath = `${folder}/${crypto.randomUUID()}.${EXTENSIONS[file.type]}`;
      await assertSameUser();

      const { error: uploadError } = await supabaseClient.storage
        .from(BUCKET)
        .upload(uploadedPath, file, {
          contentType: file.type,
          cacheControl: '3600',
          upsert: false,
        });
      if (uploadError) throw uploadError;
      await assertSameUser();

      await persistImagePath(uploadedPath);
      const previousPath = currentPath;
      if (stillCurrent()) {
        setCurrentPath(uploadedPath);
        onChanged?.(uploadedPath);
      }
      if (previousPath && previousPath !== uploadedPath) {
        // Saved already; if the user switched since, leave old-file cleanup
        // alone rather than deleting as the new user, and stay silent.
        try { await assertSameUser(); } catch { return; }
        const { error: removeError } = await supabaseClient.storage.from(BUCKET).remove([previousPath]);
        if (!stillCurrent()) { /* saved for the previous product; stay silent here */ }
        else if (removeError) setMessage({ kind: 'error', text: en ? 'Image saved; old-file cleanup is pending.' : 'الصورة اتحفظت، وتنظيف الملف القديم لسه معلّق.', detail: en ? 'This preview is current. Customer visibility follows the product status.' : 'دي معاينة الصورة الحالية، وظهورها للعملاء حسب حالة المنتج.' });
        else setMessage({ kind: 'success', text: en ? 'Nice — image updated.' : 'تمام، الصورة اتحدّثت.', detail: en ? 'This is the current preview; customer visibility follows the product status.' : 'دي المعاينة الحالية، وظهورها للعملاء حسب حالة المنتج.' });
      } else if (stillCurrent()) {
        setMessage({ kind: 'success', text: en ? 'Nice — image saved.' : 'تمام، الصورة اتحفظت.', detail: en ? 'This is the current preview; customer visibility follows the product status.' : 'دي المعاينة الحالية، وظهورها للعملاء حسب حالة المنتج.' });
      }
    } catch {
      let cleanupPending = false;
      if (uploadedPath) {
        // Cleanup is a delete: if the signed-in user switched mid-upload,
        // never run it as the new user — leave the unlinked copy alone.
        let sameUser = false;
        try {
          const { data: cleanupAuth } = await supabaseClient.auth.getUser();
          sameUser = Boolean(operationUserId) && cleanupAuth.user?.id === operationUserId;
        } catch { sameUser = false; }
        if (sameUser) {
          try {
            const { error: cleanupError } = await supabaseClient.storage.from(BUCKET).remove([uploadedPath]);
            cleanupPending = Boolean(cleanupError);
          } catch { cleanupPending = true; }
        } else {
          cleanupPending = true;
        }
      }
      if (stillCurrent()) {
        setMessage({ kind: 'error', text: en ? 'The image was not saved.' : 'الصورة ما اتحفظتش.', detail: cleanupPending ? (en ? 'The uploaded copy could not be cleaned up yet — it is not linked to the product. Try again in a moment.' : 'النسخة المرفوعة لسه ما اتنضفتش، وهي مش مربوطة بالمنتج. حاول تاني بعد شوية.') : (en ? 'Check the file and connection, then try again.' : 'راجع الملف والاتصال وحاول تاني بهدوء.') });
        window.setTimeout(() => { if (document.activeElement === document.body && sameIdentity(identityRef.current, operationIdentity)) fileInputRef.current?.focus({ preventScroll: true }); }, 0);
      }
    } finally {
      busyIdentitiesRef.current.delete(operationIdentity);
      setBusyIdentities((current) => { const next = new Set(current); next.delete(operationIdentity); return next; });
      // The disabled control dropped focus; restore it for this identity only.
      window.setTimeout(() => { if (document.activeElement === document.body && sameIdentity(identityRef.current, operationIdentity)) fileInputRef.current?.focus({ preventScroll: true }); }, 0);
    }
  };

  const clearImage = async () => {
    if (!supabaseClient || !currentPath || isBusyIdentity(identity)) return;
    setConfirmingDelete(false);
    const operationIdentity = identity;
    busyIdentitiesRef.current.add(operationIdentity);
    setBusyIdentities((current) => new Set(current).add(operationIdentity));
    setMessage(null);
    let operationUserId: string | null = null;
    let userSwitched = false;
    const stillCurrent = () => !userSwitched && (identityRef.current === operationIdentity
      || (operationIdentity.startsWith('?|') && operationUserId !== null
        && identityRef.current === `${operationUserId}${operationIdentity.slice(1)}`));
    const assertSameUser = async () => {
      const client = supabaseClient;
      const { data, error } = client ? await client.auth.getUser() : { data: { user: null }, error: new Error('Storage unavailable.') };
      if (error || !operationUserId || data.user?.id !== operationUserId) {
        userSwitched = true;
        throw new Error('Auth identity changed during delete.');
      }
    };
    try {
      const { data: authData, error: authError } = await supabaseClient.auth.getUser();
      if (authError || !authData.user) throw authError || new Error('Sign in is required.');
      operationUserId = authData.user.id;
      await assertSameUser();
      await persistImagePath(null);
      const previousPath = currentPath;
      if (stillCurrent()) {
        setCurrentPath(null);
        onChanged?.(null);
      }
      // Unlinked already; if the user switched since, don't delete storage
      // as the new user and don't report the old user's result to them.
      try { await assertSameUser(); } catch { return; }
      const { error } = await supabaseClient.storage.from(BUCKET).remove([previousPath]);
      if (stillCurrent()) {
        setMessage(error
          ? { kind: 'error', text: en ? 'Image removed; storage cleanup is pending.' : 'الصورة اتشالت من المنتج، وتنظيف التخزين لسه معلّق.' }
          : { kind: 'success', text: en ? 'Image removed.' : 'تمام، الصورة اتشالت.' });
        // The delete control is gone with the image: land focus on upload.
        window.setTimeout(() => { if (document.activeElement === document.body) fileInputRef.current?.focus({ preventScroll: true }); }, 0);
      }
    } catch {
      if (stillCurrent()) {
        setMessage({ kind: 'error', text: en ? 'The image could not be removed.' : 'الصورة ما اتشالتش.', detail: en ? 'Try again in a moment.' : 'حاول تاني بعد شوية.' });
        window.setTimeout(() => { if (document.activeElement === document.body) deleteButtonRef.current?.focus({ preventScroll: true }); }, 0);
      }
    } finally {
      busyIdentitiesRef.current.delete(operationIdentity);
      setBusyIdentities((current) => { const next = new Set(current); next.delete(operationIdentity); return next; });
      // The disabled control dropped focus; restore it for this identity only.
      window.setTimeout(() => { if (document.activeElement === document.body && sameIdentity(identityRef.current, operationIdentity)) fileInputRef.current?.focus({ preventScroll: true }); }, 0);
    }
  };

  return (
    <section aria-busy={busy} aria-label={en ? `Image for ${displayName}` : `صورة ${displayName}`} className={compact ? "rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-900/40" : "mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/40"} dir={en ? 'ltr' : 'rtl'}>
      <div className="flex items-center gap-3">
        <div className={compact ? "grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800" : "grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"}>
          {imageUrl && !imageFailed
            ? <img src={imageUrl} alt="" aria-hidden="true" width={compact ? 48 : 80} height={compact ? 48 : 80} loading="lazy" decoding="async" onError={() => setImageFailed(true)} className="h-full w-full object-cover" />
            : <span className="grid place-items-center gap-1 px-1 text-center"><ImagePlus size={22} aria-hidden="true" className="text-slate-500 dark:text-slate-300" />{compact && imageFailed && <span className="sr-only" role="status">{en ? 'Image preview unavailable' : 'معاينة الصورة مش متاحة'}</span>}{!compact && <span className="text-[11px] font-bold leading-4 text-slate-600 dark:text-slate-300">{imageFailed ? (en ? 'Preview unavailable' : 'المعاينة مش متاحة') : en ? 'No image yet' : 'لسه مفيش صورة'}</span>}</span>}
        </div>
        <div className="min-w-0 flex-1">
          {!compact && <h4 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">{en ? 'Product image' : 'صورة المنتج'}</h4>}
          {!compact && <p className="mt-1 text-[11px] leading-5 text-slate-600 dark:text-slate-300">
            {displayPath ? (en ? 'Current preview · JPG, PNG, WebP or AVIF · up to 5 MB' : 'المعاينة الحالية · JPG أو PNG أو WebP أو AVIF · حتى 5 ميجابايت') : (en ? 'A clear image helps review · up to 5 MB' : 'صورة واضحة بتسهّل المراجعة · حتى 5 ميجابايت')}
          </p>}
          {canManage && (
            <div className="mt-2 flex flex-wrap gap-2">
              <label aria-disabled={busy || undefined} className={(busy ? 'pointer-events-none opacity-60 ' : '') + (compact ? "inline-flex min-h-11 min-w-11 cursor-pointer items-center gap-1 rounded-lg bg-teal-700 px-2.5 text-[11px] font-bold text-white focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-teal-700" : "inline-flex min-h-11 min-w-11 cursor-pointer items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-bold text-white focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-teal-700")}>
                {busy ? <LoaderCircle size={14} aria-hidden="true" className={motionEnabled ? "animate-spin motion-reduce:animate-none" : ""} /> : <ImagePlus size={14} aria-hidden="true" />}
                {displayPath ? (en ? 'Change image' : 'تغيير الصورة') : (en ? 'Upload image' : 'رفع صورة')}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="sr-only" aria-label={displayPath ? (en ? `Choose a replacement image for ${displayName}` : `اختيار صورة بديلة لـ${displayName}`) : (en ? `Choose an image for ${displayName}` : `اختيار صورة لـ${displayName}`)}
                  disabled={busy}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadImage(file);
                    event.currentTarget.value = '';
                  }}
                />
              </label>
              {displayPath && (
                <button ref={deleteButtonRef} type="button" disabled={busy} aria-expanded={confirmingDelete} aria-label={en ? `Delete the image for ${displayName}` : `حذف صورة ${displayName}`} onClick={() => setConfirmingDelete(true)} className={compact ? "inline-flex min-h-11 min-w-11 items-center gap-1 rounded-lg border border-rose-200 px-2.5 text-[11px] font-bold text-rose-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700 dark:border-rose-900 dark:text-rose-300" : "inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-rose-200 px-3 text-xs font-bold text-rose-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700 dark:border-rose-900 dark:text-rose-300"}>
                  <Trash2 size={14} aria-hidden="true" />{en ? 'Remove' : 'حذف'}
                </button>
              )}
            </div>
          )}
          {canManage && confirmingDelete && displayPath && !identityChangedRender && (
            <div role="group" aria-label={en ? `Confirm deleting the image for ${displayName}` : `تأكيد حذف صورة ${displayName}`} onKeyDown={(event) => { if (event.key === 'Escape') { setConfirmingDelete(false); window.setTimeout(() => deleteButtonRef.current?.focus(), 0); } }} className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 dark:border-rose-900 dark:bg-rose-950/30">
              <p className="break-words text-[11px] font-bold leading-5 text-rose-900 dark:text-rose-100">{en ? `Delete the image for “${displayName}”? It will be removed from the product; the product itself and its status stay as they are.` : `نحذف صورة «${displayName}»؟ هتتشال من المنتج، والمنتج نفسه وحالته هيفضلوا زي ما هما.`}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" autoFocus disabled={busy} onClick={() => { setConfirmingDelete(false); window.setTimeout(() => deleteButtonRef.current?.focus(), 0); }} className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-3 text-[11px] font-extrabold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">{en ? 'Keep image' : 'لأ، خلّيها'}</button>
                <button type="button" disabled={busy} aria-label={en ? `Confirm deleting the image for ${displayName}` : `تأكيد حذف صورة ${displayName}`} onClick={() => void clearImage()} className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-rose-700 px-3 text-[11px] font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"><Trash2 size={14} aria-hidden="true" />{en ? 'Yes, delete' : 'أيوه، احذف'}</button>
              </div>
            </div>
          )}
          {!canManage && <p className="mt-2 text-[11px] font-semibold leading-5 text-slate-600 dark:text-slate-300">{en ? 'Preview only — your current role cannot edit this image.' : 'معاينة بس — دورك الحالي ما يسمحش بتعديل الصورة.'}</p>}
        </div>
      </div>
      {message && !identityChangedRender && (compact ? (
        /* Compact cards repeat per product: calm plain status here keeps one
           companion presence per view instead of an avatar on every card. */
        <p role="status" aria-live="polite" className={`mt-2 rounded-xl px-3 py-2 text-[11px] font-bold leading-5 ${message.kind === 'error' ? 'bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-100' : 'bg-teal-50 text-teal-900 dark:bg-teal-950/30 dark:text-teal-100'}`}>
          {message.text}{message.detail ? ` ${message.detail}` : ''}
        </p>
      ) : <div className="mt-2"><NekbaarAgentMoment kind={message.kind} variant="inline" size={40} language={language} profile={agentProfile} motionEnabled={motionEnabled} message={message.text} detail={message.detail} /></div>)}
    </section>
  );
}

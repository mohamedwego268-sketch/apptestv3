import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DynamicContentCatalogItem } from '../domain/contentRecommendationEngine';
import { supabaseClient } from '../services/supabaseService';
import { clearDynamicContentCatalogCache } from '../services/dynamicContentService';

type ContentRow = DynamicContentCatalogItem & {
  review_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
};

interface MediaAssetOption { id: string; title: string; media_type: string; visibility: string; }

interface ContentFormState {
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  bodyAr: string;
  bodyEn: string;
  contentType: string;
  topic: string;
  audience: 'child' | 'parent' | 'family';
  language: 'ar' | 'en' | 'both';
  ageMin: string;
  ageMax: string;
  tags: string;
  interests: string;
  hobbies: string;
  sports: string;
  safetyLevel: 'general' | 'sensitive' | 'medical';
  sourceName: string;
  sourceUrl: string;
  mediaAssetId: string;
}

const EMPTY_FORM: ContentFormState = {
  titleAr: '',
  titleEn: '',
  summaryAr: '',
  summaryEn: '',
  bodyAr: '',
  bodyEn: '',
  contentType: 'tip',
  topic: 'general',
  audience: 'family',
  language: 'both',
  ageMin: '',
  ageMax: '',
  tags: '',
  interests: '',
  hobbies: '',
  sports: '',
  safetyLevel: 'general',
  sourceName: '',
  sourceUrl: '',
  mediaAssetId: '',
};

const parseTags = (value: string): string[] =>
  [...new Set(value.split(/[,،;|]/).map((part) => part.trim()).filter(Boolean))];

const parseAge = (value: string): number | null => {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
};

const statusLabel = (status: string, isEn: boolean): string => {
  const labels: Record<string, [string, string]> = {
    draft: ['مسودة', 'Draft'],
    pending_review: ['بانتظار المراجعة', 'Pending review'],
    approved: ['معتمد', 'Approved'],
    rejected: ['مرفوض', 'Rejected'],
    archived: ['مؤرشف', 'Archived'],
  };
  const pair = labels[status] || [status, status];
  return isEn ? pair[1] : pair[0];
};

interface DynamicContentAdminPanelProps {
  language: 'ar' | 'en';
  permissions: string[];
  isSuperAdmin: boolean;
}

export const DynamicContentAdminPanel: React.FC<DynamicContentAdminPanelProps> = ({
  language,
  permissions,
  isSuperAdmin,
}) => {
  const isEn = language === 'en';
  const canCreate = isSuperAdmin || permissions.includes('content.create') || permissions.includes('content.edit');
  const canEdit = isSuperAdmin || permissions.includes('content.edit');
  const canModerate = isSuperAdmin || permissions.includes('content.moderate');
  const canPublish = isSuperAdmin || permissions.includes('content.publish');
  const [rows, setRows] = useState<ContentRow[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAssetOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'draft' | 'pending_review' | 'approved' | 'rejected'>('all');
  const [editing, setEditing] = useState<ContentRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ContentFormState>(EMPTY_FORM);
  const [notice, setNotice] = useState('');
  const [visibleCount, setVisibleCount] = useState(50);
  const modalRef = useRef<HTMLFormElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  // Latest load wins; a synchronous busy flag closes the double-click
  // window that the async `saving` state alone left open (auth await
  // happened before setSaving in moderate/publish).
  const loadSeqRef = useRef(0);
  const busyRef = useRef(false);
  const savingRef = useRef(false);
  // Row whose action button is about to disable/unmount (approve,
  // reject, publish) and the first newly revealed row on "show more":
  // both used to drop keyboard focus to <body>.
  const actionFocusRowRef = useRef<string | null>(null);
  const showMoreFromRef = useRef<number | null>(null);
  useEffect(() => () => { loadSeqRef.current += 1; }, []);

  const loadRows = useCallback(async () => {
    if (!supabaseClient) {
      setNotice(isEn ? 'Data service is unavailable.' : 'خدمة البيانات غير متاحة حالياً.');
      setLoading(false);
      return;
    }
    const seq = ++loadSeqRef.current;
    setLoading(true);
    let contentResult; let mediaResult;
    try {
      [contentResult, mediaResult] = await Promise.all([
      supabaseClient
        .from('content_catalog')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(150),
      supabaseClient
        .from('media_assets')
        .select('id,title,media_type,visibility')
        .eq('approval_status', 'approved')
        .eq('visibility', 'public')
        .order('created_at', { ascending: false })
        .limit(100),
      ]);
    } catch {
      if (loadSeqRef.current !== seq) return;
      setNotice(isEn ? 'Could not load content. Try again; if it persists, check connection and access.' : 'تعذر تحميل المحتوى. حاول مرة أخرى، ولو استمرت المشكلة تحقق من الاتصال والصلاحيات.');
      setLoading(false);
      return;
    }
    if (loadSeqRef.current !== seq) return;
    if (contentResult.error) {
      setNotice(isEn ? 'Could not load content. Try again; if it persists, check connection and access.' : 'تعذر تحميل المحتوى. حاول مرة أخرى، ولو استمرت المشكلة تحقق من الاتصال والصلاحيات.');
      setRows([]);
    } else {
      setRows(((contentResult.data ?? []) as unknown as ContentRow[]).map((row) => ({
        ...row,
        tags: Array.isArray(row.tags) ? row.tags : [],
        interest_tags: Array.isArray(row.interest_tags) ? row.interest_tags : [],
        hobby_tags: Array.isArray(row.hobby_tags) ? row.hobby_tags : [],
        sport_tags: Array.isArray(row.sport_tags) ? row.sport_tags : [],
      })));
    }
    if (!mediaResult.error) setMediaAssets((mediaResult.data ?? []) as MediaAssetOption[]);
    else {
      setMediaAssets([]);
      if (!contentResult.error) setNotice(isEn ? 'Approved media could not be loaded, so media selection is unavailable right now.' : 'تعذر تحميل الوسائط المعتمدة، فاختيار الوسيط غير متاح حالياً.');
    }
    setLoading(false);
  }, [isEn]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  useEffect(() => { setVisibleCount(50); }, [query, filter]);

  useEffect(() => {
    if (saving || loading || !actionFocusRowRef.current) return;
    const rowId = actionFocusRowRef.current;
    actionFocusRowRef.current = null;
    if (document.activeElement && document.activeElement !== document.body) return;
    const row = document.querySelector<HTMLElement>(`[data-content-row="${CSS.escape(rowId)}"]`);
    const target = row?.querySelector<HTMLElement>('button:not([disabled])')
      || document.querySelector<HTMLElement>('.dynamic-content-admin .admin-search input');
    target?.focus({ preventScroll: true });
  }, [saving, loading, rows]);

  useEffect(() => {
    if (showMoreFromRef.current === null) return;
    const from = showMoreFromRef.current;
    showMoreFromRef.current = null;
    const id = window.requestAnimationFrame(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      const rowsEls = document.querySelectorAll<HTMLElement>('.dynamic-content-admin .admin-table tbody tr');
      const target = rowsEls[from]?.querySelector<HTMLElement>('button:not([disabled])')
        || document.querySelector<HTMLElement>('.dynamic-content-admin .admin-search input');
      target?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [visibleCount]);

  // Search text is normalised once per load instead of lower-casing
  // every title/tag on every keystroke; status counts are one pass
  // instead of a full filter per filter button per render.
  const searchIndex = useMemo(() => rows.map((row) => [
    row.title_ar,
    row.title_en,
    row.content_key,
    row.topic,
    ...row.tags,
  ].map((value) => String(value || '').toLocaleLowerCase()).join('\n')), [rows]);
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: rows.length };
    for (const row of rows) counts[row.review_status] = (counts[row.review_status] || 0) + 1;
    return counts;
  }, [rows]);
  const filteredRows = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return rows.filter((row, index) => {
      const matchesFilter = filter === 'all' || row.review_status === filter;
      return matchesFilter && (!term || searchIndex[index].includes(term));
    });
  }, [rows, searchIndex, query, filter]);

  const openCreate = () => {
    openerRef.current = document.activeElement as HTMLElement | null;
    setNotice('');
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (row: ContentRow) => {
    openerRef.current = document.activeElement as HTMLElement | null;
    setNotice('');
    setEditing(row);
    setForm({
      titleAr: row.title_ar || '',
      titleEn: row.title_en || '',
      summaryAr: row.summary_ar || '',
      summaryEn: row.summary_en || '',
      bodyAr: row.body_ar || '',
      bodyEn: row.body_en || '',
      contentType: row.content_type || 'tip',
      topic: row.topic || 'general',
      audience: row.audience || 'family',
      language: row.language || 'both',
      ageMin: row.age_min_months === null ? '' : String(row.age_min_months),
      ageMax: row.age_max_months === null ? '' : String(row.age_max_months),
      tags: row.tags.join(', '),
      interests: row.interest_tags.join(', '),
      hobbies: row.hobby_tags.join(', '),
      sports: row.sport_tags.join(', '),
      safetyLevel: row.safety_level,
      sourceName: row.source_name || '',
      sourceUrl: row.source_url || '',
      mediaAssetId: row.media_asset_id || '',
    });
    setModalOpen(true);
  };

  // Modal keyboard behaviour: focus moves in on open, Tab stays inside
  // (even if focus somehow lands outside), Escape closes unless a save
  // is in flight, page scroll locks, and focus returns to the opener —
  // or to a visible panel control if the opener was removed by a reload.
  useEffect(() => {
    if (!modalOpen) return;
    const form = modalRef.current;
    const focusables = () => Array.from(form?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ) ?? []).filter((el) => el.getClientRects().length > 0);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const inerted: HTMLElement[] = [];
    let node: HTMLElement | null = form?.parentElement ?? null;
    while (node && node !== document.body) {
      const parent: HTMLElement | null = node.parentElement;
      if (!parent) break;
      Array.from(parent.children).forEach((child) => {
        if (child !== node && child instanceof HTMLElement
          && !(child as HTMLElement & { inert: boolean }).inert) {
          (child as HTMLElement & { inert: boolean }).inert = true;
          inerted.push(child);
        }
      });
      node = parent;
    }
    (focusables().find((el) => /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) || focusables()[0] || form)
      ?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { if (!savingRef.current) setModalOpen(false); return; }
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) { event.preventDefault(); form?.focus({ preventScroll: true }); return; }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (!active || !form?.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({ preventScroll: true });
      } else if (event.shiftKey && active === first) { event.preventDefault(); last.focus({ preventScroll: true }); }
      else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus({ preventScroll: true }); }
    };
    const onFocusIn = (event: FocusEvent) => {
      if (form && event.target instanceof Node && !form.contains(event.target)) {
        (focusables()[0] || form).focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
      inerted.forEach((el) => { (el as HTMLElement & { inert: boolean }).inert = false; });
      document.body.style.overflow = previousOverflow;
      const opener = openerRef.current;
      const fallback = Array.from(document.querySelectorAll<HTMLElement>(
        '.dynamic-content-admin .admin-add-btn, .dynamic-content-admin .admin-search input, .dynamic-content-filters > button',
      )).find((el) => el.getClientRects().length > 0 && !(el as HTMLButtonElement).disabled);
      const target = opener && opener.isConnected
        && !(opener as HTMLButtonElement).disabled && opener.getClientRects().length > 0
        ? opener : fallback;
      target?.focus({ preventScroll: true });
    };
  }, [modalOpen]);

  const saveContent = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabaseClient || saving) return;
    const ageMin = parseAge(form.ageMin);
    const ageMax = parseAge(form.ageMax);
    if (form.ageMin.trim() && ageMin === null || form.ageMax.trim() && ageMax === null) {
      setNotice(isEn ? 'Age values must be whole months, zero or greater.' : 'العمر لازم يكون عدد شهور صحيح، صفر أو أكبر.');
      return;
    }
    if (ageMin !== null && ageMax !== null && ageMax < ageMin) {
      setNotice(isEn ? 'Maximum age must be greater than or equal to minimum age.' : 'الحد الأقصى للعمر لازم يكون أكبر من أو يساوي الحد الأدنى.');
      return;
    }
    if (form.sourceUrl.trim() && !/^https:\/\//i.test(form.sourceUrl.trim())) {
      setNotice(isEn ? 'Source links must use HTTPS.' : 'رابط المصدر لازم يبدأ بـ HTTPS.');
      return;
    }

    if (busyRef.current) return;
    busyRef.current = true; savingRef.current = true;
    setSaving(true);
    setNotice('');
    const { data: authData, error: authError } = await supabaseClient.auth.getUser()
      .catch(() => ({ data: { user: null }, error: new Error('auth failed') }));
    if (authError || !authData.user) {
      busyRef.current = false; savingRef.current = false;
      setSaving(false);
      setNotice(isEn ? 'An active admin session is required.' : 'يلزم تسجيل دخول إداري صالح.');
      return;
    }

    const slugSource = (form.titleEn || form.titleAr || 'family-content')
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const payload = {
      content_key: editing?.content_key || (slugSource || 'family-content') + '-' + Date.now(),
      title_ar: form.titleAr.trim(),
      title_en: form.titleEn.trim(),
      summary_ar: form.summaryAr.trim(),
      summary_en: form.summaryEn.trim(),
      body_ar: form.bodyAr.trim(),
      body_en: form.bodyEn.trim(),
      content_type: form.contentType,
      topic: form.topic.trim() || 'general',
      audience: form.audience,
      language: form.language,
      age_min_months: ageMin,
      age_max_months: ageMax,
      tags: parseTags(form.tags),
      interest_tags: parseTags(form.interests),
      hobby_tags: parseTags(form.hobbies),
      sport_tags: parseTags(form.sports),
      safety_level: form.safetyLevel,
      source_name: form.sourceName.trim() || null,
      source_url: form.sourceUrl.trim() || null,
      media_asset_id: form.mediaAssetId || null,
      is_published: false,
      review_status: 'pending_review',
      updated_by: authData.user.id,
      ...(editing ? {} : { created_by: authData.user.id }),
    };

    let result;
    try {
      result = editing
        ? await supabaseClient.from('content_catalog').update(payload).eq('id', editing.id)
        : await supabaseClient.from('content_catalog').insert(payload);
    } catch {
      result = { error: new Error('save failed') };
    }
    busyRef.current = false; savingRef.current = false;
    setSaving(false);
    if (result.error) {
      setNotice(isEn ? 'Save failed. Check the fields and try again.' : 'فشل الحفظ. راجع الحقول وحاول مرة أخرى.');
      return;
    }
    clearDynamicContentCatalogCache();
    setModalOpen(false);
    setNotice(isEn ? 'Saved and sent to review. It is not published yet.' : 'تم الحفظ وإرسال المحتوى للمراجعة. لم يتم نشره.');
    await loadRows();
  };

  const moderate = async (row: ContentRow, nextStatus: 'approved' | 'rejected') => {
    if (!supabaseClient || !canModerate || saving || busyRef.current) return;
    actionFocusRowRef.current = row.id;
    busyRef.current = true;
    setSaving(true);
    const { data: authData, error: authError } = await supabaseClient.auth.getUser()
      .catch(() => ({ data: { user: null }, error: new Error('auth failed') }));
    if (authError || !authData.user) {
      busyRef.current = false; setSaving(false);
      setNotice(isEn ? 'An active admin session is required.' : 'يلزم تسجيل دخول إداري صالح.');
      return;
    }
    let error;
    try {
      ({ error } = await supabaseClient.from('content_catalog').update({
      review_status: nextStatus,
      reviewed_by: authData.user.id,
      reviewed_at: new Date().toISOString(),
      updated_by: authData.user.id,
        is_published: false,
      }).eq('id', row.id));
    } catch { error = new Error('review failed'); }
    busyRef.current = false;
    setSaving(false);
    setNotice(error
      ? (isEn ? 'Review action failed. Try again.' : 'تعذر تنفيذ المراجعة. حاول مرة أخرى.')
      : (isEn ? 'Review status updated.' : 'تم تحديث حالة المراجعة.'));
    if (!error) { clearDynamicContentCatalogCache(); await loadRows(); }
  };

  const togglePublish = async (row: ContentRow) => {
    if (!supabaseClient || !canPublish || saving || busyRef.current) return;
    if (!row.is_published && row.review_status !== 'approved') {
      setNotice(isEn ? 'Approve this item before publishing.' : 'اعتمد المحتوى أولاً قبل النشر.');
      return;
    }
    actionFocusRowRef.current = row.id;
    busyRef.current = true;
    setSaving(true);
    const publishing = !row.is_published;
    let error;
    try {
      ({ error } = await supabaseClient.rpc('content_catalog_set_published', {
        p_content_id: row.id,
        p_is_published: publishing,
      }));
    } catch { error = new Error('publish failed'); }
    busyRef.current = false;
    setSaving(false);
    setNotice(error
      ? (isEn ? 'Publishing action failed. Try again.' : 'تعذر تغيير حالة النشر. حاول مرة أخرى.')
      : (publishing ? (isEn ? 'Content published.' : 'تم نشر المحتوى.') : (isEn ? 'Content unpublished.' : 'تم إيقاف نشر المحتوى.')));
    if (!error) { clearDynamicContentCatalogCache(); await loadRows(); }
  };

  return (
    <section className="admin-panel dynamic-content-admin" aria-busy={loading || saving}>
      <div className="panel-heading">
        <div>
          <h3>{isEn ? 'Personalized content library' : 'مكتبة المحتوى المخصص'}</h3>
          <p>{isEn ? 'Create, review and publish age-aware content for the family home feed.' : 'أنشئ المحتوى، راجعه، وانشره ليظهر حسب عمر الطفل واهتماماته في الرئيسية.'}</p>
        </div>
        <div className="catalog-heading-actions">
          <label className="admin-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" autoComplete="off" maxLength={120} enterKeyHint="search" spellCheck={false} aria-describedby="dynamic-content-result-count" onKeyDown={(event) => { if (event.key === 'Escape' && query) { event.preventDefault(); setQuery(''); } }} aria-label={isEn ? 'Search content' : 'ابحث في المحتوى'} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={isEn ? 'Search content…' : 'ابحث في المحتوى…'} />
          </label>
          {canCreate && <button type="button" className="admin-add-btn" onClick={openCreate}>{isEn ? '+ New content' : '+ محتوى جديد'}</button>}
        </div>
      </div>

      <span id="dynamic-content-result-count" className="admin-sr-only" aria-live="polite" aria-atomic="true">
        {isEn ? `${filteredRows.length} matching content items` : `${filteredRows.length} عنصر محتوى مطابق`}
      </span>
      <div className="b2b-tabs dynamic-content-filters" role="group" aria-label={isEn ? 'Filter by review status' : 'التصفية حسب حالة المراجعة'}>
        {(['all', 'draft', 'pending_review', 'approved', 'rejected'] as const).map((status) => (
          <button key={status} type="button" aria-pressed={filter === status} className={filter === status ? 'active' : ''} onClick={() => setFilter(status)}>
            {status === 'all' ? (isEn ? 'All' : 'الكل') : statusLabel(status, isEn)}
            <b>{statusCounts[status] || 0}</b>
          </button>
        ))}
      </div>

      {notice && !modalOpen && <p className="admin-form-note" role={/^(تعذر|فشل|يلزم|العمر|الحد الأقصى|رابط المصدر|اعتمد|Could not|Save failed|An active|Age values|Maximum age|Source links|Approve this|Review action failed|Publishing action failed|Approved media could)/.test(notice) ? 'alert' : 'status'} aria-live={/^(تعذر|فشل|يلزم|العمر|الحد الأقصى|رابط المصدر|اعتمد|Could not|Save failed|An active|Age values|Maximum age|Source links|Approve this|Review action failed|Publishing action failed|Approved media could)/.test(notice) ? 'assertive' : 'polite'}>{notice}</p>}

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th scope="col">{isEn ? 'Content' : 'المحتوى'}</th>
              <th scope="col">{isEn ? 'Audience / age' : 'الفئة / العمر'}</th>
              <th scope="col">{isEn ? 'Safety' : 'السلامة'}</th>
              <th scope="col">{isEn ? 'Review' : 'المراجعة'}</th>
              <th scope="col">{isEn ? 'Publishing' : 'النشر'}</th>
              <th scope="col">{isEn ? 'Actions' : 'الإجراءات'}</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.slice(0, visibleCount).map((row) => (
              <tr key={row.id} data-content-row={row.id}>
                <td>
                  <div className="catalog-item-name">
                    <span>{row.content_type === 'video' ? '▶' : row.content_type === 'audio' ? '♫' : '✦'}</span>
                    <div><b>{isEn ? row.title_en || row.title_ar : row.title_ar || row.title_en}</b><small>{row.content_key} · {row.topic}</small></div>
                  </div>
                </td>
                <td>{row.audience}<small className="table-sub">{row.age_min_months ?? '—'} – {row.age_max_months ?? '—'} {isEn ? 'months' : 'شهر'}</small></td>
                <td>{row.safety_level}</td>
                <td><span className={'directory-verified ' + (row.review_status === 'approved' ? 'is-verified' : '')}>{statusLabel(row.review_status, isEn)}</span></td>
                <td><span className={'directory-verified ' + (row.is_published ? 'is-verified' : '')}>{row.is_published ? (isEn ? 'Published' : 'منشور') : (isEn ? 'Unpublished' : 'غير منشور')}</span></td>
                <td>
                  <div className="catalog-actions">
                    {canEdit && (canModerate || (!row.is_published && row.review_status !== 'approved')) && <button type="button" className="admin-edit-btn" disabled={saving} onClick={() => openEdit(row)}>{isEn ? 'Edit' : 'تعديل'}</button>}
                    {canModerate && row.review_status === 'pending_review' && <>
                      <button type="button" className="admin-edit-btn" disabled={saving} onClick={() => void moderate(row, 'approved')}>{isEn ? 'Approve' : 'اعتماد'}</button>
                      <button type="button" className="admin-edit-btn" disabled={saving} onClick={() => void moderate(row, 'rejected')}>{isEn ? 'Reject' : 'رفض'}</button>
                    </>}
                    {canPublish && row.review_status === 'approved' && row.safety_level !== 'medical' && (
                      <button type="button" className="admin-edit-btn" disabled={saving} onClick={() => void togglePublish(row)}>
                        {row.is_published ? (isEn ? 'Unpublish' : 'إيقاف') : (isEn ? 'Publish' : 'نشر')}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!loading && filteredRows.length === 0 && <tr><td colSpan={6} className="admin-empty-cell">{isEn ? 'No matching content yet.' : 'لا يوجد محتوى مطابق حتى الآن.'}</td></tr>}
          </tbody>
        </table>
        {loading && <div className="directory-loading" role="status" aria-live="polite">{isEn ? 'Loading content library…' : 'جارٍ تحميل مكتبة المحتوى…'}</div>}
      </div>
      {filteredRows.length > visibleCount && (
        <button type="button" className="admin-edit-btn" onClick={() => { showMoreFromRef.current = visibleCount; setVisibleCount((count) => count + 50); }}>
          {isEn ? `Show more (${filteredRows.length - visibleCount} remaining)` : `عرض المزيد (${filteredRows.length - visibleCount} متبقي)`}
        </button>
      )}

      {modalOpen && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setModalOpen(false); }}>
          <form ref={modalRef} className="admin-staff-modal dynamic-content-modal" role="dialog" aria-modal="true" tabIndex={-1} aria-label={editing ? (isEn ? 'Edit content' : 'تعديل المحتوى') : (isEn ? 'Create content' : 'إضافة محتوى')} onSubmit={saveContent}>
            <div className="admin-modal-head">
              <div><span className="admin-modal-kicker">{isEn ? 'CONTENT WORKFLOW' : 'إدارة المحتوى'}</span><h2>{editing ? (isEn ? 'Edit content' : 'تعديل المحتوى') : (isEn ? 'Create content' : 'إضافة محتوى')}</h2><p>{isEn ? 'Saving sends the item back to review and unpublishes it until approved again.' : 'الحفظ يعيد المحتوى للمراجعة ويوقف نشره لحين اعتماده مرة أخرى.'}</p></div>
              <button type="button" className="admin-icon-btn" aria-label={isEn ? 'Close' : 'إغلاق'} disabled={saving} onClick={() => setModalOpen(false)}>×</button>
            </div>
            {notice && <p className="admin-form-note" role="alert">{notice}</p>}
            <div className="admin-staff-form-grid">
              <label>{isEn ? 'Arabic title' : 'العنوان بالعربية'}<input required={form.language !== 'en'} value={form.titleAr} onChange={(event) => setForm((current) => ({ ...current, titleAr: event.target.value }))} /></label>
              <label>{isEn ? 'English title' : 'العنوان بالإنجليزية'}<input required={form.language !== 'ar'} value={form.titleEn} onChange={(event) => setForm((current) => ({ ...current, titleEn: event.target.value }))} /></label>
              <label>{isEn ? 'Content type' : 'نوع المحتوى'}<select value={form.contentType} onChange={(event) => setForm((current) => ({ ...current, contentType: event.target.value }))}><option value="tip">Tip / نصيحة</option><option value="activity">Activity / نشاط</option><option value="guide">Guide / دليل</option><option value="article">Article / مقال</option><option value="video">Video / فيديو</option><option value="audio">Audio / صوت</option><option value="story">Story / قصة</option><option value="exercise">Exercise / تمرين</option></select></label>
              <label>{isEn ? 'Topic key' : 'التصنيف'}<input value={form.topic} onChange={(event) => setForm((current) => ({ ...current, topic: event.target.value }))} /></label>
              <label>{isEn ? 'Audience' : 'الفئة المستهدفة'}<select value={form.audience} onChange={(event) => setForm((current) => ({ ...current, audience: event.target.value as ContentFormState['audience'] }))}><option value="child">{isEn ? 'Child' : 'الطفل'}</option><option value="parent">{isEn ? 'Parent' : 'ولي الأمر'}</option><option value="family">{isEn ? 'Family' : 'الأسرة'}</option></select></label>
              <label>{isEn ? 'Language' : 'اللغة'}<select value={form.language} onChange={(event) => setForm((current) => ({ ...current, language: event.target.value as ContentFormState['language'] }))}><option value="both">{isEn ? 'Arabic + English' : 'عربي + إنجليزي'}</option><option value="ar">العربية</option><option value="en">English</option></select></label>
              <label>{isEn ? 'Minimum age (months)' : 'أقل عمر (بالشهور)'}<input type="number" inputMode="numeric" min="0" value={form.ageMin} onChange={(event) => setForm((current) => ({ ...current, ageMin: event.target.value }))} placeholder={isEn ? 'Any age' : 'كل الأعمار'} /></label>
              <label>{isEn ? 'Maximum age (months)' : 'أقصى عمر (بالشهور)'}<input type="number" inputMode="numeric" min="0" value={form.ageMax} onChange={(event) => setForm((current) => ({ ...current, ageMax: event.target.value }))} placeholder={isEn ? 'Any age' : 'كل الأعمار'} /></label>
              <label>{isEn ? 'Interest tags' : 'اهتمامات'}<input value={form.interests} onChange={(event) => setForm((current) => ({ ...current, interests: event.target.value }))} placeholder={isEn ? 'space, art, science' : 'فضاء، رسم، علوم'} /></label>
              <label>{isEn ? 'Hobby tags' : 'هوايات'}<input value={form.hobbies} onChange={(event) => setForm((current) => ({ ...current, hobbies: event.target.value }))} /></label>
              <label>{isEn ? 'Sport tags' : 'رياضات'}<input value={form.sports} onChange={(event) => setForm((current) => ({ ...current, sports: event.target.value }))} /></label>
              <label>{isEn ? 'General tags' : 'وسوم عامة'}<input value={form.tags} onChange={(event) => setForm((current) => ({ ...current, tags: event.target.value }))} /></label>
              <label>{isEn ? 'Safety level' : 'مستوى السلامة'}<select value={form.safetyLevel} onChange={(event) => setForm((current) => ({ ...current, safetyLevel: event.target.value as ContentFormState['safetyLevel'] }))}><option value="general">{isEn ? 'General' : 'عام'}</option><option value="sensitive">{isEn ? 'Sensitive / members' : 'حساس / للأعضاء'}</option><option value="medical">{isEn ? 'Medical (admin only)' : 'طبي (للإدارة فقط)'}</option></select></label>
              <label>{isEn ? 'Source name' : 'اسم المصدر'}<input value={form.sourceName} onChange={(event) => setForm((current) => ({ ...current, sourceName: event.target.value }))} /></label>
              <label>{isEn ? 'Approved media asset' : 'وسيط معتمد'}<select value={form.mediaAssetId} onChange={(event) => setForm((current) => ({ ...current, mediaAssetId: event.target.value }))}><option value="">{isEn ? 'No media attached' : 'بدون وسيط'}</option>{mediaAssets.map((asset) => <option key={asset.id} value={asset.id}>{asset.title} · {asset.media_type}</option>)}</select></label>
              <label>{isEn ? 'Source URL (HTTPS)' : 'رابط المصدر (HTTPS)'}<input type="url" inputMode="url" autoComplete="off" value={form.sourceUrl} onChange={(event) => setForm((current) => ({ ...current, sourceUrl: event.target.value }))} /></label>
              <label className="catalog-description">{isEn ? 'Arabic summary' : 'ملخص بالعربية'}<textarea rows={2} value={form.summaryAr} onChange={(event) => setForm((current) => ({ ...current, summaryAr: event.target.value }))} /></label>
              <label className="catalog-description">{isEn ? 'English summary' : 'ملخص بالإنجليزية'}<textarea rows={2} value={form.summaryEn} onChange={(event) => setForm((current) => ({ ...current, summaryEn: event.target.value }))} /></label>
              <label className="catalog-description">{isEn ? 'Arabic body' : 'المحتوى بالعربية'}<textarea rows={4} value={form.bodyAr} onChange={(event) => setForm((current) => ({ ...current, bodyAr: event.target.value }))} /></label>
              <label className="catalog-description">{isEn ? 'English body' : 'المحتوى بالإنجليزية'}<textarea rows={4} value={form.bodyEn} onChange={(event) => setForm((current) => ({ ...current, bodyEn: event.target.value }))} /></label>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-cancel-btn" disabled={saving} onClick={() => setModalOpen(false)}>{isEn ? 'Cancel' : 'إلغاء'}</button>
              <button type="submit" className="admin-primary-btn" disabled={saving}>{saving ? (isEn ? 'Saving…' : 'جارٍ الحفظ…') : (isEn ? 'Save for review' : 'حفظ وإرسال للمراجعة')}</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};

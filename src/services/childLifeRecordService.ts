import type { SupabaseClient } from '@supabase/supabase-js';
import type { ChildProfileDetails } from '../domain/familySpaceCore';
import {
  VALID_CHILD_LIFE_RECORD_TYPES,
  type ChildLifeRecordType,
  isValidUuid,
  resolveVerifiedFamilyContext,
  supabaseClient,
  withSupabaseRetry,
} from './supabaseService';
import { stripSecretsForLocalPersistence } from './familyStorageService';

export const CHILD_LIFE_RECORD_TYPES = VALID_CHILD_LIFE_RECORD_TYPES;
export type { ChildLifeRecordType };

export interface ChildLifeRecord {
  id: string;
  family_id: string;
  child_id: string;
  record_type: ChildLifeRecordType;
  title: string;
  notes: string;
  occurred_at: string;
  details: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}


type ServiceResult<T> = { data: T; error: string | null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizeOccurredAtIso(raw?: string): { valid: true; iso: string } | { valid: false; error: string } {
  if (!raw || !raw.trim()) {
    return { valid: true, iso: new Date().toISOString() };
  }
  const trimmed = raw.trim();
  // 2026-02-31 شكلها صح بس مش يوم حقيقي، وDate بيحوّلها لـ3 مارس:
  // نرفضها هنا كمان، مش في الواجهة بس.
  const datePart = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/);
  if (datePart) {
    const year = Number(datePart[1]);
    const month = Number(datePart[2]);
    const day = Number(datePart[3]);
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    const daysInMonth = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
    if (month < 1 || month > 12 || day < 1 || day > daysInMonth) {
      return { valid: false, error: 'A valid ISO timestamp is required for occurred_at.' };
    }
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return { valid: false, error: 'A valid ISO timestamp is required for occurred_at.' };
  }
  // سجل حياة طفل حدث حصل، مش موعد مستقبلي — سماح يوم واحد لفرق
  // المنطقة الزمنية، وبعيد كده تاريخ ملعوب فيه ما يدخلش الخط الزمني.
  // ولا أقدم من عمر طفل معقول (٢٥ سنة زي حد تاريخ الميلاد): سجل
  // من قرن فات تاريخ ملعوب فيه، مش ذكرى أسرة.
  if (
    parsed.getTime() > Date.now() + 24 * 60 * 60 * 1000 ||
    parsed.getTime() < Date.now() - 25 * 365.25 * 24 * 60 * 60 * 1000
  ) {
    return { valid: false, error: 'A valid ISO timestamp is required for occurred_at.' };
  }
  return { valid: true, iso: parsed.toISOString() };
}

/**
 * تفاصيل/ملف طفل JSON حر رايح للقاعدة: أسرار ما تتخزنش فيه، وحجم
 * معقول بس — ملاحظات الأسرة الشرعية (حساسية/مدرسة/روتين) بتعدي.
 */
export const MAX_CHILD_RECORD_DETAILS_CHARS = 32_000;

export function sanitizeChildRecordDetails<T extends Record<string, unknown>>(
  details: T
): T | null {
  const clean = stripSecretsForLocalPersistence(details);
  try {
    return JSON.stringify(clean).length <= MAX_CHILD_RECORD_DETAILS_CHARS ? clean : null;
  } catch {
    return null;
  }
}

function cleanRecordText(value: string | undefined, maxLength: number): string {
  if (typeof value !== 'string') return '';
  const capped = value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ')
    .trim()
    .slice(0, maxLength)
    .trim();
  return stripSecretsForLocalPersistence(capped);
}

async function resolveChildScope(
  childId: string,
  client: SupabaseClient
): Promise<{ familyId: string; userId: string; childUuid: string } | { error: string }> {
  if (!isValidUuid(childId)) return { error: 'A valid remote child UUID is required.' };
  const cleanChildUuid = childId.trim();
  const ctx = await resolveVerifiedFamilyContext(client);
  if (!ctx.authenticated || !isValidUuid(ctx.verifiedFamilyId) || !isValidUuid(ctx.userId)) {
    return { error: 'A verified signed-in family session is required.' };
  }
  const { data, error } = await withSupabaseRetry(() =>
    client.from('children')
      .select('id')
      .eq('id', cleanChildUuid)
      .eq('family_id', ctx.verifiedFamilyId)
      .maybeSingle()
  );
  // رسالة قاعدة خام (جدول/قيد/RLS) ما توصلش للواجهة.
  if (error) return { error: 'Unable to verify this child profile.' };
  if (!data) return { error: 'The child does not belong to the signed-in family.' };
  return { familyId: ctx.verifiedFamilyId, userId: ctx.userId, childUuid: cleanChildUuid };
}

function sanitizeReturnedRecord(
  row: unknown,
  scope?: { familyId: string; childUuid: string }
): ChildLifeRecord | null {
  if (!isRecord(row)) return null;
  if (!isValidUuid(row.id) || !isValidUuid(row.family_id) || !isValidUuid(row.child_id)) return null;
  // النتيجة نفسها لازم تكون لنفس الأسرة والطفل الموثقين، مش بس
  // الاستعلام اللي طلبها (صف غريب من RLS/عميل قديم ما يعدّيش).
  if (
    scope &&
    (String(row.family_id).trim().toLowerCase() !== scope.familyId.toLowerCase() ||
      String(row.child_id).trim().toLowerCase() !== scope.childUuid.toLowerCase())
  ) return null;
  if (!CHILD_LIFE_RECORD_TYPES.includes(row.record_type as ChildLifeRecordType)) return null;
  const details = isRecord(row.details)
    ? sanitizeChildRecordDetails(row.details) ?? {}
    : {};
  const occurredMs = typeof row.occurred_at === 'string' ? new Date(row.occurred_at).getTime() : NaN;
  if (
    !Number.isFinite(occurredMs) ||
    occurredMs > Date.now() + 24 * 60 * 60 * 1000 ||
    occurredMs < Date.now() - 25 * 365.25 * 24 * 60 * 60 * 1000
  ) return null;
  const validIso = (value: unknown) => {
    const time = typeof value === 'string' ? new Date(value).getTime() : NaN;
    return Number.isFinite(time) && time <= Date.now() + 5 * 60 * 1000
      ? new Date(time).toISOString()
      : '';
  };
  return {
    id: String(row.id),
    family_id: String(row.family_id),
    child_id: String(row.child_id),
    record_type: row.record_type as ChildLifeRecordType,
    title: cleanRecordText(typeof row.title === 'string' ? row.title : '', 160),
    notes: cleanRecordText(typeof row.notes === 'string' ? row.notes : '', 2000),
    occurred_at: new Date(occurredMs).toISOString(),
    details,
    created_by: isValidUuid(row.created_by) ? String(row.created_by) : null,
    created_at: validIso(row.created_at),
    updated_at: validIso(row.updated_at),
  };
}

function getClient(customClient?: SupabaseClient | null): SupabaseClient | null {
  return customClient === undefined ? supabaseClient : customClient;
}

export async function fetchChildLifeRecords(
  childId: string,
  customClient?: SupabaseClient | null
): Promise<ServiceResult<ChildLifeRecord[]>> {
  const client = getClient(customClient);
  if (!client) return { data: [], error: 'Supabase client is not initialized.' };
  try {
    const scope = await resolveChildScope(childId, client);
    if ('error' in scope) return { data: [], error: scope.error };
    const { data, error } = await withSupabaseRetry(() =>
      client.from('child_life_records')
        .select('id,family_id,child_id,record_type,title,notes,occurred_at,details,created_by,created_at,updated_at')
        .eq('family_id', scope.familyId)
        .eq('child_id', scope.childUuid)
        .order('occurred_at', { ascending: false })
        .limit(250)
    );
    if (error) return { data: [], error: 'Unable to load child history.' };
    return {
      data: (Array.isArray(data) ? data.slice(0, 250) : [])
        .map((row) => sanitizeReturnedRecord(row, scope))
        .filter((row): row is ChildLifeRecord => row !== null),
      error: null,
    };
  } catch {
    return { data: [], error: 'Unable to load child history.' };
  }
}

export async function createChildLifeRecord(
  input: {
    childId: string;
    recordType: ChildLifeRecordType;
    title?: string;
    notes?: string;
    occurredAt?: string;
    details?: Record<string, unknown>;
  },
  customClient?: SupabaseClient | null
): Promise<ServiceResult<ChildLifeRecord | null>> {
  const client = getClient(customClient);
  if (!client) return { data: null, error: 'Supabase client is not initialized.' };
  if (!CHILD_LIFE_RECORD_TYPES.includes(input.recordType)) {
    return { data: null, error: 'Unsupported child history record type.' };
  }
  if (input.details !== undefined && !isRecord(input.details)) {
    return { data: null, error: 'Record details must be a JSON object.' };
  }
  const occurredCheck = normalizeOccurredAtIso(input.occurredAt);
  if (!occurredCheck.valid) {
    return { data: null, error: occurredCheck.error };
  }
  const cleanDetails = sanitizeChildRecordDetails(input.details || {});
  if (!cleanDetails) {
    return { data: null, error: 'Record details are too large to save safely.' };
  }
  try {
    const scope = await resolveChildScope(input.childId, client);
    if ('error' in scope) return { data: null, error: scope.error };
    const row = {
      family_id: scope.familyId,
      child_id: scope.childUuid,
      record_type: input.recordType,
      title: cleanRecordText(input.title, 160),
      notes: cleanRecordText(input.notes, 2000),
      occurred_at: occurredCheck.iso,
      details: cleanDetails,
      created_by: scope.userId,
    };
    const { data, error } = await withSupabaseRetry(() =>
      client.from('child_life_records').insert(row).select('id,family_id,child_id,record_type,title,notes,occurred_at,details,created_by,created_at,updated_at').single()
    );
    if (error) return { data: null, error: 'Unable to save child history.' };
    return { data: sanitizeReturnedRecord(data, scope), error: null };
  } catch {
    return { data: null, error: 'Unable to save child history.' };
  }
}

export async function updateChildLifeRecord(
  recordId: string,
  childId: string,
  patch: Partial<Pick<ChildLifeRecord, 'record_type' | 'title' | 'notes' | 'occurred_at' | 'details'>>,
  customClient?: SupabaseClient | null
): Promise<ServiceResult<ChildLifeRecord | null>> {
  const client = getClient(customClient);
  if (!client) return { data: null, error: 'Supabase client is not initialized.' };
  if (!isValidUuid(recordId)) return { data: null, error: 'A valid record UUID is required.' };
  if (patch.record_type && !CHILD_LIFE_RECORD_TYPES.includes(patch.record_type)) {
    return { data: null, error: 'Unsupported child history record type.' };
  }
  if (patch.details !== undefined && !isRecord(patch.details)) {
    return { data: null, error: 'Record details must be a JSON object.' };
  }
  if (patch.occurred_at !== undefined) {
    const occurredCheck = normalizeOccurredAtIso(patch.occurred_at);
    if (!occurredCheck.valid) {
      return { data: null, error: occurredCheck.error };
    }
    patch = { ...patch, occurred_at: occurredCheck.iso };
  }
  try {
    const scope = await resolveChildScope(childId, client);
    if ('error' in scope) return { data: null, error: scope.error };
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.record_type !== undefined) updates.record_type = patch.record_type;
    if (patch.title !== undefined) updates.title = cleanRecordText(patch.title, 160);
    if (patch.notes !== undefined) updates.notes = cleanRecordText(patch.notes, 2000);
    if (patch.occurred_at !== undefined) updates.occurred_at = patch.occurred_at;
    if (patch.details !== undefined) {
      const cleanPatchDetails = sanitizeChildRecordDetails(patch.details);
      if (!cleanPatchDetails) {
        return { data: null, error: 'Record details are too large to save safely.' };
      }
      updates.details = cleanPatchDetails;
    }
    const { data, error } = await withSupabaseRetry(() =>
      client.from('child_life_records').update(updates)
        .eq('id', recordId.trim())
        .eq('family_id', scope.familyId)
        .eq('child_id', scope.childUuid)
        .select('id,family_id,child_id,record_type,title,notes,occurred_at,details,created_by,created_at,updated_at')
        .maybeSingle()
    );
    if (error) return { data: null, error: 'Unable to update child history.' };
    if (!data) return { data: null, error: 'History record not found in this child profile.' };
    return { data: sanitizeReturnedRecord(data, scope), error: null };
  } catch {
    return { data: null, error: 'Unable to update child history.' };
  }
}

export async function deleteChildLifeRecord(
  recordId: string,
  childId: string,
  customClient?: SupabaseClient | null
): Promise<{ deleted: boolean; error: string | null }> {
  const client = getClient(customClient);
  if (!client) return { deleted: false, error: 'Supabase client is not initialized.' };
  if (!isValidUuid(recordId)) return { deleted: false, error: 'A valid record UUID is required.' };
  try {
    const scope = await resolveChildScope(childId, client);
    if ('error' in scope) return { deleted: false, error: scope.error };
    const { data, error } = await withSupabaseRetry(() =>
      client.from('child_life_records').delete()
        .eq('id', recordId.trim())
        .eq('family_id', scope.familyId)
        .eq('child_id', scope.childUuid)
        .select('id')
        .maybeSingle()
    );
    if (error) return { deleted: false, error: 'Unable to delete child history.' };
    return { deleted: Boolean(data), error: data ? null : 'History record not found in this child profile.' };
  } catch {
    return { deleted: false, error: 'Unable to delete child history.' };
  }
}

export async function saveChildProfileDetails(
  childId: string,
  details: ChildProfileDetails,
  customClient?: SupabaseClient | null
): Promise<ServiceResult<ChildProfileDetails | null>> {
  const client = getClient(customClient);
  if (!client) return { data: null, error: 'Supabase client is not initialized.' };
  if (!isRecord(details)) return { data: null, error: 'Child profile details must be a JSON object.' };
  const cleanDetails = sanitizeChildRecordDetails(details as Record<string, unknown>);
  if (!cleanDetails) {
    return { data: null, error: 'Child profile details are too large to save safely.' };
  }
  try {
    const scope = await resolveChildScope(childId, client);
    if ('error' in scope) return { data: null, error: scope.error };
    const { data, error } = await withSupabaseRetry(() =>
      client.from('children')
        .update({ profile_details: cleanDetails, updated_at: new Date().toISOString() })
        .eq('id', scope.childUuid)
        .eq('family_id', scope.familyId)
        .select('profile_details')
        .single()
    );
    if (error) return { data: null, error: 'Unable to save child profile details.' };
    const returned = isRecord(data?.profile_details)
      ? sanitizeChildRecordDetails(data.profile_details)
      : null;
    return { data: (returned ?? cleanDetails) as ChildProfileDetails, error: null };
  } catch {
    return { data: null, error: 'Unable to save child profile details.' };
  }
}

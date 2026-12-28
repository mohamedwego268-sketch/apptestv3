import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity, ArrowDownRight, ArrowUpRight, Baby, Bell, Building2, CalendarDays,
  CheckCircle2, ChevronDown, ChevronLeft, CircleHelp, Command, Download, FileText,
  Globe2, LayoutDashboard, LockKeyhole, LogOut, Menu, Moon, RefreshCw, Search,
  Settings2, ShieldCheck, Sparkles, Users, X, Zap, ChartNoAxesCombined, HeartPulse,
  ClipboardList, UserRoundCog, BookOpen, Package, Clock3, TrendingUp,
  Store, Handshake, Boxes, ShoppingCart, History, CreditCard
} from 'lucide-react';
import { supabaseClient } from '../services/supabaseService';
// Secondary panels load only when their page/modal opens, so the admin
// sign-in screen does not download content/store tooling up front.
const MediaUploadPanel = React.lazy(() => import('../components/MediaUploadPanel').then(m => ({ default: m.MediaUploadPanel })));
const B2BProductImageManager = React.lazy(() => import('../components/B2BProductImageManager').then(m => ({ default: m.B2BProductImageManager })));
const DynamicContentAdminPanel = React.lazy(() => import('./DynamicContentAdminPanel').then(m => ({ default: m.DynamicContentAdminPanel })));
import './AdminPortal.css';

// Honor the app-wide motion-off choice on the admin route too. The admin
// bundle deliberately does not import DesignSystem/the agent avatar (the
// modules that apply this in the family app), so read the same two
// storage keys here — either "off" wins, matching their migration rule.
// Read-only: never writes storage, so it cannot fight the settings toggle.
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  try {
    const motionOff =
      window.localStorage.getItem('nekbaar-motion-off-v1') === '1' ||
      window.localStorage.getItem('nekbaar-agent-motion') === 'off';
    if (motionOff) document.documentElement.dataset.nkMotion = 'off';
  } catch {
    // Storage unavailable: reduced-motion CSS still applies.
  }
}

type Snapshot = {
  generated_at: string;
  period_days: number;
  kpis: {
    users_total: number; families_total: number; children_total: number;
    child_records_total: number; pending_invitations: number; catalog_active: number;
    new_users_period: number; staff_total: number; staff_planned: number;
  };
  signup_series: { date: string; count: number }[];
  recent_users: { id: string; name: string; role: string; country: string; created_at: string }[];
  recent_families: { id: string; name: string; country: string; city: string; created_at: string }[];
  record_mix: { type: string; count: number }[];
  recent_admin_events: { id: number; action: string; target_type: string | null; target_id: string | null; created_at: string }[];
  staff_directory: { id: string; employee_code: string; name: string; email: string; phone: string | null; department: string; title: string; status: string; cohort: string }[];
};
type DirectoryUser = { id:string; name:string; role:string|null; email:string|null; phone:string|null; country:string; verified:boolean; family_id:string|null; family_name:string|null; created_at:string; updated_at:string };
type DirectoryFamily = { id:string; name:string; country:string; city:string; currency:string; active_parent:string; created_at:string; updated_at:string; members_count:number; children_count:number; pending_invitations:number };
type CatalogItem = { id:string; code:string; title:string; name:string; name_en:string; item_type:string; kind:string; description:string|null; category:string; category_label:string; country:string; city:string; price_egp:number; price_sar:number; is_active:boolean; is_sponsored:boolean; emoji:string; created_at:string; updated_at:string; service_duration_minutes:number|null; booking_required:boolean; validity_days:number|null; listing_starts_at:string|null; listing_ends_at:string|null; fulfillment_mode:string; provider_name:string|null; marketplace_visible:boolean; brand:string|null; age_range:string|null; gallery_images:string[]; variants:string[]; specifications_ar:string[]; specifications_en:string[] };
type AuditEvent = { id:number; action:string; target_type:string|null; target_id:string|null; actor_auth_user_id:string|null; actor_email:string|null; created_at:string };
type AdminAccessContext = { authorized:boolean; role_key:string; role_name:string; is_super_admin:boolean; permissions:string[] };
type StaffDirectory = { id:string; employee_code:string; name:string; email:string; phone:string|null; department:string; title:string; status:string; cohort:string; manager_id:string|null; manager_name:string|null; account_linked:boolean; start_date:string|null; created_at:string; updated_at:string };
type AdminFamilyDetail = { id:string; name:string; country:string; city:string; currency:string; active_parent:string; created_at:string; updated_at:string; members:{id:string;name:string;role:string|null;email:string|null;phone:string|null;verified:boolean;created_at:string}[]; children:{id:string;name:string;age_stage:string;gender:string|null;birth:string|null;interests:string|null;passions_or_heroes:string|null;emoji:string;growth_height_cm:number|null;growth_weight_kg:number|null;life_records_count:number;last_record_at:string|null}[]; invitations:{id:string;partner_name:string;partner_email:string;partner_phone:string;partner_role:string;method:string;status:string;verified:boolean;expires_at:string;accepted_at:string|null;invited_by_name:string|null}[]; record_summary:{type:string;count:number;last_record_at:string}[] };
type AdminUserDetail = { user:{id:string;name:string;role:string|null;email:string|null;phone:string|null;country:string;verified:boolean;auth_linked:boolean;created_at:string;updated_at:string}; family:AdminFamilyDetail|null };
type AnalyticsSnapshot = { generated_at:string; period_days:number; metrics:{users_total:number;verified_users:number;users_with_family:number;families_total:number;families_with_children:number;families_with_records:number;active_families_period:number;records_period:number;invitations_total:number;invitations_pending:number;invitations_accepted:number;invitation_acceptance_rate:number}; country_mix:{country:string;count:number}[]; role_mix:{role:string;count:number}[]; invitation_funnel:{status:string;count:number}[]; activity_series:{date:string;count:number}[] };

type PageKey = 'overview' | 'analytics' | 'users' | 'families' | 'team' | 'access' | 'content' | 'store' | 'security' | 'settings';
type B2BPartner = {id:string;partner_code:string;legal_name:string;display_name:string;partner_type:string;tax_number:string|null;country:string;city:string;contact_name:string|null;email:string|null;phone:string|null;website:string|null;status:string;currency:string;payment_terms_days:number;credit_limit:number;notes:string|null};
type B2BProduct = {id:string;sku:string;partner_id:string|null;partner_name:string;name_ar:string;name_en:string;description:string|null;category:string;unit:string;min_order_qty:number;cost_price:number;wholesale_price:number;retail_price:number;currency:string;tax_rate:number;stock_qty:number|null;reserved_qty:number;reorder_level:number;price_tiers:{min_qty:number;unit_price:number}[];country:string;city:string|null;status:string;image_path?:string|null};
type B2BOrder = {id:string;order_no:string;status:string;currency:string;subtotal:number;tax_total:number;total:number;requested_delivery_date:string|null;created_at:string;buyer_name:string};
type B2BQuote = {id:string;quote_no:string;order_id:string;order_no:string;status:string;valid_until:string|null;subtotal:number;tax_total:number;total:number;terms:string|null;created_at:string;buyer_name:string};
type B2BInvoice = {id:string;invoice_no:string;order_id:string;order_no:string;status:string;currency:string;total:number;amount_paid:number;balance_due:number;due_date:string|null;issued_at:string|null;created_at:string;buyer_name:string};
type B2BInventoryMovement = {id:number;movement_type:string;quantity_delta:number;reference:string;notes:string;created_at:string};
type AdminRbacSnapshot = {roles:{role_key:string;display_name:string;description:string;is_system:boolean;permission_keys:string[]}[];permissions:{permission_key:string;area:string;action:string;description:string}[];staff:{id:string;employee_code:string;name:string;email:string;department:string;status:string;role_key:string;auth_user_id:string|null;account_linked:boolean}[];overrides:{auth_user_id:string;staff_id:string|null;staff_name:string|null;permission_key:string;effect:'grant'|'deny'}[]};
type B2BStoreSnapshot = {metrics:{partners_total:number;partners_active:number;products_total:number;products_active:number;products_low_stock:number;orders_total:number;orders_open:number;quotes_pending:number;invoices_unpaid:number};partners_total:number;partners:B2BPartner[];products_total:number;products:B2BProduct[];orders:B2BOrder[];quotes_total:number;quotes:B2BQuote[];invoices_total:number;invoices:B2BInvoice[]};
const NAV: { id: PageKey; ar: string; en: string; icon: React.ElementType; group: string }[] = [
  { id: 'overview', ar: 'الرؤية العامة', en: 'Overview', icon: LayoutDashboard, group: 'main' },
  { id: 'analytics', ar: 'التحليلات والتقارير', en: 'Analytics & Reports', icon: ChartNoAxesCombined, group: 'main' },
  { id: 'users', ar: 'المستخدمون', en: 'Users', icon: Users, group: 'manage' },
  { id: 'families', ar: 'الأسر والأطفال', en: 'Families & Children', icon: Baby, group: 'manage' },
  { id: 'content', ar: 'المحتوى والخدمات', en: 'Content & Services', icon: BookOpen, group: 'manage' },
  { id: 'store', ar: 'المتجر وMarketplace', en: 'Marketplace & Commerce', icon: Store, group: 'manage' },
  { id: 'team', ar: 'فريق العمل', en: 'Team & Workforce', icon: UserRoundCog, group: 'manage' },
  { id: 'access', ar: 'الأدوار والصلاحيات', en: 'Roles & Permissions', icon: ShieldCheck, group: 'manage' },
  { id: 'security', ar: 'الأمان وسجل النشاط', en: 'Security & Audit', icon: ShieldCheck, group: 'system' },
  { id: 'settings', ar: 'إعدادات المنصة', en: 'Platform Settings', icon: Settings2, group: 'system' },
];

const PAGE_PERMISSION: Record<PageKey,string> = { overview:'dashboard.view', analytics:'analytics.view', users:'users.view', families:'families.view', team:'team.view', access:'roles.view', content:'content.view', store:'store.view', security:'audit_logs.view', settings:'system.settings.view' };


const COLORS = ['#0d9488', '#0284c7', '#f97316', '#8b5cf6', '#e86a3d', '#64748b'];
const number = (n: number) => new Intl.NumberFormat('en-US').format(n || 0);
const dateLabel = (v: string, en: boolean) => new Date(v).toLocaleDateString(en ? 'en-US' : 'ar-SA', { day: 'numeric', month: 'short' });
const recordLabel = (v: string, en: boolean) => {
  const map: Record<string, [string,string]> = {
    sleep_log: ['النوم', 'Sleep'], education: ['التعليم', 'Education'], nutrition: ['التغذية', 'Nutrition'],
    sports: ['الرياضة', 'Sports'], routine: ['الروتين', 'Routine'], growth_measurement: ['النمو', 'Growth'],
    vaccination: ['التطعيمات', 'Vaccinations'], medical_event: ['حدث صحي', 'Health event'],
    milestone: ['إنجاز', 'Milestone'], hobby: ['الهوايات', 'Hobbies'], emotional_social: ['المزاج', 'Mood'],
    memory: ['الذكريات', 'Memories'], daily_note: ['ملاحظة يومية', 'Daily note'], other: ['أخرى', 'Other']
  };
  return map[v]?.[en ? 1 : 0] || v;
};
const deptLabel = (v: string, en: boolean) => {
  const map: Record<string,[string,string]> = {
    executive:['الإدارة التنفيذية','Executive'], operations:['العمليات','Operations'], sales:['المبيعات','Sales'],
    marketing:['التسويق','Marketing'], customer_success:['نجاح العملاء','Customer success'],
    content:['المحتوى','Content'], product:['المنتج','Product'], engineering:['التقنية','Engineering'],
    finance:['المالية','Finance'], hr:['الموارد البشرية','People & culture']
  };
  return map[v]?.[en ? 1 : 0] || v;
};


// Charts are the heaviest admin dependency; keep recharts out of the
// sign-in chunk and fetch it only when a chart actually renders.
type SeriesPoint = { date: string; count: number };
const GrowthChart = React.lazy(async () => {
  const { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } = await import('recharts');
  return { default: ({ data, en, variant, name }: { data: SeriesPoint[]; en: boolean; variant: 'signup' | 'analytics' | 'activity'; name?: string }) => (
    <ResponsiveContainer width="100%" height="100%">
      {variant === 'signup' ? (
        <AreaChart data={data} margin={{top:10,right:8,left:-18,bottom:0}}><defs><linearGradient id="signupGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0d9488" stopOpacity={0.28}/><stop offset="95%" stopColor="#0d9488" stopOpacity={0.015}/></linearGradient></defs><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--admin-border)"/><XAxis dataKey="date" tickFormatter={v=>dateLabel(v,en)} tickLine={false} axisLine={false} tick={{fontSize:11,fill:'var(--admin-muted)'}} minTickGap={25}/><YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{fontSize:11,fill:'var(--admin-muted)'}}/><Tooltip labelFormatter={v=>dateLabel(String(v),en)} contentStyle={{borderRadius:12,border:'1px solid var(--admin-border)',background:'var(--admin-surface)',color:'var(--admin-text)',fontFamily:'inherit'}}/><Area type="monotone" dataKey="count" name={name} stroke="#0d9488" strokeWidth={3} fill="url(#signupGradient)" activeDot={{r:5,strokeWidth:0}}/></AreaChart>
      ) : variant === 'analytics' ? (
        <AreaChart data={data}><defs><linearGradient id="analyticsGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0284c7" stopOpacity={0.25}/><stop offset="100%" stopColor="#0284c7" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--admin-border)"/><XAxis dataKey="date" tickFormatter={v=>dateLabel(v,en)} tickLine={false} axisLine={false}/><YAxis allowDecimals={false} tickLine={false} axisLine={false}/><Tooltip/><Area dataKey="count" stroke="#0284c7" strokeWidth={3} fill="url(#analyticsGradient)"/></AreaChart>
      ) : (
        <AreaChart data={data}><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--admin-border)"/><XAxis dataKey="date" tickFormatter={v=>dateLabel(v,en)} tickLine={false} axisLine={false}/><YAxis allowDecimals={false} tickLine={false} axisLine={false}/><Tooltip/><Area dataKey="count" stroke="#0d9488" fill="#0d9488" fillOpacity={0.12}/></AreaChart>
      )}
    </ResponsiveContainer>
  ) };
});
const CountryChart = React.lazy(async () => {
  const { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } = await import('recharts');
  return { default: ({ data, name }: { data: { country: string; count: number }[]; name: string }) => (
    <ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical" margin={{left:4,right:12}}><CartesianGrid strokeDasharray="3 5" horizontal={false} stroke="var(--admin-border)"/><XAxis type="number" allowDecimals={false} hide/><YAxis type="category" dataKey="country" width={44} tickLine={false} axisLine={false}/><Tooltip/><Bar dataKey="count" name={name} fill="#0d9488" radius={[0,8,8,0]}/></BarChart></ResponsiveContainer>
  ) };
});
const RecordMixChart = React.lazy(async () => {
  const { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } = await import('recharts');
  return { default: ({ data, en }: { data: { type: string; count: number }[]; en: boolean }) => (
    <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data} dataKey="count" nameKey="type" innerRadius={60} outerRadius={90} paddingAngle={3}>{data.map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]}/>)}</Pie><Tooltip formatter={(v,n,props)=>[v,recordLabel(String(props.payload.type),en)]}/></PieChart></ResponsiveContainer>
  ) };
});
const ChartFallback = ({ en }: { en: boolean }) => <div className="admin-chart-skeleton" role="status" aria-label={en ? 'Loading chart' : 'جارٍ تحميل الرسم البياني'} />;

// A failed lazy chunk (offline, stale deploy) or a panel render error
// stays local to that panel with a friendly retry, instead of taking
// the whole admin shell down to the app-level error screen. React.lazy
// caches a rejected import, so the honest retry is a page reload.
class LazyPanelBoundary extends React.Component<{ en: boolean; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="admin-lazy-fallback" role="alert">
        <span>{this.props.en
          ? 'This panel could not load. Check the connection, then reload the page.'
          : 'تعذر تحميل هذا الجزء. تحقق من الاتصال، ثم أعد تحميل الصفحة.'}</span>
        <button type="button" className="admin-edit-btn" onClick={() => window.location.reload()}>
          {this.props.en ? 'Reload page' : 'إعادة تحميل الصفحة'}
        </button>
      </div>
    );
  }
}

// A thrown network failure must land in the same friendly error path as a
// returned error; otherwise saving/loading flags (and the modal Escape
// guard that reads them) would stick forever with no way out.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const safeRpc = async (name: string, args?: Record<string, unknown>): Promise<any> => {
  try {
    return await supabaseClient!.rpc(name, args);
  } catch {
    return { data: null, error: new Error('request failed') };
  }
};

export default function AdminPortal() {
  const [lang, setLang] = useState<'ar'|'en'>('ar');
  const [dark, setDark] = useState(false);
  const [page, setPage] = useState<PageKey>('overview');
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [period, setPeriod] = useState(30);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [currentAccess, setCurrentAccess] = useState<AdminAccessContext|null>(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  // Search fields fetch per keystroke otherwise; a short pause keeps
  // typing calm and saves requests on slow connections. Clearing the
  // field (or switching page, which clears it) applies immediately.
  useEffect(() => {
    if (!query) { setDebouncedQuery(''); return; }
    const id = window.setTimeout(() => setDebouncedQuery(query), 250);
    return () => window.clearTimeout(id);
  }, [query]);
  const [toast, setToast] = useState('');
  const [staffModal, setStaffModal] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [savingStaff, setSavingStaff] = useState(false);
  const [staffForm, setStaffForm] = useState({ fullName:'', email:'', phone:'', department:'operations', jobTitle:'', cohort:'first_50', status:'planned', managerId:'' });
  const [staffRows, setStaffRows] = useState<StaffDirectory[]>([]);
  const [rbacSnapshot, setRbacSnapshot] = useState<AdminRbacSnapshot|null>(null);
  const [rbacLoading, setRbacLoading] = useState(false);
  const [rbacSaving, setRbacSaving] = useState(false);
  const [rbacRoleKey, setRbacRoleKey] = useState('sales_manager');
  const [rbacPermissionDraft, setRbacPermissionDraft] = useState<string[]>([]);
  const [rbacStaffId, setRbacStaffId] = useState('');
  const [rbacPermissionKey, setRbacPermissionKey] = useState('');
  const [rbacEffect, setRbacEffect] = useState<'grant'|'deny'|'inherit'>('inherit');
  const [userRows, setUserRows] = useState<DirectoryUser[]>([]);
  const [familyRows, setFamilyRows] = useState<DirectoryFamily[]>([]);
  const [directoryTotal, setDirectoryTotal] = useState(0);
  const [directoryPage, setDirectoryPage] = useState(0);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [catalogRows, setCatalogRows] = useState<CatalogItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [b2bStore, setB2bStore] = useState<B2BStoreSnapshot | null>(null);
  const [storeTab, setStoreTab] = useState<'overview'|'marketplace'|'partners'|'products'|'orders'|'quotes'|'invoices'>('overview');
  const [storeModal, setStoreModal] = useState<'partner'|'product'|null>(null);
  const [inventoryProduct, setInventoryProduct] = useState<B2BProduct|null>(null);
  const [inventoryRows, setInventoryRows] = useState<B2BInventoryMovement[]>([]);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [paymentInvoice, setPaymentInvoice] = useState<B2BInvoice|null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderBuyerId, setOrderBuyerId] = useState('');
  const [orderDeliveryDate, setOrderDeliveryDate] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [orderLines, setOrderLines] = useState([{productId:'',quantity:'1'}]);
  const [savingOrder, setSavingOrder] = useState(false);
  const [documentModal, setDocumentModal] = useState<{kind:'quote'|'invoice';order:B2BOrder}|null>(null);
  const [documentDate, setDocumentDate] = useState('');
  const [documentTerms, setDocumentTerms] = useState('');
  const [savingDocument, setSavingDocument] = useState(false);
  const [editingStoreId, setEditingStoreId] = useState<string|null>(null);
  const [savingStore, setSavingStore] = useState(false);
  const [updatingProductStatus, setUpdatingProductStatus] = useState<string | null>(null);
  const [storeForm, setStoreForm] = useState({legalName:'',displayName:'',partnerType:'supplier',taxNumber:'',country:'SA',city:'',contactName:'',email:'',phone:'',website:'',partnerStatus:'prospect',currency:'SAR',paymentTermsDays:'0',creditLimit:'0',notes:'',partnerId:'',nameAr:'',nameEn:'',description:'',category:'general',unit:'piece',minOrderQty:'1',costPrice:'0',wholesalePrice:'0',retailPrice:'0',taxRate:'15',stockQty:'',reorderLevel:'0',priceTiers:'[]',productCountry:'SA',productCity:'',productStatus:'draft'});
  const [auditRows, setAuditRows] = useState<AuditEvent[]>([]);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [userDetail, setUserDetail] = useState<AdminUserDetail | null>(null);
  const [familyDetail, setFamilyDetail] = useState<AdminFamilyDetail | null>(null);
  const [analyticsSnapshot, setAnalyticsSnapshot] = useState<AnalyticsSnapshot | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [catalogModal, setCatalogModal] = useState(false);
  const [editingCatalogId, setEditingCatalogId] = useState<string | null>(null);
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [catalogForm, setCatalogForm] = useState({ title:'', nameEn:'', itemType:'product', category:'toys', categoryLabel:'ألعاب وتنمية', description:'', country:'ALL', city:'', priceEgp:'0', priceSar:'0', emoji:'🧸', isSponsored:false, isActive:true, durationMinutes:'', bookingRequired:false, validityDays:'', listingStartsAt:'', listingEndsAt:'', fulfillmentMode:'shipping', providerName:'', marketplaceVisible:true, brand:'', ageRange:'', galleryImages:'', variants:'', specificationsAr:'', specificationsEn:'' });
  const en = lang === 'en';
  const t = (ar: string, english: string) => en ? english : ar;
  // One friendly failure shape for every admin action: what failed, then
  // the next step. Raw backend messages never reach the screen.
  const failToast = (ar: string, english: string) => t(
    `${ar}. حاول مرة أخرى، ولو استمرت المشكلة تحقق من الاتصال والصلاحيات.`,
    `${english}. Try again; if it persists, check connection and access.`,
  );

  // Latest-request-wins guards: rapid search/page/period changes used to
  // let a slow earlier response overwrite fresher rows and clear the
  // loading flag the newer request still owned.
  const requestSeqRef = useRef<Record<string, number>>({});
  const nextSeq = (key: string) => (requestSeqRef.current[key] = (requestSeqRef.current[key] || 0) + 1);
  const isCurrentSeq = (key: string, seq: number) => requestSeqRef.current[key] === seq;
  // Synchronous busy keys for one-click actions with no saving state of
  // their own, so a double click cannot fire the same write twice.
  const busyKeysRef = useRef<Set<string>>(new Set());
  const claimBusy = (key: string) => {
    if (busyKeysRef.current.has(key)) return false;
    busyKeysRef.current.add(key);
    return true;
  };
  const releaseBusy = (key: string) => { busyKeysRef.current.delete(key); };

  useEffect(() => {
    document.documentElement.lang = en ? 'en' : 'ar';
    document.documentElement.dir = en ? 'ltr' : 'rtl';
    document.documentElement.dataset.theme = 'dad';
    document.documentElement.dataset.colorMode = dark ? 'dark' : 'light';
    document.title = en ? 'Nekbaar | Control Center' : 'نكبر | مركز القيادة';
  }, [en, dark]);

  const loadSnapshot = useCallback(async (days = period, quiet = false) => {
    if (!supabaseClient) return;
    const seq = nextSeq('snapshot');
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    const { data, error } = await safeRpc('admin_get_dashboard_snapshot', { p_period_days: days });
    if (!isCurrentSeq('snapshot', seq)) return;
    if (error) {
      setToast(t('تعذر تحديث بيانات اللوحة. تحقق من الاتصال والصلاحيات.','Could not refresh dashboard data. Check connection and access.'));
    } else if (data) {
      setSnapshot(data as Snapshot);
    } else {
      setToast(t('تعذر تحديث بيانات اللوحة. تحقق من الاتصال والصلاحيات.','Could not refresh dashboard data. Check connection and access.'));
    }
    setLoading(false);
    setRefreshing(false);
  }, [period, en]);

  const verify = useCallback(async () => {
    if (!supabaseClient) { setChecking(false); setAuthError(t('خدمة البيانات غير متاحة حالياً.','Data service is unavailable.')); return; }
    const seq = nextSeq('verify');
    setChecking(true);
    const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession().catch(() => ({ data: { session: null }, error: new Error('session failed') }));
    if (!isCurrentSeq('verify', seq)) return;
    if (sessionError) { setAuthorized(false); setChecking(false); setLoading(false); setAuthError(t('تعذر التحقق من الجلسة. حاول تسجيل الدخول مرة أخرى.','Could not verify your session. Try signing in again.')); return; }
    if (!sessionData.session) { setAuthorized(false); setChecking(false); setLoading(false); return; }
    const { data, error } = await safeRpc('admin_verify_session');
    if (!isCurrentSeq('verify', seq)) return;
    const allowed = !error && Boolean(data?.authorized);
    if (error) setAuthError(t('تعذر التحقق من صلاحية الإدارة. حاول مرة أخرى.','Could not verify administrator access. Try again.'));
    else if (!allowed) setAuthError(t('الحساب ده مش مصرح له بدخول الإدارة.','This account is not authorized for the admin area.'));
    else setAuthError('');
    setCurrentAccess(allowed ? {authorized:true,role_key:String(data?.role_key||data?.role||'employee'),role_name:String(data?.role_name||data?.role_key||'Staff'),is_super_admin:Boolean(data?.is_super_admin),permissions:Array.isArray(data?.permissions)?data.permissions:[]} : null);
    setAuthorized(allowed);
    setChecking(false);
    if (allowed) await loadSnapshot(period);
  }, [period, loadSnapshot, en]);

  useEffect(() => {
    void verify();
    if (!supabaseClient) return;
    const { data } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (!session) { nextSeq('verify'); setAuthorized(false); setCurrentAccess(null); setSnapshot(null); }
      else window.setTimeout(() => { void verify(); }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!authorized) return;
    void loadSnapshot(period);
  }, [period]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), /^(تعذر|لا يمكن|شرائح|اختر|فشل|Could not|Invalid|Select a|A product needs)/.test(toast) ? 7000 : 3600);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Escape inside an admin search clears it (and resets paging) instead
  // of falling through to the modal/drawer Escape handler below.
  const clearSearchOnEscape = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape' || !query) return;
    event.preventDefault();
    setQuery('');
    setDirectoryPage(0);
  };
  // Pagination buttons disable while the next page loads (and at the
  // ends), which dropped keyboard focus to <body> on every page change.
  // Focus lands on the page indicator instead; Tab then reaches Next.
  const paginationFocusRef = useRef(false);
  const goToDirectoryPage = (next: number) => {
    paginationFocusRef.current = true;
    setDirectoryPage(next);
  };
  useEffect(() => {
    if (!paginationFocusRef.current) return;
    paginationFocusRef.current = false;
    const id = window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('.admin-pagination small')
        ?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [directoryPage]);

  // Escape closes only the topmost admin modal (reverse render order);
  // a save in flight in that modal is never interrupted, and an unrelated
  // save elsewhere no longer blocks closing. The dynamic-content modal
  // and nested confirm groups handle their own Escape, so this handler
  // must not also close things behind them.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('.dynamic-content-modal')) return;
      const target = event.target as Element | null;
      if (target?.closest?.('[data-admin-modal] [role="group"]')) return;
      if (catalogModal) { if (!savingCatalog) setCatalogModal(false); }
      else if (paymentInvoice) { if (!savingPayment) setPaymentInvoice(null); }
      else if (inventoryProduct) { nextSeq('inventory'); setInventoryProduct(null); }
      else if (documentModal) { if (!savingDocument) setDocumentModal(null); }
      else if (orderModalOpen) { if (!savingOrder) setOrderModalOpen(false); }
      else if (storeModal) { if (!savingStore) setStoreModal(null); }
      else if (staffModal) { if (!savingStaff) setStaffModal(false); }
      else if (detailModalOpen) { nextSeq('detail'); setDetailModalOpen(false); setUserDetail(null); setFamilyDetail(null); }
      else if (mobileNav) setMobileNav(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [catalogModal, paymentInvoice, inventoryProduct, documentModal, orderModalOpen, storeModal, staffModal, detailModalOpen, mobileNav, savingStaff, savingStore, savingOrder, savingDocument, savingPayment, savingCatalog]);

  // Full modal focus management for every admin modal: focus moves in on
  // open, Tab/Shift+Tab cycle inside (even if focus somehow lands
  // outside), the background is inert, page scroll locks, and focus
  // returns to the opener on close — or to a visible topbar/nav control
  // if the opener was removed by a list refresh.
  const anyAdminModal = detailModalOpen || staffModal || Boolean(storeModal) || orderModalOpen
    || Boolean(documentModal) || Boolean(inventoryProduct) || Boolean(paymentInvoice) || catalogModal;
  useEffect(() => {
    if (!anyAdminModal) return;
    const opener = document.activeElement instanceof HTMLElement
      && !document.activeElement.closest('[data-admin-modal]')
      ? document.activeElement : null;
    const dialog = () => {
      const backdrops = document.querySelectorAll<HTMLElement>('[data-admin-modal]');
      return backdrops.length ? backdrops[backdrops.length - 1].firstElementChild as HTMLElement | null : null;
    };
    const focusables = () => {
      const root = dialog();
      if (!root) return [] as HTMLElement[];
      return Array.from(root.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((el) => el.getClientRects().length > 0);
    };
    const background = Array.from(document.querySelectorAll<HTMLElement>(
      '.admin-app > .admin-sidebar, .admin-app > .admin-mobile-scrim, .admin-app > .admin-main',
    ));
    background.forEach((el) => { (el as HTMLElement & { inert: boolean }).inert = true; });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Form modals land on their first field; read-only modals land on the
    // dialog itself so a stray Enter cannot hit the close button.
    const initial = focusables().find((el) => /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName))
      || dialog();
    initial?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = focusables();
      const root = dialog();
      if (!items.length) { event.preventDefault(); root?.focus({ preventScroll: true }); return; }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (!active || !root?.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({ preventScroll: true });
      } else if (event.shiftKey && active === first) {
        event.preventDefault(); last.focus({ preventScroll: true });
      } else if (!event.shiftKey && active === last) {
        event.preventDefault(); first.focus({ preventScroll: true });
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      const root = dialog();
      if (root && event.target instanceof Node && !root.contains(event.target)) {
        (focusables()[0] || root).focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
      background.forEach((el) => { (el as HTMLElement & { inert: boolean }).inert = false; });
      document.body.style.overflow = previousOverflow;
      const fallback = Array.from(document.querySelectorAll<HTMLElement>(
        '.admin-menu-btn, .admin-nav-item.active, .admin-topbar .admin-icon-btn',
      )).find((el) => el.getClientRects().length > 0);
      const target = opener && opener.isConnected
        && !(opener as HTMLButtonElement).disabled && opener.getClientRects().length > 0
        ? opener : fallback;
      target?.focus({ preventScroll: true });
    };
  }, [anyAdminModal]);

  // Sidebar is defined inside this component, so changing page remounts
  // it and keyboard focus falls to <body>. When that happens, put focus
  // back on the now-current nav item; if focus survived elsewhere (or
  // the mobile drawer owns it), leave it alone.
  const adminPageRef = useRef(page);
  useEffect(() => {
    const changed = adminPageRef.current !== page;
    adminPageRef.current = page;
    if (!changed || !authorized || mobileNav) return;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    document.querySelector<HTMLElement>('.admin-nav-item.active')
      ?.focus({ preventScroll: true });
  }, [page, authorized, mobileNav]);

  // Mobile drawer: focus moves to its close button on open and back to
  // the menu button on close (Escape, scrim, close, or choosing a page),
  // instead of stranding focus in the off-canvas sidebar.
  const mobileNavWasOpenRef = useRef(false);
  useEffect(() => {
    if (mobileNav) {
      mobileNavWasOpenRef.current = true;
      document.querySelector<HTMLElement>('.admin-mobile-close')?.focus({ preventScroll: true });
    } else if (mobileNavWasOpenRef.current) {
      mobileNavWasOpenRef.current = false;
      const active = document.activeElement as HTMLElement | null;
      if (!active || active === document.body || active.closest('.admin-sidebar, .admin-mobile-scrim')) {
        document.querySelector<HTMLElement>('.admin-menu-btn')?.focus({ preventScroll: true });
      }
    }
  }, [mobileNav]);

  const login = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabaseClient || signingIn || !claimBusy('login')) { if (!supabaseClient) setAuthError(t('خدمة البيانات غير متاحة حالياً.','Data service is unavailable.')); return; }
    setSigningIn(true);
    setAuthError('');
    const { error } = await supabaseClient.auth.signInWithPassword({ email: email.trim(), password })
      .catch(() => ({ error: new Error('sign-in failed') }));
    if (error) { releaseBusy('login'); setSigningIn(false); setAuthError(t('تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور وحاول مرة أخرى.','Could not sign in. Check your email and password and try again.')); return; }
    await verify();
    releaseBusy('login');
    setSigningIn(false);
  };
  const logout = async () => {
    if (!claimBusy('logout')) return;
    const { error } = supabaseClient
      ? await supabaseClient.auth.signOut().catch(() => ({ error: new Error('sign-out failed') }))
      : { error: null };
    releaseBusy('logout');
    if (error) { setToast(t('تعذر تسجيل الخروج. حاول مرة أخرى.','Could not sign out. Try again.')); return; }
    setAuthorized(false);
    setCurrentAccess(null);
    setSnapshot(null);
  };

  const k = snapshot?.kpis;
  const loadDirectory = useCallback(async () => {
    if (!supabaseClient || (page !== 'users' && page !== 'families')) return;
    const seq = nextSeq('directory');
    setDirectoryLoading(true);
    const args = { p_search: debouncedQuery.trim() || null, p_limit: 25, p_offset: directoryPage * 25 };
    if (page === 'users') {
      const { data, error } = await safeRpc('admin_get_user_directory', args);
      if (!isCurrentSeq('directory', seq)) return;
      if (error) setToast(failToast('تعذر تحميل دليل المستخدمين','Could not load user directory'));
      else {
        const result = data as { items?: DirectoryUser[]; total_count?: number };
        setUserRows(Array.isArray(result?.items) ? result.items : []);
        setDirectoryTotal(Number(result?.total_count || 0));
      }
    } else {
      const { data, error } = await safeRpc('admin_get_family_directory', args);
      if (!isCurrentSeq('directory', seq)) return;
      if (error) setToast(failToast('تعذر تحميل دليل الأسر','Could not load family directory'));
      else {
        const result = data as { items?: DirectoryFamily[]; total_count?: number };
        setFamilyRows(Array.isArray(result?.items) ? result.items : []);
        setDirectoryTotal(Number(result?.total_count || 0));
      }
    }
    if (isCurrentSeq('directory', seq)) setDirectoryLoading(false);
  }, [page, debouncedQuery, directoryPage, en]);

  useEffect(() => {
    if (authorized && (page === 'users' || page === 'families')) void loadDirectory();
  }, [authorized, page, loadDirectory]);

  const openUserDetail = async (id:string) => {
    if (!supabaseClient) return;
    const seq = nextSeq('detail');
    setDetailModalOpen(true); setDetailLoading(true); setUserDetail(null); setFamilyDetail(null);
    const { data, error } = await safeRpc('admin_get_user_detail', { p_user_id:id });
    if (!isCurrentSeq('detail', seq)) return;
    setDetailLoading(false);
    if (error) { setDetailModalOpen(false); setToast(failToast('تعذر تحميل تفاصيل المستخدم','Could not load user details')); return; }
    setUserDetail(data as AdminUserDetail);
  };

  const openFamilyDetail = async (id:string) => {
    if (!supabaseClient) return;
    const seq = nextSeq('detail');
    setDetailModalOpen(true); setDetailLoading(true); setUserDetail(null); setFamilyDetail(null);
    const { data, error } = await safeRpc('admin_get_family_detail', { p_family_id:id });
    if (!isCurrentSeq('detail', seq)) return;
    setDetailLoading(false);
    if (error) { setDetailModalOpen(false); setToast(failToast('تعذر تحميل تفاصيل الأسرة','Could not load family details')); return; }
    setFamilyDetail(data as AdminFamilyDetail);
  };

  const closeDetailModal = () => { nextSeq('detail'); setDetailModalOpen(false); setUserDetail(null); setFamilyDetail(null); };

  const loadRbacSnapshot = useCallback(async () => {
    if(!supabaseClient||page!=='access')return;const seq=nextSeq('rbac');setRbacLoading(true);
    const {data,error}=await safeRpc('admin_get_rbac_snapshot');
    if(!isCurrentSeq('rbac',seq))return;
    if(error)setToast(failToast('تعذر تحميل الأدوار والصلاحيات','Could not load roles and permissions'));
    else setRbacSnapshot(data as AdminRbacSnapshot);
    setRbacLoading(false);
  },[page,en]);
  useEffect(()=>{if(authorized&&page==='access')void loadRbacSnapshot();},[authorized,page,loadRbacSnapshot]);
  useEffect(()=>{const role=rbacSnapshot?.roles.find(r=>r.role_key===rbacRoleKey);if(role)setRbacPermissionDraft(role.permission_keys||[]);},[rbacSnapshot,rbacRoleKey]);
  useEffect(()=>{if(!rbacStaffId&&rbacSnapshot?.staff.length){const linked=rbacSnapshot.staff.find(s=>s.account_linked);if(linked)setRbacStaffId(linked.id);}},[rbacSnapshot,rbacStaffId]);
  const saveRolePermissions = async () => {
    if(!supabaseClient||rbacSaving)return;setRbacSaving(true);
    const {error}=await safeRpc('admin_save_role_permissions',{p_role_key:rbacRoleKey,p_permission_keys:rbacPermissionDraft});
    setRbacSaving(false);if(error)setToast(failToast('تعذر حفظ صلاحيات الدور','Could not save role permissions'));else{setToast(t('تم حفظ صلاحيات الدور.','Role permissions saved.'));await loadRbacSnapshot();}
  };
  const assignStaffRole = async (staffId:string,roleKey:string) => {
    if(!supabaseClient||!claimBusy('staff-role:'+staffId))return;const {error}=await safeRpc('admin_save_staff_role',{p_staff_id:staffId,p_role_key:roleKey});releaseBusy('staff-role:'+staffId);
    if(error)setToast(failToast('تعذر تغيير دور الموظف','Could not change staff role'));else{setToast(t('تم تحديث دور الموظف.','Staff role updated.'));await loadRbacSnapshot();}
  };
  const saveStaffOverride = async () => {
    if(!supabaseClient||!rbacStaffId||!rbacPermissionKey||rbacSaving)return;setRbacSaving(true);
    const {error}=await safeRpc('admin_save_staff_permission_override',{p_staff_id:rbacStaffId,p_permission_key:rbacPermissionKey,p_effect:rbacEffect});
    setRbacSaving(false);if(error)setToast(failToast('تعذر حفظ الاستثناء','Could not save override'));else{setToast(t('تم تحديث الاستثناء الفردي.','Individual permission override updated.'));await loadRbacSnapshot();}
  };

  const loadStaffDirectory = useCallback(async () => {
    if (!supabaseClient || page !== 'team') return;
    const seq = nextSeq('directory');
    setDirectoryLoading(true);
    const { data, error } = await safeRpc('admin_get_staff_directory', { p_search: debouncedQuery.trim() || null, p_limit: 100, p_offset: 0 });
    if (!isCurrentSeq('directory', seq)) return;
    if (error) setToast(failToast('تعذر تحميل هيكل الفريق','Could not load workforce directory'));
    else {
      const result = data as { items?: StaffDirectory[]; total_count?: number };
      setStaffRows(Array.isArray(result?.items) ? result.items : []);
      setDirectoryTotal(Number(result?.total_count || 0));
    }
    setDirectoryLoading(false);
  }, [page, debouncedQuery, en]);

  useEffect(() => { if (authorized && page === 'team') void loadStaffDirectory(); }, [authorized, page, loadStaffDirectory]);

  const loadAnalytics = useCallback(async () => {
    if (!supabaseClient || page !== 'analytics') return;
    const seq = nextSeq('analytics');
    setAnalyticsLoading(true);
    const { data, error } = await safeRpc('admin_get_analytics_snapshot', { p_period_days: period });
    if (!isCurrentSeq('analytics', seq)) return;
    if (error) setToast(failToast('تعذر تحميل التحليلات','Could not load analytics'));
    else setAnalyticsSnapshot(data as AnalyticsSnapshot);
    setAnalyticsLoading(false);
  }, [page, period, en]);

  useEffect(() => { if (authorized && page === 'analytics') void loadAnalytics(); }, [authorized, page, period, loadAnalytics]);

  const exportSnapshot = () => {
    if (!snapshot) return;
    const rows = [
      ['metric','value'], ...Object.entries(snapshot.kpis).map(([key,value]) => [key,String(value)]),
      ['generated_at',snapshot.generated_at]
    ];
    const csv = rows.map(row => row.map(cell => '"' + String(cell).replace(/"/g,'""') + '"').join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'nekbaar-platform-overview.csv'; anchor.click();
    URL.revokeObjectURL(url);
    setToast(t('تم تجهيز تقرير المؤشرات.','KPI report exported.'));
  };

  const openStaffModal = (staff?: StaffDirectory) => {
    setEditingStaffId(staff?.id || null);
    setStaffForm(staff ? {
      fullName: staff.name || '', email: staff.email || '', phone: staff.phone || '',
      department: staff.department || 'operations', jobTitle: staff.title || '',
      cohort: staff.cohort || 'first_50', status: staff.status || 'planned', managerId: staff.manager_id || ''
    } : { fullName:'', email:'', phone:'', department:'operations', jobTitle:'', cohort:'first_50', status:'planned', managerId:'' });
    setStaffModal(true);
  };
  const saveStaff = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabaseClient || savingStaff) return;
    setSavingStaff(true);
    const { error } = await safeRpc('admin_save_staff_hierarchy', {
      p_id: editingStaffId, p_full_name: staffForm.fullName, p_email: staffForm.email,
      p_department: staffForm.department, p_job_title: staffForm.jobTitle,
      p_phone: staffForm.phone || null, p_cohort: staffForm.cohort,
      p_employment_status: staffForm.status, p_manager_id: staffForm.managerId || null
    });
    setSavingStaff(false);
    if (error) {
      setToast(failToast('تعذر حفظ الموظف','Could not save employee'));
      return;
    }
    setStaffModal(false);
    setToast(editingStaffId ? t('تم تحديث بيانات الموظف.','Employee updated.') : t('تمت إضافة الموظف إلى الهيكل.','Employee added to workforce.'));
    await loadStaffDirectory();
    await loadSnapshot(period, true);
  };

  const loadB2BStore = useCallback(async () => {
    if (!supabaseClient || page !== 'store') return;
    const seq = nextSeq('directory');
    setDirectoryLoading(true);
    const { data, error } = await safeRpc('admin_get_b2b_store_snapshot', { p_search:debouncedQuery.trim()||null, p_limit:50, p_offset:directoryPage*50 });
    if (!isCurrentSeq('directory', seq)) return;
    if (error) setToast(failToast('تعذر تحميل إدارة المتجر','Could not load B2B store'));
    else setB2bStore(data as B2BStoreSnapshot);
    setDirectoryLoading(false);
  }, [page,debouncedQuery,directoryPage,en]);

  useEffect(() => { if (authorized && page === 'store') void loadB2BStore(); }, [authorized,page,loadB2BStore]);

  const openStoreModal = (kind:'partner'|'product', row?:B2BPartner|B2BProduct) => {
    setStoreModal(kind); setEditingStoreId(row?.id||null);
    if (kind==='partner' && row && 'partner_code' in row) setStoreForm(v=>({...v,legalName:row.legal_name,displayName:row.display_name,partnerType:row.partner_type,taxNumber:row.tax_number||'',country:row.country,city:row.city,contactName:row.contact_name||'',email:row.email||'',phone:row.phone||'',website:row.website||'',partnerStatus:row.status,currency:row.currency,paymentTermsDays:String(row.payment_terms_days),creditLimit:String(row.credit_limit),notes:row.notes||''}));
    else if(kind==='product' && row && 'sku' in row) setStoreForm(v=>({...v,partnerId:row.partner_id||'',nameAr:row.name_ar,nameEn:row.name_en,description:row.description||'',category:row.category,unit:row.unit,minOrderQty:String(row.min_order_qty),costPrice:String(row.cost_price),wholesalePrice:String(row.wholesale_price),retailPrice:String(row.retail_price),currency:row.currency,taxRate:String(row.tax_rate),stockQty:row.stock_qty===null?'':String(row.stock_qty),reorderLevel:String(row.reorder_level||0),priceTiers:JSON.stringify(row.price_tiers||[],null,2),productCountry:row.country,productCity:row.city||'',productStatus:row.status}));
    else setStoreForm(v=>({...v,legalName:'',displayName:'',partnerType:'supplier',taxNumber:'',country:'SA',city:'',contactName:'',email:'',phone:'',website:'',partnerStatus:'prospect',currency:'SAR',paymentTermsDays:'0',creditLimit:'0',notes:'',partnerId:'',nameAr:'',nameEn:'',description:'',category:'general',unit:'piece',minOrderQty:'1',costPrice:'0',wholesalePrice:'0',retailPrice:'0',taxRate:'15',stockQty:'',reorderLevel:'0',priceTiers:'[]',productCountry:'SA',productCity:'',productStatus:'draft'}));
  };

  const saveStoreRecord = async (event:React.FormEvent) => {
    event.preventDefault(); if(!supabaseClient||savingStore||!storeModal)return; setSavingStore(true);
    const rpc=storeModal==='partner'?'admin_save_b2b_partner':'admin_save_b2b_product_v2';
    let priceTiers:{min_qty:number;unit_price:number}[]=[];
    if(storeModal==='product'){try{priceTiers=JSON.parse(storeForm.priceTiers||'[]');if(!Array.isArray(priceTiers)||priceTiers.some(x=>!Number.isFinite(Number(x.min_qty))||Number(x.min_qty)<=0||!Number.isFinite(Number(x.unit_price))||Number(x.unit_price)<0))throw new Error('Invalid tiers');}catch{setSavingStore(false);setToast(t('شرائح الأسعار غير صحيحة. راجع صيغة JSON.','Invalid price tiers. Check the JSON format.'));return;}}
    const args=storeModal==='partner'?{p_id:editingStoreId,p_legal_name:storeForm.legalName,p_display_name:storeForm.displayName,p_partner_type:storeForm.partnerType,p_tax_number:storeForm.taxNumber||null,p_country:storeForm.country,p_city:storeForm.city,p_contact_name:storeForm.contactName||null,p_email:storeForm.email||null,p_phone:storeForm.phone||null,p_website:storeForm.website||null,p_status:storeForm.partnerStatus,p_currency:storeForm.currency,p_payment_terms_days:Number(storeForm.paymentTermsDays||0),p_credit_limit:Number(storeForm.creditLimit||0),p_notes:storeForm.notes||null}:{p_id:editingStoreId,p_partner_id:storeForm.partnerId||null,p_name_ar:storeForm.nameAr,p_name_en:storeForm.nameEn,p_description:storeForm.description||null,p_category:storeForm.category,p_unit:storeForm.unit,p_min_order_qty:Number(storeForm.minOrderQty||1),p_cost_price:Number(storeForm.costPrice||0),p_wholesale_price:Number(storeForm.wholesalePrice||0),p_retail_price:Number(storeForm.retailPrice||0),p_currency:storeForm.currency,p_tax_rate:Number(storeForm.taxRate||0),p_stock_qty:storeForm.stockQty===''?null:Number(storeForm.stockQty),p_country:storeForm.productCountry,p_city:storeForm.productCity||null,p_status:storeForm.productStatus,p_price_tiers:priceTiers,p_reorder_level:Number(storeForm.reorderLevel||0)};
    const {error}=await safeRpc(rpc,args); setSavingStore(false);
    if(error){setToast(failToast('تعذر حفظ بيانات المتجر','Could not save store record'));return;}
    setStoreModal(null);setToast(storeModal==='partner'?t('تم حفظ بيانات الشريك التجاري.','Business partner saved.'):t('تم حفظ بيانات المنتج التجاري.','B2B product saved.'));
    await loadB2BStore();
  };

  const createB2BOrder = async (event:React.FormEvent) => {
    event.preventDefault();if(!supabaseClient||savingOrder)return;setSavingOrder(true);
    const items=orderLines.filter(x=>x.productId&&Number(x.quantity)>0).map(x=>({product_id:x.productId,quantity:Number(x.quantity)}));
    if(!orderBuyerId||!items.length){setSavingOrder(false);setToast(t('اختر العميل التجاري ومنتجاً واحداً على الأقل.','Select a business buyer and at least one product.'));return;}
    const {data,error}=await safeRpc('admin_create_b2b_order',{p_buyer_partner_id:orderBuyerId,p_items:items,p_requested_delivery_date:orderDeliveryDate||null,p_notes:orderNotes||null});setSavingOrder(false);
    if(error){setToast(failToast('تعذر إنشاء طلب الشركة','Could not create B2B order'));return;}
    setOrderModalOpen(false);setOrderBuyerId('');setOrderDeliveryDate('');setOrderNotes('');setOrderLines([{productId:'',quantity:'1'}]);
    setToast(t('تم إنشاء طلب الشركة وحساب الأسعار والضريبة.','B2B order created with calculated pricing and tax.'));await loadB2BStore();
  };

  const createB2BDocument = async (event:React.FormEvent) => {
    event.preventDefault();if(!supabaseClient||!documentModal||savingDocument)return;setSavingDocument(true);
    const isQuote=documentModal.kind==='quote';
    const {error}=await safeRpc(isQuote?'admin_create_b2b_quote':'admin_create_b2b_invoice',isQuote?{p_order_id:documentModal.order.id,p_valid_until:documentDate||null,p_terms:documentTerms||null}:{p_order_id:documentModal.order.id,p_due_date:documentDate||null});
    setSavingDocument(false);if(error){setToast(failToast('تعذر إنشاء المستند التجاري','Could not create commercial document'));return;}
    setDocumentModal(null);setDocumentDate('');setDocumentTerms('');setToast(isQuote?t('تم إنشاء عرض السعر.','Quotation created.'):t('تم إنشاء الفاتورة.','Invoice created.'));await loadB2BStore();
  };

  const openInventoryHistory = async (product:B2BProduct) => {
    if(!supabaseClient)return;const seq=nextSeq('inventory');setInventoryProduct(product);setInventoryRows([]);setInventoryLoading(true);
    const {data,error}=await safeRpc('admin_get_b2b_product_inventory_history',{p_product_id:product.id,p_limit:50});
    if(!isCurrentSeq('inventory',seq))return;
    setInventoryLoading(false);
    if(error){setInventoryProduct(null);setToast(failToast('تعذر تحميل حركة المخزون','Could not load stock history'));return;}
    setInventoryRows(Array.isArray(data)?data as B2BInventoryMovement[]:[]);
  };

  const recordInvoicePayment = async (event:React.FormEvent) => {
    event.preventDefault();if(!supabaseClient||!paymentInvoice||savingPayment)return;setSavingPayment(true);
    const {error}=await safeRpc('admin_record_b2b_invoice_payment',{p_invoice_id:paymentInvoice.id,p_amount:Number(paymentAmount),p_note:paymentNote||null});
    setSavingPayment(false);
    if(error){setToast(failToast('تعذر تسجيل الدفعة','Could not record payment'));return;}
    setPaymentInvoice(null);setPaymentAmount('');setPaymentNote('');setToast(t('تم تسجيل الدفعة وتحديث رصيد الفاتورة.','Payment recorded and invoice balance updated.'));await loadB2BStore();
  };

  const updateB2BDocumentStatus = async (entity:'quote'|'invoice',id:string,status:string) => {
    if(!supabaseClient||!claimBusy('doc:'+id))return;const {error}=await safeRpc('admin_update_b2b_document_status',{p_entity:entity,p_id:id,p_status:status,p_note:null});releaseBusy('doc:'+id);
    if(error)setToast(failToast('تعذر تحديث المستند','Could not update document'));else{setToast(t('تم تحديث المستند وتسجيل الإجراء.','Document updated and audited.'));await loadB2BStore();}
  };
  const updateB2BOrderStatus = async (orderId:string,status:string) => {
    if(!supabaseClient||!claimBusy('order:'+orderId))return;
    const {error}=await safeRpc('admin_update_b2b_order_status',{p_order_id:orderId,p_status:status,p_notes:null});releaseBusy('order:'+orderId);
    if(error){setToast(failToast('تعذر تحديث حالة الطلب','Could not update order status'));return;}
    setToast(t('تم تحديث حالة الطلب وتسجيل الإجراء.','Order status updated and audited.'));
    await loadB2BStore();
  };

  const toggleB2BProductStatus = async (product:B2BProduct) => {
    if(!supabaseClient||updatingProductStatus)return;
    const nextStatus=product.status==='active'?'draft':'active';
    if(nextStatus==='active'&&product.stock_qty!==null&&product.stock_qty-product.reserved_qty<=0){
      setToast(t('لا يمكن نشر المنتج قبل توفر مخزون قابل للبيع.','A product needs available stock before it can be published.'));
      return;
    }
    setUpdatingProductStatus(product.id);
    const {error}=await safeRpc('admin_save_b2b_product_v2',{
      p_id:product.id,p_partner_id:product.partner_id,p_name_ar:product.name_ar,p_name_en:product.name_en,
      p_description:product.description,p_category:product.category,p_unit:product.unit,
      p_min_order_qty:product.min_order_qty,p_cost_price:product.cost_price,p_wholesale_price:product.wholesale_price,
      p_retail_price:product.retail_price,p_currency:product.currency,p_tax_rate:product.tax_rate,
      p_stock_qty:product.stock_qty,p_country:product.country,p_city:product.city,p_status:nextStatus,
      p_price_tiers:product.price_tiers||[],p_reorder_level:product.reorder_level
    });
    setUpdatingProductStatus(null);
    if(error){setToast(failToast('تعذر تغيير حالة المنتج','Could not update product status'));return;}
    setToast(nextStatus==='active'?t('تم نشر المنتج.','Product published.'):t('تم إيقاف نشر المنتج.','Product publication paused.'));
    await loadB2BStore();
  };

  const loadCatalog = useCallback(async () => {
    if (!supabaseClient || (page !== 'content' && !(page === 'store' && storeTab === 'marketplace'))) return;
    const seq = nextSeq('catalog');
    setCatalogLoading(true);
    const { data, error } = await safeRpc('admin_get_catalog_directory', {
      p_search: debouncedQuery.trim() || null, p_limit: 25, p_offset: directoryPage * 25
    });
    if (!isCurrentSeq('catalog', seq)) return;
    if (error) setToast(failToast('تعذر تحميل الكتالوج','Could not load catalog'));
    else {
      const result = data as { items?: CatalogItem[]; total_count?: number };
      setCatalogRows(Array.isArray(result?.items) ? result.items : []);
      setCatalogTotal(Number(result?.total_count || 0));
    }
    setCatalogLoading(false);
  }, [page, storeTab, debouncedQuery, directoryPage, en]);

  useEffect(() => {
    if (authorized && (page === 'content' || (page === 'store' && storeTab === 'marketplace'))) void loadCatalog();
  }, [authorized, page, storeTab, loadCatalog]);

  const openCatalogModal = (item?: CatalogItem) => {
    setEditingCatalogId(item?.id || null);
    setCatalogForm(item ? {
      title:item.title || item.name || '', nameEn:item.name_en || '', itemType:item.item_type || 'product',
      category:item.category || 'toys', categoryLabel:item.category_label || '', description:item.description || '',
      country:item.country || 'ALL', city:item.city || '', priceEgp:String(item.price_egp ?? 0),
      priceSar:String(item.price_sar ?? 0), emoji:item.emoji || '🧸', isSponsored:Boolean(item.is_sponsored), isActive:Boolean(item.is_active),
      durationMinutes:item.service_duration_minutes == null ? '' : String(item.service_duration_minutes), bookingRequired:Boolean(item.booking_required), validityDays:item.validity_days == null ? '' : String(item.validity_days),
      listingStartsAt:item.listing_starts_at ? new Date(new Date(item.listing_starts_at).getTime()-new Date(item.listing_starts_at).getTimezoneOffset()*60000).toISOString().slice(0,16) : '',
      listingEndsAt:item.listing_ends_at ? new Date(new Date(item.listing_ends_at).getTime()-new Date(item.listing_ends_at).getTimezoneOffset()*60000).toISOString().slice(0,16) : '',
      fulfillmentMode:item.fulfillment_mode || (item.item_type==='service'?'onsite':'shipping'), providerName:item.provider_name || '', marketplaceVisible:item.marketplace_visible !== false,
      brand:item.brand || '', ageRange:item.age_range || '', galleryImages:(item.gallery_images || []).join('\n'),
      variants:(item.variants || []).join('\n'), specificationsAr:(item.specifications_ar || []).join('\n'), specificationsEn:(item.specifications_en || []).join('\n')
    } : { title:'', nameEn:'', itemType:'product', category:'toys', categoryLabel:'ألعاب وتنمية', description:'', country:'ALL', city:'', priceEgp:'0', priceSar:'0', emoji:'🧸', isSponsored:false, isActive:true, durationMinutes:'', bookingRequired:false, validityDays:'', listingStartsAt:'', listingEndsAt:'', fulfillmentMode:'shipping', providerName:'', marketplaceVisible:true, brand:'', ageRange:'', galleryImages:'', variants:'', specificationsAr:'', specificationsEn:'' });
    setCatalogModal(true);
  };

  const saveCatalogItem = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabaseClient || savingCatalog) return;
    setSavingCatalog(true);
    const { error } = await safeRpc('admin_save_catalog_item_v2', {
      p_id:editingCatalogId, p_title:catalogForm.title, p_name_en:catalogForm.nameEn,
      p_item_type:catalogForm.itemType, p_category:catalogForm.category,
      p_category_label:catalogForm.categoryLabel, p_description:catalogForm.description,
      p_country:catalogForm.country, p_city:catalogForm.city,
      p_price_egp:Number(catalogForm.priceEgp || 0), p_price_sar:Number(catalogForm.priceSar || 0),
      p_emoji:catalogForm.emoji, p_is_sponsored:catalogForm.isSponsored, p_is_active:catalogForm.isActive,
      p_duration_minutes:catalogForm.itemType==='service' && catalogForm.durationMinutes ? Number(catalogForm.durationMinutes) : null,
      p_booking_required:catalogForm.bookingRequired, p_validity_days:catalogForm.validityDays ? Number(catalogForm.validityDays) : null,
      p_listing_starts_at:catalogForm.listingStartsAt ? new Date(catalogForm.listingStartsAt).toISOString() : null,
      p_listing_ends_at:catalogForm.listingEndsAt ? new Date(catalogForm.listingEndsAt).toISOString() : null,
      p_fulfillment_mode:catalogForm.fulfillmentMode, p_provider_name:catalogForm.providerName,
      p_marketplace_visible:catalogForm.marketplaceVisible,
      p_brand:catalogForm.brand.trim() || null, p_age_range:catalogForm.ageRange.trim() || null,
      p_gallery_images:catalogForm.galleryImages.split(/\r?\n/).map(value=>value.trim()).filter(Boolean),
      p_variants:catalogForm.variants.split(/\r?\n/).map(value=>value.trim()).filter(Boolean),
      p_specifications_ar:catalogForm.specificationsAr.split(/\r?\n/).map(value=>value.trim()).filter(Boolean),
      p_specifications_en:catalogForm.specificationsEn.split(/\r?\n/).map(value=>value.trim()).filter(Boolean)
    });
    setSavingCatalog(false);
    if (error) { setToast(failToast('تعذر حفظ العنصر','Could not save item')); return; }
    setCatalogModal(false);
    setToast(editingCatalogId ? t('تم تحديث عنصر الكتالوج.','Catalog item updated.') : t('تمت إضافة عنصر الكتالوج.','Catalog item created.'));
    await loadCatalog();
    await loadSnapshot(period,true);
  };

  const toggleCatalogStatus = async (item: CatalogItem) => {
    if (!supabaseClient || !claimBusy('catalog:' + item.id)) return;
    const { error } = await safeRpc('admin_save_catalog_item', {
      p_id:item.id, p_title:item.title || item.name, p_name_en:item.name_en,
      p_item_type:item.item_type || item.kind, p_category:item.category,
      p_category_label:item.category_label, p_description:item.description || '',
      p_country:item.country, p_city:item.city, p_price_egp:Number(item.price_egp || 0),
      p_price_sar:Number(item.price_sar || 0), p_emoji:item.emoji,
      p_is_sponsored:Boolean(item.is_sponsored), p_is_active:!item.is_active,
      p_duration_minutes:item.service_duration_minutes ?? null, p_booking_required:Boolean(item.booking_required),
      p_validity_days:item.validity_days ?? null, p_listing_starts_at:item.listing_starts_at ?? null,
      p_listing_ends_at:item.listing_ends_at ?? null, p_fulfillment_mode:item.fulfillment_mode || 'shipping',
      p_provider_name:item.provider_name || null, p_marketplace_visible:item.marketplace_visible !== false
    });
    try {
      if (error) setToast(failToast('تعذر تغيير حالة النشر','Could not change publish status'));
      else {
        setToast(item.is_active ? t('تم إيقاف نشر العنصر.','Item unpublished.') : t('تم نشر العنصر.','Item published.'));
        await loadCatalog();
        await loadSnapshot(period,true);
      }
    } finally {
      releaseBusy('catalog:' + item.id);
    }
  };


  const loadAudit = useCallback(async () => {
    if (!supabaseClient || page !== 'security') return;
    const seq = nextSeq('directory');
    setDirectoryLoading(true);
    const { data, error } = await safeRpc('admin_get_audit_directory', {
      p_search: debouncedQuery.trim() || null, p_limit: 25, p_offset: directoryPage * 25
    });
    if (!isCurrentSeq('directory', seq)) return;
    if (error) setToast(failToast('تعذر تحميل سجل التدقيق','Could not load audit trail'));
    else {
      const result = data as { items?: AuditEvent[]; total_count?: number };
      setAuditRows(Array.isArray(result?.items) ? result.items : []);
      setDirectoryTotal(Number(result?.total_count || 0));
    }
    setDirectoryLoading(false);
  }, [page, debouncedQuery, directoryPage, en]);

  useEffect(() => {
    if (authorized && page === 'security') void loadAudit();
  }, [authorized, page, loadAudit]);

  // Keep every hook above the loading/auth early returns.
  useEffect(() => {
    if (!authorized || !currentAccess) return;
    const allowed = (pageKey: PageKey) =>
      Boolean(currentAccess.is_super_admin || currentAccess.permissions.includes(PAGE_PERMISSION[pageKey]));
    if (!allowed(page)) {
      const next = NAV.find(item => allowed(item.id));
      if (next) setPage(next.id);
    }
  }, [authorized, currentAccess, page]);

  const heading = NAV.find(item => item.id === page);
  const subtitle = page === 'overview'
    ? t('صورة موحدة لصحة المنصة ونموها وتشغيلها.','A unified view of platform health, growth and operations.')
    : t('بيانات تشغيلية فعلية من قاعدة بيانات نكبر.','Live operational data from Nekbaar database.');

  if (checking) return <div className="admin-loading" role="status" aria-live="polite"><div className="admin-loader-mark"><Sparkles size={25}/></div><span>{t('جارٍ التحقق من صلاحية الإدارة…','Verifying administrator access…')}</span></div>;

  if (!authorized) return (
    <div className="admin-login-wrap" dir={en ? 'ltr' : 'rtl'}>
      <div className="admin-login-orbit orbit-one"/><div className="admin-login-orbit orbit-two"/>
      <form className="admin-login-card" onSubmit={login}>
        <div className="admin-brand-lockup"><div className="admin-brand-mark"><Sparkles size={25}/></div><div><strong>نكبر <span>NEKBAAR</span></strong><small>{t('مركز القيادة والتحكم','CONTROL CENTER')}</small></div></div>
        <div className="admin-login-kicker"><LockKeyhole size={14}/> {t('دخول إداري محمي','SECURE ADMIN ACCESS')}</div>
        <h1>{t('أهلاً بعودتك','Welcome back')}</h1>
        <p>{t('سجّل الدخول بحساب المالك المعتمد للوصول إلى لوحة التحكم.','Sign in with the verified owner account to access the control center.')}</p>
        <label>{t('البريد الإلكتروني','Email address')}<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="owner@nekbaar.com" required/></label>
        <label>{t('كلمة المرور','Password')}<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••••••" required/></label>
        {authError && <div className="admin-auth-error" role="alert">{authError}</div>}
        <button className="admin-primary-btn" type="submit" disabled={signingIn} aria-busy={signingIn}>{signingIn?t('جارٍ الدخول…','Signing in…'):t('دخول إلى مركز القيادة','Enter control center')} <ChevronLeft size={17}/></button>
        <div className="admin-login-foot"><ShieldCheck size={15}/> {t('الوصول محصور في حسابات الإدارة المصرح بها','Access restricted to authorized platform administrators')}</div>
      </form>
      <button className="admin-language-float" onClick={()=>setLang(en?'ar':'en')}>{en?'العربية':'English'}</button>
    </div>
  );

  const can = (permission:string) => Boolean(currentAccess?.is_super_admin || currentAccess?.permissions.includes(permission));
  const canOpenPage = (pageKey:PageKey) => Boolean(currentAccess?.is_super_admin || currentAccess?.permissions.includes(PAGE_PERMISSION[pageKey]));

  const Sidebar = () => (
    <aside id="admin-sidebar" aria-label={t('التنقل الإداري','Admin navigation')} className={'admin-sidebar ' + (mobileNav ? 'is-open' : '')}>
      <div className="admin-sidebar-brand">
        <div className="admin-brand-mark"><Sparkles size={23}/></div>
        <div><strong>نكبر <span>NEKBAAR</span></strong><small>{t('مركز القيادة','CONTROL CENTER')}</small></div>
        <button className="admin-mobile-close" aria-label={t('إغلاق القائمة','Close navigation')} onClick={()=>setMobileNav(false)}><X size={19}/></button>
      </div>
      <div className="admin-workspace-pill"><span className="admin-online-dot"/><div><b>{t('المنصة الرئيسية','Main workspace')}</b><small>{t('بيئة الإنتاج','Production environment')}</small></div><ChevronDown size={15}/></div>
      {(['main','manage','system'] as const).map(group => <div className="admin-nav-group" key={group}>
        <div className="admin-nav-label">{group==='main'?t('الرئيسية','MAIN'):group==='manage'?t('إدارة المنصة','MANAGEMENT'):t('الحوكمة والنظام','GOVERNANCE')}</div>
        {NAV.filter(item=>item.group===group&&canOpenPage(item.id)).map(item=>{const Icon=item.icon;return <button key={item.id} onClick={()=>{setPage(item.id);setMobileNav(false);setQuery('');setDirectoryPage(0);}} aria-current={page===item.id?'page':undefined} className={'admin-nav-item '+(page===item.id?'active':'')}><Icon size={18}/><span>{t(item.ar,item.en)}</span>{item.id==='security'&&snapshot?.recent_admin_events?.length?<i>{snapshot.recent_admin_events.length}</i>:null}</button>})}
      </div>)}
      <div className="admin-sidebar-spacer"/>
      <div className="admin-sidebar-capacity"><div className="capacity-head"><span>{t('خطة التوسع','TEAM CAPACITY')}</span><TrendingUp size={15}/></div><strong>50 <small>/ 150</small></strong><div className="capacity-track" aria-hidden="true"><i/></div><p>{t('المرحلة الأولى ثم التوسع للمرحلة الثانية','Phase 1, then scale to phase 2')}</p></div>
      <div className="admin-profile"><div className="admin-avatar">SA</div><div><b>{currentAccess?.is_super_admin?t('مالك المنصة','Platform owner'):t('عضو فريق نكبر','Nekbaar team member')}</b><small>{currentAccess?.role_name||currentAccess?.role_key||'—'}</small></div><button onClick={logout} aria-label={t('تسجيل الخروج','Sign out')} title={t('تسجيل الخروج','Sign out')}><LogOut size={17}/></button></div>
    </aside>
  );

  const MetricCard = ({label,value,detail,icon:Icon,tone}:{label:string;value:number;detail:string;icon:React.ElementType;tone:string}) => (
    <article className="admin-metric-card"><div className={'metric-icon '+tone}><Icon size={19}/></div><span className="metric-label">{label}</span><strong>{loading?'—':number(value)}</strong><small>{detail}</small></article>
  );

  return (
    <div className={'admin-app '+(dark?'admin-dark':'')} dir={en?'ltr':'rtl'}>
      <Sidebar/>
      {mobileNav&&<button className="admin-mobile-scrim" onClick={()=>setMobileNav(false)} aria-label={t('إغلاق القائمة','Close navigation')}/>}
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left"><button className="admin-menu-btn" aria-label={t('فتح القائمة','Open navigation')} aria-expanded={mobileNav} aria-controls="admin-sidebar" onClick={()=>setMobileNav(true)}><Menu size={20}/></button><div className="admin-breadcrumb"><span>{t('نكبر','Nekbaar')}</span><ChevronLeft size={14}/><b>{heading?t(heading.ar,heading.en):'—'}</b></div></div>
          <div className="admin-topbar-actions"><div className="admin-live-state"><span aria-hidden="true"/> {t('النظام يعمل','Systems operational')}</div><button className="admin-icon-btn" aria-label={t('الوضع الليلي','Dark mode')} aria-pressed={dark} onClick={()=>setDark(v=>!v)} title={t('الوضع الليلي','Dark mode')}><Moon size={18}/></button><button className="admin-icon-btn" aria-label={en?'التبديل إلى العربية':'Switch to English'} onClick={()=>setLang(en?'ar':'en')}>{en?'ع':'EN'}</button><button className="admin-icon-btn" onClick={()=>void loadSnapshot(period,true)} aria-label={t('تحديث','Refresh')} aria-busy={refreshing} title={t('تحديث','Refresh')}><RefreshCw size={17} className={refreshing?'admin-spin':''}/></button><div className="admin-top-avatar">SA</div></div>
        </header>
        <main className="admin-content">
          <section className="admin-page-heading"><div><div className="admin-eyebrow"><span/><span>{t('لوحة الإدارة المركزية','CENTRAL ADMINISTRATION')}</span></div><h1>{page==='overview'?t('مركز قيادة نكبر','Nekbaar Control Center'):heading?t(heading.ar,heading.en):''}</h1><p>{subtitle}</p></div><div className="admin-heading-actions"><label className="admin-period-select"><CalendarDays size={16}/><select aria-label={t('الفترة الزمنية','Time period')} value={period} onChange={e=>setPeriod(Number(e.target.value))}><option value={7}>{t('آخر 7 أيام','Last 7 days')}</option><option value={30}>{t('آخر 30 يوم','Last 30 days')}</option><option value={90}>{t('آخر 90 يوم','Last 90 days')}</option></select><ChevronDown size={14}/></label><button className="admin-export-btn" onClick={exportSnapshot}><Download size={16}/>{t('تصدير','Export')}</button></div></section>

          {page==='overview' && <>
            <section className="admin-welcome-banner"><div className="welcome-copy"><div className="welcome-chip"><Sparkles size={13}/>{t('نظرة المالك','OWNER OVERVIEW')}</div><h2>{t('كل تفاصيل نكبر، في مكان واحد.','Everything about Nekbaar. One command center.')}</h2><p>{t('تابع النمو، افهم سلوك الاستخدام، وراقب التشغيل من لوحة واحدة مبنية على بيانات الإنتاج.','Track growth, understand usage, and oversee operations from one live production dashboard.')}</p><div className="welcome-meta"><span><CheckCircle2 size={15}/>{t('متصل بقاعدة البيانات','Database connected')}</span><span><Clock3 size={15}/>{snapshot?new Date(snapshot.generated_at).toLocaleTimeString(en?'en-US':'ar-SA',{hour:'2-digit',minute:'2-digit'}):'—'}</span></div></div><div className="welcome-art"><div className="welcome-ring ring-a"/><div className="welcome-ring ring-b"/><div className="welcome-orb"><Command size={40}/></div><div className="welcome-float float-a"><Users size={18}/></div><div className="welcome-float float-b"><Activity size={18}/></div></div></section>
            <section className="admin-kpi-grid">
              <MetricCard label={t('حسابات المستخدمين','Registered users')} value={k?.users_total||0} detail={t('إجمالي الحسابات المسجلة','Total registered accounts')} icon={Users} tone="teal"/>
              <MetricCard label={t('الأسر المسجلة','Registered families')} value={k?.families_total||0} detail={t('مساحات أسرية على المنصة','Family spaces on platform')} icon={Building2} tone="blue"/>
              <MetricCard label={t('ملفات الأطفال','Child profiles')} value={k?.children_total||0} detail={t('ملفات مرتبطة بالأسر','Profiles linked to families')} icon={Baby} tone="coral"/>
              <MetricCard label={t('سجلات الحياة','Life records')} value={k?.child_records_total||0} detail={t('أحداث يومية محفوظة','Saved daily events')} icon={HeartPulse} tone="purple"/>
            </section>
            <section className="admin-two-col">
              <article className="admin-panel admin-chart-panel"><div className="panel-heading"><div><h3>{t('نمو التسجيلات','Registration growth')}</h3><p>{t('حسابات جديدة حسب يوم الإنشاء','New accounts by creation date')}</p></div><span className="panel-badge"><TrendingUp size={14}/>{t('نمو المستخدمين','User growth')}</span></div><div className="chart-area">{loading?<div className="admin-chart-skeleton"/>:<LazyPanelBoundary en={en}><React.Suspense fallback={<ChartFallback en={en}/>}><GrowthChart variant="signup" data={snapshot?.signup_series||[]} en={en} name={t('حسابات جديدة','New accounts')}/></React.Suspense></LazyPanelBoundary>}</div></article>
              <article className="admin-panel admin-health-panel"><div className="panel-heading"><div><h3>{t('نبض المنصة','Platform pulse')}</h3><p>{t('مؤشرات التشغيل الحالية','Current operating indicators')}</p></div><Activity size={19} className="panel-heading-icon"/></div><div className="pulse-list"><div><span className="pulse-icon teal"><Users size={17}/></span><span>{t('مستخدمون جدد خلال الفترة','New users in period')}</span><b>{number(k?.new_users_period||0)}</b></div><div><span className="pulse-icon blue"><Bell size={17}/></span><span>{t('دعوات أسرية معلقة','Pending family invitations')}</span><b>{number(k?.pending_invitations||0)}</b></div><div><span className="pulse-icon coral"><Package size={17}/></span><span>{t('عناصر الكتالوج النشطة','Active catalog items')}</span><b>{number(k?.catalog_active||0)}</b></div><div><span className="pulse-icon purple"><UserRoundCog size={17}/></span><span>{t('موظفون نشطون','Active employees')}</span><b>{number(k?.staff_total||0)}</b></div></div><div className="pulse-foot"><span className="admin-online-dot"/>{t('المؤشرات تُقرأ مباشرة من قاعدة البيانات','Metrics read directly from the database')}</div></article>
            </section>
            <section className="admin-two-col bottom-grid">
              <article className="admin-panel"><div className="panel-heading"><div><h3>{t('أحدث المستخدمين','Recent users')}</h3><p>{t('آخر الحسابات المسجلة في النظام','Latest accounts registered')}</p></div><button className="panel-link" onClick={()=>setPage('users')}>{t('عرض الكل','View all')} <ChevronLeft size={14}/></button></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th scope="col">{t('المستخدم','User')}</th><th scope="col">{t('النوع','Role')}</th><th scope="col">{t('الدولة','Country')}</th><th scope="col">{t('التاريخ','Date')}</th></tr></thead><tbody>{(snapshot?.recent_users||[]).map(u=><tr key={u.id}><td><div className="table-person"><span className="person-avatar">{(u.name||'N').slice(0,1)}</span><b>{u.name||t('مستخدم جديد','New user')}</b></div></td><td><span className="role-pill">{u.role==='father'?t('أب','Father'):u.role==='mother'?t('أم','Mother'):u.role}</span></td><td>{u.country||'—'}</td><td>{dateLabel(u.created_at,en)}</td></tr>)}{!snapshot?.recent_users?.length&&<tr><td colSpan={4} className="admin-empty-cell">{t('لا توجد حسابات بعد','No user accounts yet')}</td></tr>}</tbody></table></div></article>
              <article className="admin-panel"><div className="panel-heading"><div><h3>{t('الأسر المضافة حديثاً','Recently added families')}</h3><p>{t('نظرة على أحدث المساحات الأسرية','Latest family spaces')}</p></div><button className="panel-link" onClick={()=>setPage('families')}>{t('عرض الكل','View all')} <ChevronLeft size={14}/></button></div><div className="admin-family-list">{(snapshot?.recent_families||[]).map(f=><div className="admin-family-row" key={f.id}><span className="family-symbol"><Building2 size={17}/></span><div><b>{f.name||t('أسرة جديدة','New family')}</b><small><Globe2 size={12}/>{f.city} · {f.country}</small></div><time>{dateLabel(f.created_at,en)}</time></div>)}{!snapshot?.recent_families?.length&&<div className="admin-empty-cell">{t('لا توجد أسر بعد','No families yet')}</div>}</div></article>
            </section>
          </>}

          {page==='analytics' && <>
            <section className="admin-kpi-grid four">
              <MetricCard label={t('حسابات موثقة','Verified accounts')} value={analyticsSnapshot?.metrics.verified_users||0} detail={t('من إجمالي المستخدمين','Of all registered users')} icon={ShieldCheck} tone="teal"/>
              <MetricCard label={t('مستخدمون داخل أسر','Users in families')} value={analyticsSnapshot?.metrics.users_with_family||0} detail={t('حسابات مرتبطة بمساحة أسرية','Accounts linked to a family')} icon={Users} tone="blue"/>
              <MetricCard label={t('أسر لديها أطفال','Families with children')} value={analyticsSnapshot?.metrics.families_with_children||0} detail={t('من إجمالي الأسر المسجلة','Of all registered families')} icon={Baby} tone="coral"/>
              <MetricCard label={t('أسر نشطة خلال الفترة','Active families in period')} value={analyticsSnapshot?.metrics.active_families_period||0} detail={t('أسر سجلت نشاط حياة','Families with life-record activity')} icon={Activity} tone="purple"/>
            </section>
            <section className="admin-analytics-grid">
              <article className="admin-panel wide"><div className="panel-heading"><div><h3>{t('منحنى اكتساب المستخدمين','User acquisition trend')}</h3><p>{t('بيانات فعلية حسب تاريخ إنشاء الحساب','Actual account creation data')}</p></div></div><div className="chart-area tall"><LazyPanelBoundary en={en}><React.Suspense fallback={<ChartFallback en={en}/>}><GrowthChart variant="analytics" data={snapshot?.signup_series||[]} en={en}/></React.Suspense></LazyPanelBoundary></div></article>
              <article className="admin-panel"><div className="panel-heading"><div><h3>{t('التوزيع حسب الدولة','Users by country')}</h3><p>{t('مبني على الدولة المسجلة في الحسابات','Based on registered account country')}</p></div></div><div className="chart-area tall"><LazyPanelBoundary en={en}><React.Suspense fallback={<ChartFallback en={en}/>}><CountryChart data={analyticsSnapshot?.country_mix||[]} name={t('المستخدمون','Users')}/></React.Suspense></LazyPanelBoundary>{!analyticsSnapshot?.country_mix?.length&&<p className="admin-empty-cell">{t('لا توجد بيانات كافية','No data available')}</p>}</div></article>
              <article className="admin-panel"><div className="panel-heading"><div><h3>{t('أنواع سجلات الأطفال','Child record mix')}</h3><p>{t('توزيع السجلات المحفوظة فعلياً','Distribution of saved records')}</p></div></div><div className="chart-area donut"><LazyPanelBoundary en={en}><React.Suspense fallback={<ChartFallback en={en}/>}><RecordMixChart data={snapshot?.record_mix||[]} en={en}/></React.Suspense></LazyPanelBoundary></div><div className="admin-legend">{(snapshot?.record_mix||[]).map((r,i)=><div key={r.type}><i aria-hidden="true" style={{background:COLORS[i%COLORS.length]}}/><span>{recordLabel(r.type,en)}</span><b>{number(r.count)}</b></div>)}{!snapshot?.record_mix?.length&&<p className="admin-empty-cell">{t('ستظهر الأنواع بعد تسجيل بيانات حقيقية','Record categories appear as real data is collected')}</p>}</div></article>
              <article className="admin-panel"><div className="panel-heading"><div><h3>{t('النشاط اليومي للأسر','Daily family activity')}</h3><p>{t('عدد سجلات الحياة حسب تاريخ حدوثها','Life records by occurrence date')}</p></div></div><div className="chart-area tall"><LazyPanelBoundary en={en}><React.Suspense fallback={<ChartFallback en={en}/>}><GrowthChart variant="activity" data={analyticsSnapshot?.activity_series||[]} en={en}/></React.Suspense></LazyPanelBoundary>{!analyticsSnapshot?.metrics.records_period&&<p className="admin-empty-cell">{t('لا توجد سجلات حياة خلال الفترة المحددة حتى الآن','No life records during the selected period yet')}</p>}</div></article>
              <article className="admin-panel"><div className="panel-heading"><div><h3>{t('مسار دعوات أولياء الأمور','Co-parent invitation funnel')}</h3><p>{t('الحالات المسجلة في قاعدة البيانات','Statuses recorded in the database')}</p></div></div><div className="admin-legend">{(analyticsSnapshot?.invitation_funnel||[]).map(item=><div key={item.status}><span>{item.status}</span><b>{number(item.count)}</b></div>)}{!analyticsSnapshot?.invitation_funnel?.length&&<p className="admin-empty-cell">{t('لا توجد دعوات حتى الآن','No invitations yet')}</p>}</div><div className="scale-stat"><span>{t('معدل قبول الدعوات','Invitation acceptance rate')}</span><b>{(analyticsSnapshot?.metrics.invitation_acceptance_rate||0).toFixed(1)}%</b><small>{number(analyticsSnapshot?.metrics.invitations_accepted||0)} / {number(analyticsSnapshot?.metrics.invitations_total||0)} {t('دعوة','invitations')}</small></div></article>
              <article className="admin-panel"><div className="panel-heading"><div><h3>{t('مؤشرات حجم المنصة','Platform scale')}</h3><p>{t('الوضع الحالي مقابل أهداف التوسع','Current position against scale targets')}</p></div></div><div className="scale-stat"><span>{t('الموظفون النشطون','Active employees')}</span><b>{number(k?.staff_total||0)}</b><small>{t('المرحلة الأولى: 50 موظفاً','Phase 1: 50 employees')}</small><div className="scale-track" aria-hidden="true"><i style={{width:Math.min(100,((k?.staff_total||0)/50)*100)+'%'}}/></div></div><div className="scale-stat"><span>{t('المستهدف بعد 12 شهراً','12-month target')}</span><b>150</b><small>{t('إجمالي السعة المستهدفة للفريق','Total planned team capacity')}</small><div className="scale-track" aria-hidden="true"><i style={{width:Math.min(100,((k?.staff_total||0)/150)*100)+'%'}}/></div></div></article>
            </section>
            {analyticsLoading&&<div className="directory-loading" role="status" aria-live="polite">{t('جارٍ تحديث التحليلات…','Refreshing analytics…')}</div>}
          </>}

          {page==='users' && <section className="admin-panel"><div className="panel-heading"><div><h3>{t('دليل المستخدمين','User directory')}</h3><p>{t('بحث مباشر في جميع الحسابات المسجلة','Search across all registered accounts')}</p></div><label className="admin-search"><Search size={16}/><input type="search" autoComplete="off" maxLength={120} enterKeyHint="search" spellCheck={false} onKeyDown={clearSearchOnEscape} aria-label={t('ابحث بالاسم أو البريد أو الهاتف أو الأسرة…','Search name, email, phone or family…')} value={query} onChange={e=>{setQuery(e.target.value);setDirectoryPage(0);}} placeholder={t('ابحث بالاسم أو البريد أو الهاتف أو الأسرة…','Search name, email, phone or family…')}/></label></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th scope="col">{t('المستخدم','User')}</th><th scope="col">{t('بيانات التواصل','Contact')}</th><th scope="col">{t('الدور','Role')}</th><th scope="col">{t('الأسرة','Family')}</th><th scope="col">{t('الدولة','Country')}</th><th scope="col">{t('التحقق','Verified')}</th><th scope="col">{t('التسجيل','Registered')}</th></tr></thead><tbody>{userRows.map(u=><tr key={u.id}><td><div className="table-person"><span className="person-avatar">{(u.name||'N').slice(0,1)}</span>{currentAccess?.is_super_admin?<button className="admin-text-action" onClick={()=>void openUserDetail(u.id)}>{u.name||'—'}</button>:<b>{u.name||'—'}</b>}</div></td><td><div className="directory-contact">{u.email||'—'}<small>{u.phone||'—'}</small></div></td><td><span className="role-pill">{u.role==='father'?t('أب','Father'):u.role==='mother'?t('أم','Mother'):u.role||'—'}</span></td><td>{u.family_name||t('غير مرتبط','Not linked')}</td><td>{u.country||'—'}</td><td><span className={'directory-verified '+(u.verified?'is-verified':'')}>{u.verified?t('موثق','Verified'):t('غير موثق','Unverified')}</span></td><td>{dateLabel(u.created_at,en)}</td></tr>)}{!directoryLoading&&!userRows.length&&<tr><td colSpan={7} className="admin-empty-cell">{t('لا توجد نتائج مطابقة','No matching accounts')}</td></tr>}</tbody></table>{directoryLoading&&<div className="directory-loading" role="status" aria-live="polite">{t('جارٍ تحميل البيانات…','Loading records…')}</div>}</div><div className="admin-pagination" role="navigation" aria-label={t('التنقل بين الصفحات','Pagination')}><span aria-live="polite">{t('إجمالي الحسابات','Total accounts')}: <b>{number(directoryTotal)}</b></span><div><button type="button" disabled={directoryPage===0||directoryLoading} onClick={()=>goToDirectoryPage(Math.max(0,directoryPage-1))}>{t('السابق','Previous')}</button><small tabIndex={-1} aria-label={t(`الصفحة ${directoryTotal?directoryPage+1:0} من ${Math.max(1,Math.ceil(directoryTotal/25))}`,`Page ${directoryTotal?directoryPage+1:0} of ${Math.max(1,Math.ceil(directoryTotal/25))}`)}>{directoryTotal?directoryPage+1:0} / {Math.max(1,Math.ceil(directoryTotal/25))}</small><button type="button" disabled={(directoryPage+1)*25>=directoryTotal||directoryLoading} onClick={()=>goToDirectoryPage(directoryPage+1)}>{t('التالي','Next')}</button></div></div></section>}

          {page==='families' && <section className="admin-panel"><div className="panel-heading"><div><h3>{t('دليل الأسر','Family directory')}</h3><p>{t('جميع المساحات الأسرية مع ملخص الأعضاء والأطفال والدعوات','All family workspaces with members, children and invitation summary')}</p></div><label className="admin-search"><Search size={16}/><input type="search" autoComplete="off" maxLength={120} enterKeyHint="search" spellCheck={false} onKeyDown={clearSearchOnEscape} aria-label={t('ابحث باسم الأسرة أو المدينة أو الدولة…','Search family, city or country…')} value={query} onChange={e=>{setQuery(e.target.value);setDirectoryPage(0);}} placeholder={t('ابحث باسم الأسرة أو المدينة أو الدولة…','Search family, city or country…')}/></label></div><div className="admin-family-grid">{familyRows.map(f=><article className="family-admin-card" key={f.id}><span className="family-symbol"><Building2 size={20}/></span><h4>{f.name||t('أسرة جديدة','New family')}</h4><p><Globe2 size={13}/>{f.city||'—'} · {f.country||'—'} · {f.currency||'—'}</p><div className="family-card-stats"><span><Users size={14}/><b>{number(f.members_count)}</b>{t('أولياء','Parents')}</span><span><Baby size={14}/><b>{number(f.children_count)}</b>{t('أطفال','Children')}</span><span><Bell size={14}/><b>{number(f.pending_invitations)}</b>{t('دعوات معلقة','Pending')}</span></div><small>{t('تاريخ الإنشاء','Created')}: {dateLabel(f.created_at,en)}</small>{currentAccess?.is_super_admin&&<button className="admin-text-action family-detail-action" onClick={()=>void openFamilyDetail(f.id)}>{t('عرض تفاصيل الأسرة','View family details')} <ChevronLeft size={14}/></button>}</article>)}{!directoryLoading&&!familyRows.length&&<div className="admin-empty-cell">{t('لا توجد أسر مطابقة','No matching families')}</div>}</div>{directoryLoading&&<div className="directory-loading" role="status" aria-live="polite">{t('جارٍ تحميل البيانات…','Loading records…')}</div>}<div className="admin-pagination" role="navigation" aria-label={t('التنقل بين الصفحات','Pagination')}><span aria-live="polite">{t('إجمالي الأسر','Total families')}: <b>{number(directoryTotal)}</b></span><div><button type="button" disabled={directoryPage===0||directoryLoading} onClick={()=>goToDirectoryPage(Math.max(0,directoryPage-1))}>{t('السابق','Previous')}</button><small tabIndex={-1} aria-label={t(`الصفحة ${directoryTotal?directoryPage+1:0} من ${Math.max(1,Math.ceil(directoryTotal/25))}`,`Page ${directoryTotal?directoryPage+1:0} of ${Math.max(1,Math.ceil(directoryTotal/25))}`)}>{directoryTotal?directoryPage+1:0} / {Math.max(1,Math.ceil(directoryTotal/25))}</small><button type="button" disabled={(directoryPage+1)*25>=directoryTotal||directoryLoading} onClick={()=>goToDirectoryPage(directoryPage+1)}>{t('التالي','Next')}</button></div></div></section>}

          {page==='team' && <><section className="admin-kpi-grid three"><MetricCard label={t('موظفون نشطون','Active employees')} value={k?.staff_total||0} detail={t('على قوة العمل حالياً','Currently on workforce')} icon={Users} tone="teal"/><MetricCard label={t('قيد التجهيز','Planned / invited')} value={k?.staff_planned||0} detail={t('سجلات فريق قيد الإعداد','Team records being prepared')} icon={Clock3} tone="blue"/><MetricCard label={t('سعة المرحلة الأولى','Phase 1 capacity')} value={50} detail={t('هدف أول 6 شهور','First 6-month target')} icon={TrendingUp} tone="coral"/></section><section className="admin-panel"><div className="panel-heading"><div><h3>{t('هيكل فريق العمل','Workforce directory')}</h3><p>{t('إدارة الموظفين حسب الإدارات، حالات التوظيف، وخطة التوسع','Manage employees by department, employment status and scale plan')}</p></div><label className="admin-search"><Search size={16}/><input type="search" autoComplete="off" maxLength={120} enterKeyHint="search" spellCheck={false} onKeyDown={clearSearchOnEscape} aria-label={t('ابحث بالاسم أو البريد أو الإدارة…','Search name, email or department…')} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('ابحث بالاسم أو البريد أو الإدارة…','Search name, email or department…')}/></label>{can('team.manage')&&<button className="admin-add-btn" onClick={()=>openStaffModal()}><Users size={15}/>{t('إضافة موظف','Add employee')}</button>}</div>{staffRows.length?<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th scope="col">{t('الموظف','Employee')}</th><th scope="col">{t('البريد','Email')}</th><th scope="col">{t('الإدارة','Department')}</th><th scope="col">{t('المسمى الوظيفي','Job title')}</th><th scope="col">{t('المدير المباشر','Manager')}</th><th scope="col">{t('حساب الدخول','Login account')}</th><th scope="col">{t('الحالة','Status')}</th><th scope="col">{t('المرحلة','Cohort')}</th><th scope="col">{t('إجراء','Action')}</th></tr></thead><tbody>{staffRows.map(s=><tr key={s.id}><td><b>{s.name}</b><small className="table-sub">{s.employee_code}</small></td><td>{s.email}</td><td>{deptLabel(s.department,en)}</td><td>{s.title||'—'}</td><td>{s.manager_name||t('بدون مدير','No manager')}</td><td><span className={'directory-verified '+(s.account_linked?'is-verified':'')}>{s.account_linked?t('مرتبط','Linked'):t('غير مرتبط','Not linked')}</span></td><td><span className={'status-pill '+s.status}>{s.status}</span></td><td>{s.cohort==='first_50'?t('أول 50','First 50'):t('حتى 150','Next 150')}</td><td>{can('team.manage')&&<button className="admin-edit-btn" onClick={()=>openStaffModal(s)}>{t('تعديل','Edit')}</button>}</td></tr>)}</tbody></table></div>:<div className="team-empty"><div className="team-empty-icon"><UserRoundCog size={28}/></div><h3>{t('مساحة فريقك جاهزة للنمو','Your workforce space is ready to grow')}</h3><p>{t('ابدأ بإضافة أعضاء الفريق وتحديد الإدارة والمسمى الوظيفي وحالة التوظيف. يمكن ربط حساب الدخول لاحقاً عند تفعيل دعوات البريد.','Add team members and assign departments, job titles and employment status. Login accounts can be linked later when email invitations are enabled.')}</p>{can('team.manage')&&<button className="admin-add-btn centered" onClick={()=>openStaffModal()}><Users size={15}/>{t('إضافة أول موظف','Add first employee')}</button>}<div className="team-targets"><span><b>50</b>{t('موظفاً · أول 6 شهور','employees · first 6 months')}</span><span><b>150</b>{t('موظفاً · خلال 12 شهراً','employees · by month 12')}</span></div></div>}</section></>}

          {page==='store' && <>
            <section className="admin-kpi-grid four">
              <MetricCard label={t('عروض المتجر النشطة','Active marketplace listings')} value={k?.catalog_active||0} detail={t('منتجات وخدمات متاحة للعملاء','Products and services available to customers')} icon={Store} tone="teal"/>
              <MetricCard label={t('الشركاء التجاريون','Business partners')} value={b2bStore?.metrics.partners_total||0} detail={t('موردون وموزعون وعملاء شركات','Suppliers, distributors and corporate buyers')} icon={Handshake} tone="blue"/>
              
              <MetricCard label={t('مخزون منخفض','Low stock')} value={b2bStore?.metrics.products_low_stock||0} detail={t('وصل إلى حد إعادة الطلب','At reorder threshold')} icon={Boxes} tone="coral"/>
              <MetricCard label={t('طلبات مفتوحة','Open orders')} value={b2bStore?.metrics.orders_open||0} detail={t('طلبات تحتاج متابعة تشغيلية','Orders requiring operations follow-up')} icon={ShoppingCart} tone="purple"/>
            </section>
            <section className="admin-panel b2b-store-panel">
              <div className="panel-heading"><div><h3>{t('المتجر الإلكتروني والسوق التجاري','E-commerce Marketplace')}</h3><p>{t('إدارة عرض المنتجات والخدمات والأسعار والحجوزات أولاً، مع أدوات B2B والمخزون والعمليات كطبقة تشغيل خلفية.','Manage product and service listings, pricing and bookings first, with B2B, inventory and operations as supporting back-office tools.')}</p></div><div className="catalog-heading-actions">{storeTab!=='overview'&&<label className="admin-search"><Search size={16}/><input type="search" autoComplete="off" maxLength={120} enterKeyHint="search" spellCheck={false} onKeyDown={clearSearchOnEscape} aria-label={storeTab==='marketplace'?t('ابحث في المنتجات والخدمات والكود…','Search listings, services and codes…'):t('ابحث في الشركاء والمنتجات…','Search partners and products…')} value={query} onChange={e=>{setQuery(e.target.value);setDirectoryPage(0);}} placeholder={storeTab==='marketplace'?t('ابحث في المنتجات والخدمات والكود…','Search listings, services and codes…'):t('ابحث في الشركاء والمنتجات…','Search partners and products…')}/></label>}{storeTab==='marketplace'&&can('content.create')?<button className="admin-add-btn" onClick={()=>openCatalogModal()}><Store size={15}/>{t('إضافة عرض للمتجر','Add marketplace listing')}</button>:storeTab==='partners'&&can('store.partners.manage')?<button className="admin-add-btn" onClick={()=>openStoreModal('partner')}><Handshake size={15}/>{t('إضافة شريك','Add partner')}</button>:storeTab==='products'&&can('store.products.manage')?<button className="admin-add-btn" onClick={()=>openStoreModal('product')}><Package size={15}/>{t('إضافة منتج','Add product')}</button>:storeTab==='orders'&&can('store.orders.manage')?<button className="admin-add-btn" onClick={()=>{setOrderModalOpen(true);setOrderBuyerId('');setOrderLines([{productId:'',quantity:'1'}]);}}><ShoppingCart size={15}/>{t('إنشاء طلب B2B','Create B2B order')}</button>:null}</div></div>
              <div className="b2b-tabs" role="group" aria-label={t('أقسام المتجر','Store sections')}><button className={storeTab==='overview'?'active':''} aria-pressed={storeTab==='overview'} onClick={()=>setStoreTab('overview')}><LayoutDashboard size={15}/>{t('نظرة عامة','Overview')}</button><button className={storeTab==='marketplace'?'active':''} aria-pressed={storeTab==='marketplace'} onClick={()=>{setStoreTab('marketplace');setDirectoryPage(0);}}><Store size={15}/>{t('عروض Marketplace','Marketplace listings')} <b>{number(catalogTotal)}</b></button><button className={storeTab==='partners'?'active':''} aria-pressed={storeTab==='partners'} onClick={()=>{setStoreTab('partners');setDirectoryPage(0);}}><Handshake size={15}/>{t('الشركاء والموردون','Partners & suppliers')} <b>{number(b2bStore?.metrics.partners_total||0)}</b></button><button className={storeTab==='products'?'active':''} aria-pressed={storeTab==='products'} onClick={()=>{setStoreTab('products');setDirectoryPage(0);}}><Boxes size={15}/>{t('منتجات الجملة','Wholesale products')} <b>{number(b2bStore?.metrics.products_total||0)}</b></button><button className={storeTab==='orders'?'active':''} aria-pressed={storeTab==='orders'} onClick={()=>setStoreTab('orders')}><ShoppingCart size={15}/>{t('الطلبات','Orders')} <b>{number(b2bStore?.metrics.orders_total||0)}</b></button><button className={storeTab==='quotes'?'active':''} aria-pressed={storeTab==='quotes'} onClick={()=>setStoreTab('quotes')}><FileText size={15}/>{t('عروض الأسعار','Quotes')} <b>{number(b2bStore?.metrics.quotes_pending||0)}</b></button><button className={storeTab==='invoices'?'active':''} aria-pressed={storeTab==='invoices'} onClick={()=>setStoreTab('invoices')}><CreditCard size={15}/>{t('الفواتير والتحصيل','Invoices')} <b>{number(b2bStore?.metrics.invoices_unpaid||0)}</b></button></div>
              {storeTab==='overview'&&<div className="b2b-overview"><div className="b2b-overview-intro"><div><span className="b2b-overview-eyebrow">{t('مركز تشغيل التجارة','COMMERCE OPERATIONS')}</span><h3>{t('صورة واضحة لحركة المتجر','Your store at a glance')}</h3><p>{t('ملخص مباشر من سجلات المتجر والمخزون والطلبات. لا تُعرض أي أرقام تقديرية.','A live summary of store, inventory and order records. No estimated figures are shown.')}</p></div><button className="admin-edit-btn" onClick={()=>void loadB2BStore()} disabled={directoryLoading}><RefreshCw size={14}/>{t('تحديث البيانات','Refresh data')}</button></div><div className="b2b-overview-stats"><div><span>{t('شركاء نشطون','Active partners')}</span><strong>{number(b2bStore?.metrics.partners_active||0)} <small>/ {number(b2bStore?.metrics.partners_total||0)}</small></strong><em>{t('شركاء مسجلون','Registered partners')}</em></div><div><span>{t('منتجات منشورة','Published products')}</span><strong>{number(b2bStore?.metrics.products_active||0)} <small>/ {number(b2bStore?.metrics.products_total||0)}</small></strong><em>{t('منتجات في الكتالوج','Catalog products')}</em></div><div><span>{t('عروض أسعار معلقة','Pending quotations')}</span><strong>{number(b2bStore?.metrics.quotes_pending||0)}</strong><em>{t('بانتظار الإجراء','Awaiting action')}</em></div><div><span>{t('فواتير غير مسددة','Unpaid invoices')}</span><strong>{number(b2bStore?.metrics.invoices_unpaid||0)}</strong><em>{t('تحتاج تحصيل','Awaiting collection')}</em></div></div><div className="b2b-overview-grid"><section className="b2b-overview-card"><div className="b2b-overview-card-head"><div><span className="b2b-overview-eyebrow">{t('المخزون','INVENTORY')}</span><h4>{t('منتجات تحتاج انتباه','Stock attention')}</h4><p>{t('المنتجات التي وصلت إلى حد إعادة الطلب','Products at or below reorder threshold')}</p></div><button className="admin-text-action" onClick={()=>setStoreTab('products')}>{t('عرض الكل','View all')} <ChevronLeft size={14}/></button></div>{(b2bStore?.products||[]).filter(p=>p.stock_qty!==null&&p.stock_qty-p.reserved_qty<=p.reorder_level).slice(0,5).length?<div className="b2b-overview-list">{(b2bStore?.products||[]).filter(p=>p.stock_qty!==null&&p.stock_qty-p.reserved_qty<=p.reorder_level).slice(0,5).map(p=><div key={p.id}><span className="b2b-overview-product-icon"><Package size={16}/></span><span className="b2b-overview-item-copy"><b>{p.name_ar}</b><small>{p.sku} · {p.partner_name||t('بدون مورد','No supplier')}</small></span><strong className="b2b-stock-count">{number((p.stock_qty||0)-p.reserved_qty)} <small>{p.unit}</small></strong></div>)}</div>:<div className="b2b-overview-empty"><CheckCircle2 size={20}/><b>{t('لا توجد تنبيهات مخزون حالياً','No stock alerts right now')}</b><span>{t('ستظهر هنا المنتجات التي تحتاج إعادة طلب.','Products needing replenishment will appear here.')}</span></div>}</section><section className="b2b-overview-card"><div className="b2b-overview-card-head"><div><span className="b2b-overview-eyebrow">{t('الطلبات','ORDERS')}</span><h4>{t('متابعة الطلبات','Order follow-up')}</h4><p>{t('الطلبات المسجلة في النظام','Orders recorded in the system')}</p></div><button className="admin-text-action" onClick={()=>setStoreTab('orders')}>{t('عرض الكل','View all')} <ChevronLeft size={14}/></button></div>{(b2bStore?.orders||[]).slice(0,5).length?<div className="b2b-overview-list">{(b2bStore?.orders||[]).slice(0,5).map(o=><div key={o.id}><span className="b2b-overview-order-icon"><ShoppingCart size={16}/></span><span className="b2b-overview-item-copy"><b>{o.order_no}</b><small>{o.buyer_name} · {dateLabel(o.created_at,en)}</small></span><span className={'status-pill '+o.status}>{o.status}</span></div>)}</div>:<div className="b2b-overview-empty"><ClipboardList size={20}/><b>{t('لا توجد طلبات حتى الآن','No orders yet')}</b><span>{t('ستظهر الطلبات هنا بمجرد تسجيل أول تعامل تجاري.','Orders will appear here when the first transaction is recorded.')}</span></div>}</section></div><div className="b2b-overview-actions"><div><span className="b2b-overview-eyebrow">{t('اختصارات الإدارة','QUICK ACTIONS')}</span><h4>{t('انتقل مباشرة إلى المهمة','Jump into a task')}</h4></div><div>{can('store.partners.manage')&&<button onClick={()=>{setStoreTab('partners');openStoreModal('partner')}}><Handshake size={16}/>{t('إضافة شريك','Add partner')}</button>}{can('store.products.manage')&&<button onClick={()=>{setStoreTab('products');openStoreModal('product')}}><Package size={16}/>{t('إضافة منتج','Add product')}</button>}{can('store.orders.manage')&&<button onClick={()=>{setStoreTab('orders');setOrderModalOpen(true);setOrderBuyerId('');setOrderLines([{productId:'',quantity:'1'}]);}}><ShoppingCart size={16}/>{t('إنشاء طلب','Create order')}</button>}{can('content.create')&&<button onClick={()=>{setStoreTab('marketplace');openCatalogModal()}}><Store size={16}/>{t('إضافة عرض للمتجر','Add listing')}</button>}</div></div></div>}{storeTab==='marketplace'&&<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th scope="col">{t('العرض','Listing')}</th><th scope="col">{t('الكود','Code')}</th><th scope="col">{t('النوع','Type')}</th><th scope="col">{t('السعر EGP / SAR','Price EGP / SAR')}</th><th scope="col">{t('المدة','Duration')}</th><th scope="col">{t('الظهور','Visibility')}</th><th scope="col">{t('الحالة','Status')}</th><th scope="col">{t('إجراء','Action')}</th></tr></thead><tbody>{catalogRows.map(item=><tr key={item.id}><td><div className="catalog-item-name"><span>{item.emoji||'📦'}</span><div><b>{item.title||item.name}</b><small>{item.category_label||item.category} · {item.provider_name||item.city||item.country}</small></div></div></td><td><code>{item.code}</code></td><td>{item.item_type==='service'?t('خدمة','Service'):t('منتج','Product')}</td><td><span className="catalog-price">{number(Number(item.price_egp||0))} / {number(Number(item.price_sar||0))}</span></td><td>{item.item_type==='service'?(item.service_duration_minutes?`${number(item.service_duration_minutes)} ${t('دقيقة','min')}`:t('غير محددة','Not set')):(item.fulfillment_mode==='pickup'?t('استلام','Pickup'):t('شحن','Shipping'))}{item.booking_required&&<small className="table-sub">{t('يتطلب حجزاً','Booking required')}</small>}</td><td><span className={'directory-verified '+(item.marketplace_visible?'is-verified':'')}>{item.marketplace_visible?t('ظاهر','Visible'):t('مخفي','Hidden')}</span></td><td><span className={'directory-verified '+(item.is_active?'is-verified':'')}>{item.is_active?t('نشط','Active'):t('متوقف','Inactive')}</span></td><td><div className="catalog-actions">{can('content.edit')&&<button className="admin-edit-btn" onClick={()=>openCatalogModal(item)}>{t('تعديل','Edit')}</button>}{can('content.publish')&&<button className="admin-edit-btn" onClick={()=>void toggleCatalogStatus(item)}>{item.is_active?t('إيقاف','Pause'):t('تفعيل','Activate')}</button>}</div></td></tr>)}{!catalogLoading&&!catalogRows.length&&<tr><td colSpan={8} className="admin-empty-cell">{t('لا توجد عروض منشورة بعد. أضف أول منتج أو خدمة إلى المتجر.','No marketplace listings yet. Add your first product or service.')}</td></tr>}</tbody></table>{catalogLoading&&<div className="directory-loading" role="status" aria-live="polite">{t('جارٍ تحميل عروض المتجر…','Loading marketplace listings…')}</div>}</div>}
              {storeTab==='partners'&&<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th scope="col">{t('الشريك','Partner')}</th><th scope="col">{t('النوع','Type')}</th><th scope="col">{t('جهة التواصل','Contact')}</th><th scope="col">{t('السوق','Market')}</th><th scope="col">{t('شروط الدفع','Payment terms')}</th><th scope="col">{t('الحالة','Status')}</th><th scope="col">{t('إجراء','Action')}</th></tr></thead><tbody>{(b2bStore?.partners||[]).map(p=><tr key={p.id}><td><b>{p.display_name}</b><small className="table-sub">{p.partner_code} · {p.legal_name}</small></td><td>{p.partner_type}</td><td><span className="directory-contact">{p.contact_name||'—'}<small>{p.email||p.phone||'—'}</small></span></td><td>{p.city||'—'} · {p.country}</td><td>{p.payment_terms_days} {t('يوم','days')} · {p.currency} {number(p.credit_limit)}</td><td><span className={'status-pill '+p.status}>{p.status}</span></td><td>{can('store.partners.manage')&&<button className="admin-edit-btn" onClick={()=>openStoreModal('partner',p)}>{t('تعديل','Edit')}</button>}</td></tr>)}{!directoryLoading&&!(b2bStore?.partners||[]).length&&<tr><td colSpan={7} className="admin-empty-cell">{t('لا يوجد شركاء تجاريون بعد. أضف أول مورد أو عميل شركات.','No business partners yet. Add your first supplier or corporate buyer.')}</td></tr>}</tbody></table></div>}
              {storeTab==='products'&&<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th scope="col">{t('المنتج','Product')}</th><th scope="col">SKU</th><th scope="col">{t('المورد','Supplier')}</th><th scope="col">{t('الحد الأدنى','MOQ')}</th><th scope="col">{t('تكلفة / جملة / تجزئة','Cost / Wholesale / Retail')}</th><th scope="col">{t('المخزون','Stock')}</th><th scope="col">{t('الحالة','Status')}</th><th scope="col">{t('إجراء','Action')}</th></tr></thead><tbody>{(b2bStore?.products||[]).map(p=><tr key={p.id}><td><div className="flex items-center gap-3"><span className="b2b-product-thumb">{p.image_path&&supabaseClient?<img src={supabaseClient.storage.from('nekbaar-product-images').getPublicUrl(p.image_path).data.publicUrl} alt={p.name_ar} width={42} height={42} loading="lazy" decoding="async"/>:<Package size={17}/>}</span><div className="min-w-0"><b>{p.name_ar}</b><small className="table-sub">{p.name_en||p.category}</small></div></div></td><td><code>{p.sku}</code></td><td>{p.partner_name}</td><td>{number(p.min_order_qty)} {p.unit}</td><td><span className="catalog-price">{number(p.cost_price)} / {number(p.wholesale_price)} / {number(p.retail_price)} {p.currency}</span><small className="table-sub">{t('ضريبة','Tax')} {p.tax_rate}% · {p.price_tiers?.length||0} {t('شرائح كمية','volume tiers')}</small></td><td>{p.stock_qty===null?t('غير محدد','Not tracked'):<><b>{number(p.stock_qty-p.reserved_qty)} {t('متاح','available')}</b><small className="table-sub">{t('إجمالي','On hand')}: {number(p.stock_qty)} · {t('محجوز','Reserved')}: {number(p.reserved_qty)}</small>{p.stock_qty-p.reserved_qty<=p.reorder_level&&<small className="stock-warning">{t('عند حد إعادة الطلب','At reorder threshold')}</small>}</>}</td><td><span className={'status-pill '+p.status}>{p.status}</span></td><td><div className="catalog-actions">{can('store.products.manage')&&<button className="admin-edit-btn" onClick={()=>openStoreModal('product',p)}>{t('تعديل','Edit')}</button>}{can('store.products.manage')&&(p.status==='active'||(['draft','out_of_stock'].includes(p.status)&&(p.stock_qty===null||p.stock_qty-p.reserved_qty>0)))&&<button className="admin-edit-btn" disabled={updatingProductStatus===p.id} onClick={()=>void toggleB2BProductStatus(p)}>{updatingProductStatus===p.id?t('جارٍ التحديث…','Updating…'):p.status==='active'?t('إيقاف النشر','Pause'):t('نشر المنتج','Publish')}</button>}{can('store.inventory.view')&&<button className="admin-edit-btn" onClick={()=>void openInventoryHistory(p)}><History size={12}/>{t('حركة المخزون','Stock history')}</button>}</div></td></tr>)}{!directoryLoading&&!(b2bStore?.products||[]).length&&<tr><td colSpan={8} className="admin-empty-cell">{t('لا توجد منتجات B2B بعد. أضف منتجًا واربطه بمورد عند الحاجة.','No B2B products yet. Add a product and link a supplier when needed.')}</td></tr>}</tbody></table></div>}
              {(storeTab==='orders'||storeTab==='quotes'||storeTab==='invoices')&&<>{storeTab==='orders'&&<><div className="b2b-order-summary"><div><span>{t('عروض الأسعار المعلقة','Pending quotes')}</span><b>{number(b2bStore?.metrics.quotes_pending||0)}</b></div><div><span>{t('فواتير غير مسددة','Unpaid invoices')}</span><b>{number(b2bStore?.metrics.invoices_unpaid||0)}</b></div><div><span>{t('إجمالي عروض الأسعار','All quotes')}</span><b>{number(b2bStore?.quotes_total||0)}</b></div><div><span>{t('إجمالي الفواتير','All invoices')}</span><b>{number(b2bStore?.invoices_total||0)}</b></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th scope="col">{t('رقم الطلب','Order')}</th><th scope="col">{t('العميل التجاري','Business buyer')}</th><th scope="col">{t('تاريخ الطلب','Date')}</th><th scope="col">{t('التسليم المتوقع','Requested delivery')}</th><th scope="col">{t('الإجمالي','Total')}</th><th scope="col">{t('الحالة','Status')}</th><th scope="col">{t('المستندات','Documents')}</th></tr></thead><tbody>{(b2bStore?.orders||[]).map(o=><tr key={o.id}><td><code>{o.order_no}</code></td><td>{o.buyer_name}</td><td>{dateLabel(o.created_at,en)}</td><td>{o.requested_delivery_date||'—'}</td><td>{number(o.total)} {o.currency}</td><td>{can('store.orders.manage')?<select className="b2b-order-status-select" aria-label={t('حالة الطلب ','Order status ') + o.order_no} value={o.status} onChange={e=>void updateB2BOrderStatus(o.id,e.target.value)}><option value={o.status}>{o.status}</option>{(({inquiry:['quote_sent','cancelled'],quote_sent:['approved','cancelled'],approved:['processing','cancelled'],processing:['shipped','cancelled'],shipped:['delivered']} as Record<string,string[]>)[o.status]||[]).map(next=><option key={next} value={next}>{next}</option>)}</select>:<span className={'status-pill '+o.status}>{o.status}</span>}</td><td><div className="catalog-actions">{can('store.orders.manage')&&['inquiry','quote_sent'].includes(o.status)&&<button className="admin-edit-btn" onClick={()=>{setDocumentModal({kind:'quote',order:o});setDocumentDate('');setDocumentTerms('');}}>{t('عرض سعر','Quote')}</button>}{can('store.invoices.manage')&&['approved','processing','shipped','delivered'].includes(o.status)&&<button className="admin-edit-btn" onClick={()=>{setDocumentModal({kind:'invoice',order:o});setDocumentDate('');setDocumentTerms('');}}>{t('فاتورة','Invoice')}</button>}</div></td></tr>)}{!(b2bStore?.orders||[]).length&&<tr><td colSpan={7} className="admin-empty-cell">{t('لا توجد طلبات شركات حتى الآن. ستظهر هنا الاستفسارات والطلبات وعروض الأسعار والفواتير بمجرد بدء التعاملات.','No corporate orders yet. Inquiries, orders, quotes and invoices will appear here as trade activity begins.')}</td></tr>}</tbody></table></div>
                </>}
                <div className="b2b-document-grid">
                  {storeTab==='quotes'&&<section className="b2b-document-card"><div className="panel-heading"><div><h3>{t('عروض الأسعار','Quotations')}</h3><p>{t('متابعة حالة العرض وصلاحيته','Track quote status and validity')}</p></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th scope="col">{t('العرض','Quote')}</th><th scope="col">{t('العميل','Buyer')}</th><th scope="col">{t('الإجمالي','Total')}</th><th scope="col">{t('الصلاحية','Valid until')}</th><th scope="col">{t('الحالة','Status')}</th></tr></thead><tbody>{(b2bStore?.quotes||[]).map(q=><tr key={q.id}><td><b>{q.quote_no}</b><small className="table-sub">{q.order_no}</small></td><td>{q.buyer_name}</td><td>{number(q.total)}</td><td>{q.valid_until||'—'}</td><td>{can('store.orders.manage')?<select className="b2b-order-status-select" aria-label={t('حالة عرض السعر ','Quotation status ') + q.quote_no} value={q.status} onChange={e=>void updateB2BDocumentStatus('quote',q.id,e.target.value)}>{['draft','sent','accepted','rejected','expired'].map(s=><option key={s}>{s}</option>)}</select>:<span className={'status-pill '+q.status}>{q.status}</span>}</td></tr>)}{!b2bStore?.quotes?.length&&<tr><td colSpan={5} className="admin-empty-cell">{t('لا توجد عروض أسعار بعد.','No quotations yet.')}</td></tr>}</tbody></table></div></section>}
                  {storeTab==='invoices'&&<section className="b2b-document-card"><div className="panel-heading"><div><h3>{t('الفواتير والتحصيل','Invoices & collections')}</h3><p>{t('متابعة المستحقات وحالة الفاتورة','Track receivables and invoice status')}</p></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th scope="col">{t('الفاتورة','Invoice')}</th><th scope="col">{t('العميل','Buyer')}</th><th scope="col">{t('الإجمالي','Total')}</th><th scope="col">{t('المسدد','Paid')}</th><th scope="col">{t('المتبقي','Balance')}</th><th scope="col">{t('الحالة','Status')}</th></tr></thead><tbody>{(b2bStore?.invoices||[]).map(i=><tr key={i.id}><td><b>{i.invoice_no}</b><small className="table-sub">{i.order_no}</small></td><td>{i.buyer_name}</td><td>{number(i.total)} {i.currency}</td><td>{number(i.amount_paid)} {i.currency}</td><td>{number(i.balance_due)} {i.currency}</td><td><div className="catalog-actions">{can('store.invoices.manage')?<select className="b2b-order-status-select" aria-label={t('حالة الفاتورة ','Invoice status ') + i.invoice_no} value={i.status} onChange={e=>void updateB2BDocumentStatus('invoice',i.id,e.target.value)}>{['draft','issued','overdue','void'].map(s=><option key={s}>{s}</option>)}</select>:<span className={'status-pill '+i.status}>{i.status}</span>}{can('store.payments.manage')&&i.status!=='draft'&&i.status!=='void'&&i.balance_due>0&&<button className="admin-edit-btn" onClick={()=>{setPaymentInvoice(i);setPaymentAmount(String(i.balance_due));setPaymentNote('');}}><CreditCard size={12}/>{t('تسجيل دفعة','Record payment')}</button>}</div></td></tr>)}{!b2bStore?.invoices?.length&&<tr><td colSpan={6} className="admin-empty-cell">{t('لا توجد فواتير بعد.','No invoices yet.')}</td></tr>}</tbody></table></div></section>}
                </div></>}
              {directoryLoading&&<div className="directory-loading" role="status" aria-live="polite">{t('جارٍ تحديث بيانات المتجر…','Loading store data…')}</div>}
            </section>
          </>}

          {page==='access'&&<div className="rbac-layout">
  <section className="admin-panel"><div className="panel-heading"><div><h3>{t('مصفوفة الأدوار والصلاحيات','Role permission matrix')}</h3><p>{t('حدد ما يستطيع كل دور رؤيته أو إدارته. صلاحيات المالك الكاملة ثابتة ولا يمكن منحها لدور آخر.','Define what each role can view or manage. Owner-level access is fixed and cannot be assigned to another role.')}</p></div></div>
    {rbacLoading?<div className="directory-loading" role="status" aria-live="polite">{t('جارٍ تحميل إعدادات الوصول…','Loading access configuration…')}</div>:<>
      <div className="rbac-role-picker"><label>{t('الدور','Role')}<select value={rbacRoleKey} onChange={e=>setRbacRoleKey(e.target.value)}>{(rbacSnapshot?.roles||[]).filter(r=>r.role_key!=='super_admin').map(r=><option key={r.role_key} value={r.role_key}>{r.display_name} · {r.role_key}</option>)}</select></label><p>{rbacSnapshot?.roles.find(r=>r.role_key===rbacRoleKey)?.description||''}</p></div>
      <div className="rbac-permission-grid">{(rbacSnapshot?.permissions||[]).map(p=><label className="rbac-permission-item" key={p.permission_key}><input type="checkbox" checked={rbacPermissionDraft.includes(p.permission_key)} onChange={e=>setRbacPermissionDraft(v=>e.target.checked?[...v,p.permission_key]:v.filter(x=>x!==p.permission_key))}/><span><b>{p.permission_key}</b><small>{p.description}</small></span><span className="rbac-permission-area">{p.area}</span></label>)}</div>
      <div className="admin-modal-actions"><span className="rbac-selected-count">{rbacPermissionDraft.length} {t('صلاحية محددة','permissions selected')}</span><button className="admin-primary-btn" disabled={rbacSaving||rbacRoleKey==='super_admin'} onClick={()=>void saveRolePermissions()}>{rbacSaving?t('جارٍ الحفظ…','Saving…'):t('حفظ صلاحيات الدور','Save role permissions')}</button></div>
    </>}
  </section>
  <section className="admin-panel"><div className="panel-heading"><div><h3>{t('تعيين أدوار الموظفين','Assign staff roles')}</h3><p>{t('اربط كل موظف بالدور المناسب. حساب الموظف لا يحصل على دخول إداري قبل ربطه وتفعيل حسابه.','Assign each employee an appropriate role. No staff account receives admin access until linked and activated.')}</p></div></div>
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th scope="col">{t('الموظف','Staff member')}</th><th scope="col">{t('الإدارة','Department')}</th><th scope="col">{t('حساب الدخول','Account')}</th><th scope="col">{t('الدور الحالي','Current role')}</th><th scope="col">{t('تعيين الدور','Assign role')}</th></tr></thead><tbody>{(rbacSnapshot?.staff||[]).map(s=><tr key={s.id}><td><b>{s.name}</b><small className="table-sub">{s.employee_code} · {s.email}</small></td><td>{deptLabel(s.department,en)}</td><td><span className={'directory-verified '+(s.account_linked?'is-verified':'')}>{s.account_linked?t('مرتبط','Linked'):t('غير مرتبط','Not linked')}</span></td><td>{s.role_key}</td><td><select className="rbac-role-select" value={s.role_key} onChange={e=>void assignStaffRole(s.id,e.target.value)}>{(rbacSnapshot?.roles||[]).filter(r=>r.role_key!=='super_admin').map(r=><option key={r.role_key} value={r.role_key}>{r.display_name}</option>)}</select></td></tr>)}{!rbacSnapshot?.staff.length&&<tr><td colSpan={5} className="admin-empty-cell">{t('أضف الموظفين من صفحة فريق العمل، ثم ارجع لتعيين أدوارهم.','Add employees in Team & Workforce, then return here to assign their roles.')}</td></tr>}</tbody></table></div>
  </section>
  <section className="admin-panel"><div className="panel-heading"><div><h3>{t('استثناءات الصلاحيات الفردية','Individual permission overrides')}</h3><p>{t('امنح أو امنع صلاحية لموظف بعينه دون تغيير صلاحيات بقية أصحاب الدور.','Grant or deny one permission for a specific employee without changing the role for everyone else.')}</p></div></div>
    <div className="rbac-override-form"><label>{t('الموظف المرتبط بحساب','Linked staff account')}<select value={rbacStaffId} onChange={e=>setRbacStaffId(e.target.value)}><option value="">{t('اختر موظفاً','Select staff')}</option>{(rbacSnapshot?.staff||[]).filter(s=>s.account_linked).map(s=><option key={s.id} value={s.id}>{s.name} · {s.employee_code}</option>)}</select></label><label>{t('الصلاحية','Permission')}<select value={rbacPermissionKey} onChange={e=>setRbacPermissionKey(e.target.value)}><option value="">{t('اختر صلاحية','Select permission')}</option>{(rbacSnapshot?.permissions||[]).map(p=><option key={p.permission_key} value={p.permission_key}>{p.permission_key}</option>)}</select></label><label>{t('التأثير','Effect')}<select value={rbacEffect} onChange={e=>setRbacEffect(e.target.value as 'grant'|'deny'|'inherit')}><option value="grant">{t('منح','Grant')}</option><option value="deny">{t('منع','Deny')}</option><option value="inherit">{t('العودة للدور','Inherit from role')}</option></select></label><button className="admin-primary-btn" disabled={rbacSaving||!rbacStaffId||!rbacPermissionKey} onClick={()=>void saveStaffOverride()}>{t('حفظ الاستثناء','Save override')}</button></div>
    <div className="rbac-override-list">{(rbacSnapshot?.overrides||[]).map(o=><div key={o.auth_user_id+o.permission_key}><b>{o.staff_name||o.auth_user_id}</b><span>{o.permission_key}</span><span className={'rbac-override-badge '+(o.effect==='deny'?'is-denied':'is-granted')}>{o.effect}</span></div>)}{!rbacSnapshot?.overrides.length&&<p className="admin-empty-cell">{t('لا توجد استثناءات فردية حالياً.','No individual overrides configured.')}</p>}</div>
  </section>
</div>}

          {page==='content' && <><section className="admin-kpi-grid embedded"><MetricCard label={t('عناصر الكتالوج النشطة','Published catalog items')} value={k?.catalog_active||0} detail={t('عناصر ظاهرة في التطبيق','Items visible in the app')} icon={Package} tone="teal"/><MetricCard label={t('سجلات حياة الأطفال','Child life records')} value={k?.child_records_total||0} detail={t('محتوى أنشأته الأسر','Family-created records')} icon={ClipboardList} tone="blue"/></section><section className="admin-panel"><div className="panel-heading"><div><h3>{t('إدارة المحتوى والخدمات','Content & services management')}</h3><p>{t('إدارة عناصر الكتالوج الفعلية مع النشر والإيقاف وسجل تدقيق لكل تعديل','Manage live catalog items, publishing and changes with audit logging')}</p></div><div className="catalog-heading-actions"><label className="admin-search"><Search size={16}/><input type="search" autoComplete="off" maxLength={120} enterKeyHint="search" spellCheck={false} onKeyDown={clearSearchOnEscape} aria-label={t('ابحث بالاسم أو الكود أو التصنيف…','Search title, code or category…')} value={query} onChange={e=>{setQuery(e.target.value);setDirectoryPage(0);}} placeholder={t('ابحث بالاسم أو الكود أو التصنيف…','Search title, code or category…')}/></label><button className="admin-add-btn" onClick={()=>openCatalogModal()}><Package size={15}/>{t('إضافة عنصر','Add item')}</button></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th scope="col">{t('العنصر','Item')}</th><th scope="col">{t('الكود','Code')}</th><th scope="col">{t('النوع','Type')}</th><th scope="col">{t('التصنيف','Category')}</th><th scope="col">{t('الدولة / المدينة','Market')}</th><th scope="col">{t('السعر EGP / SAR','Price EGP / SAR')}</th><th scope="col">{t('المدة / التنفيذ','Duration / fulfillment')}</th><th scope="col">{t('المتجر','Marketplace')}</th><th scope="col">{t('النشر','Publishing')}</th><th scope="col">{t('إجراءات','Actions')}</th></tr></thead><tbody>{catalogRows.map(item=><tr key={item.id}><td><div className="catalog-item-name"><span>{item.emoji||'📦'}</span><div><b>{item.title||item.name}</b><small>{item.name_en||'—'}</small></div></div></td><td><code>{item.code}</code></td><td>{item.item_type||item.kind}</td><td>{item.category_label||item.category}</td><td>{item.country||'ALL'} · {item.city||'—'}</td><td><span className="catalog-price">{number(Number(item.price_egp||0))} / {number(Number(item.price_sar||0))}</span></td><td>{item.item_type==='service'?(item.service_duration_minutes?`${number(item.service_duration_minutes)} ${t('دقيقة','min')}`:t('مدة غير محددة','Duration not set')):(item.fulfillment_mode==='pickup'?t('استلام','Pickup'):t('شحن','Shipping'))}{item.booking_required&&<small className="table-sub">{t('يتطلب حجزاً','Booking required')}</small>}</td><td><span className={'directory-verified '+(item.marketplace_visible?'is-verified':'')}>{item.marketplace_visible?t('ظاهر في المتجر','Visible'):t('مخفي','Hidden')}</span>{item.validity_days&&<small className="table-sub">{number(item.validity_days)} {t('يوم صلاحية','validity days')}</small>}</td><td><span className={'directory-verified '+(item.is_active?'is-verified':'')}>{item.is_active?t('مفعل','Active'):t('متوقف','Inactive')}</span></td><td><div className="catalog-actions"><button className="admin-edit-btn" onClick={()=>openCatalogModal(item)}>{t('تعديل','Edit')}</button><button className="admin-edit-btn" onClick={()=>void toggleCatalogStatus(item)}>{item.is_active?t('إيقاف','Unpublish'):t('تفعيل','Activate')}</button></div></td></tr>)}{!catalogLoading&&!catalogRows.length&&<tr><td colSpan={10} className="admin-empty-cell">{t('لا توجد عناصر كتالوج حتى الآن. أضف أول منتج أو خدمة من هنا.','No catalog items yet. Add the first product or service here.')}</td></tr>}</tbody></table>{catalogLoading&&<div className="directory-loading" role="status" aria-live="polite">{t('جارٍ تحميل الكتالوج…','Loading catalog…')}</div>}</div><div className="admin-pagination" role="navigation" aria-label={t('التنقل بين الصفحات','Pagination')}><span aria-live="polite">{t('إجمالي العناصر','Total items')}: <b>{number(catalogTotal)}</b></span><div><button type="button" disabled={directoryPage===0||catalogLoading} onClick={()=>goToDirectoryPage(Math.max(0,directoryPage-1))}>{t('السابق','Previous')}</button><small tabIndex={-1} aria-label={t(`الصفحة ${catalogTotal?directoryPage+1:0} من ${Math.max(1,Math.ceil(catalogTotal/25))}`,`Page ${catalogTotal?directoryPage+1:0} of ${Math.max(1,Math.ceil(catalogTotal/25))}`)}>{catalogTotal?directoryPage+1:0} / {Math.max(1,Math.ceil(catalogTotal/25))}</small><button type="button" disabled={(directoryPage+1)*25>=catalogTotal||catalogLoading} onClick={()=>goToDirectoryPage(directoryPage+1)}>{t('التالي','Next')}</button></div></div></section>
          <LazyPanelBoundary en={en}><React.Suspense fallback={<section className="admin-panel admin-lazy-fallback" role="status">{t('جارٍ تحميل مكتبة الوسائط…','Loading media library…')}</section>}><MediaUploadPanel
            ownerType="platform"
            language={en ? 'en' : 'ar'}
            allowUpload={Boolean(currentAccess?.is_super_admin || currentAccess?.permissions.some((permission) => permission === 'content.create' || permission === 'content.edit'))}
            allowModeration={Boolean(currentAccess?.is_super_admin || currentAccess?.permissions.some((permission) => permission === 'content.moderate' || permission === 'content.publish'))}
          /></React.Suspense></LazyPanelBoundary>
          <LazyPanelBoundary en={en}><React.Suspense fallback={<section className="admin-panel admin-lazy-fallback" role="status">{t('جارٍ تحميل مكتبة المحتوى…','Loading content library…')}</section>}><DynamicContentAdminPanel
            language={en ? 'en' : 'ar'}
            permissions={currentAccess?.permissions || []}
            isSuperAdmin={Boolean(currentAccess?.is_super_admin)}
          /></React.Suspense></LazyPanelBoundary>
          </>}

          {page==='security' && <section className="admin-security-layout"><article className="admin-panel"><div className="panel-heading"><div><h3>{t('سجل إجراءات الإدارة','Administrative audit trail')}</h3><p>{t('سجل كامل قابل للبحث، مع هوية المنفذ والهدف والتوقيت','Searchable audit history with actor, target and timestamp')}</p></div><label className="admin-search"><Search size={16}/><input type="search" autoComplete="off" maxLength={120} enterKeyHint="search" spellCheck={false} onKeyDown={clearSearchOnEscape} aria-label={t('ابحث بالإجراء أو الموظف أو الهدف…','Search action, actor or target…')} value={query} onChange={e=>{setQuery(e.target.value);setDirectoryPage(0);}} placeholder={t('ابحث بالإجراء أو الموظف أو الهدف…','Search action, actor or target…')}/></label></div><div className="audit-table-list">{auditRows.map(event=><div className="audit-row" key={event.id}><span><ShieldCheck size={16}/></span><div className="audit-event-main"><b>{event.action}</b><small>{event.actor_email||t('حساب إداري','Admin account')} · {event.target_type||'—'} · {event.target_id||'—'}</small></div><time>{new Date(event.created_at).toLocaleString(en?'en-US':'ar-SA',{dateStyle:'medium',timeStyle:'short'})}</time></div>)}{!directoryLoading&&!auditRows.length&&<div className="team-empty compact"><div className="team-empty-icon"><ShieldCheck size={25}/></div><h3>{t('لا توجد إجراءات مسجلة','No audit events yet')}</h3><p>{t('كل إضافة أو تعديل إداري جديد سيظهر هنا تلقائياً. سجل التدقيق غير قابل للتعديل أو الحذف.','New administrative changes appear here automatically. Audit records cannot be edited or deleted.')}</p></div>}{directoryLoading&&<div className="directory-loading" role="status" aria-live="polite">{t('جارٍ تحميل سجل التدقيق…','Loading audit events…')}</div>}</div><div className="admin-pagination" role="navigation" aria-label={t('التنقل بين الصفحات','Pagination')}><span aria-live="polite">{t('إجمالي الإجراءات','Total events')}: <b>{number(directoryTotal)}</b></span><div><button type="button" disabled={directoryPage===0||directoryLoading} onClick={()=>goToDirectoryPage(Math.max(0,directoryPage-1))}>{t('السابق','Previous')}</button><small tabIndex={-1} aria-label={t(`الصفحة ${directoryTotal?directoryPage+1:0} من ${Math.max(1,Math.ceil(directoryTotal/25))}`,`Page ${directoryTotal?directoryPage+1:0} of ${Math.max(1,Math.ceil(directoryTotal/25))}`)}>{directoryTotal?directoryPage+1:0} / {Math.max(1,Math.ceil(directoryTotal/25))}</small><button type="button" disabled={(directoryPage+1)*25>=directoryTotal||directoryLoading} onClick={()=>goToDirectoryPage(directoryPage+1)}>{t('التالي','Next')}</button></div></div></article><article className="admin-panel"><div className="panel-heading"><div><h3>{t('حالة الحماية','Security posture')}</h3><p>{t('ضوابط الوصول الأساسية','Core access controls')}</p></div></div><div className="security-check"><CheckCircle2/><div><b>{t('التحقق من صلاحية Super Admin','Super Admin verification')}</b><small>{t('يتم من قاعدة البيانات عند كل جلسة','Verified from database each session')}</small></div><span>{t('مفعل','Active')}</span></div><div className="security-check"><LockKeyhole/><div><b>{t('مخطط الإدارة خاص','Private admin schema')}</b><small>{t('غير مكشوف مباشرة للمتصفح','Not directly exposed to browser')}</small></div><span>{t('مفعل','Active')}</span></div><div className="security-check"><FileText/><div><b>{t('سجل التدقيق غير قابل للتعديل','Append-only audit log')}</b><small>{t('منع UPDATE و DELETE على السجل','UPDATE and DELETE blocked')}</small></div><span>{t('مفعل','Active')}</span></div><div className="security-advisory"><b>{t('ملاحظة أمنية','Security note')}</b><p>{t('وظائف الإدارة تعمل بصلاحية مرتفعة داخل قاعدة البيانات، لكنها تتحقق من هوية المالك ودوره قبل أي قراءة أو تعديل. تنبيهات الفحص الآلي لهذه الوظائف تُراجع مع هذا الشرط الأمني، ولا تعني وحدها وجود وصول غير مصرح به.','Admin RPCs run with elevated database privileges but verify the owner identity and role before any read or write. Automated linter warnings are assessed alongside these authorization checks and do not alone indicate unauthorized access.')}</p></div></article></section>}

          {page==='settings' && <section className="admin-panel"><div className="panel-heading"><div><h3>{t('إعدادات المنصة','Platform settings')}</h3><p>{t('التهيئة العامة ومفاتيح التحكم ستدار تدريجياً من هنا','Platform-wide configuration and controls will be managed here in stages')}</p></div></div><div className="settings-placeholder"><Settings2 size={28}/><h3>{t('طبقة إعدادات المنصة','Platform configuration layer')}</h3><p>{t('تم فصل لوحة الإدارة عن واجهة الأسرة وتأمين دخولها. سنضيف إعدادات الخصائص، الخطط والاشتراكات، حدود الاستخدام، مزودي الذكاء الاصطناعي، والتنبيهات بعد استكمال واجهات الإدارة وربط كل إجراء بتسجيل تدقيق.','The admin portal is separated from the family app and access is secured. Feature flags, plans, subscriptions, usage limits, AI providers and notifications will be added after their workflows are implemented with audit logging.')}</p></div></section>}

          <footer className="admin-footer"><span>© 2026 NEKBAAR · {t('مساحة تجمعنا.. وبحبهم نكبر','A space that brings us together, where love helps us grow')}</span><span><span className="admin-online-dot"/> {t('بيانات الإنتاج','Production data')}</span></footer>
        </main>
      </div>
      {detailModalOpen&&<div className="admin-modal-backdrop" data-admin-modal="detail" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)closeDetailModal();}}><section className="admin-staff-modal admin-detail-modal" role="dialog" aria-modal="true" aria-label={t('تفاصيل السجل','Record details')} tabIndex={-1}><div className="admin-modal-head"><div><span className="admin-modal-kicker">{t('ملف الإدارة','ADMIN PROFILE')}</span><h2>{detailLoading?t('جارٍ تحميل التفاصيل…','Loading details…'):userDetail?.user.name||familyDetail?.name||t('تفاصيل السجل','Record details')}</h2><p>{t('عرض آمن للبيانات المرتبطة دون كشف مفاتيح الدعوات أو تفاصيل السجلات الخاصة.','A secure view of linked data without exposing invitation tokens or private record contents.')}</p></div><button type="button" className="admin-icon-btn" aria-label={t('إغلاق','Close')} onClick={closeDetailModal}><X size={17}/></button></div>{detailLoading?<div className="directory-loading" role="status" aria-live="polite">{t('جارٍ تحميل الملف…','Loading profile…')}</div>:<div className="admin-detail-body">{userDetail&&<section className="admin-detail-section"><h3>{t('بيانات المستخدم','User information')}</h3><div className="admin-detail-grid"><div><small>{t('الاسم','Name')}</small><b>{userDetail.user.name}</b></div><div><small>{t('البريد الإلكتروني','Email')}</small><b>{userDetail.user.email||'—'}</b></div><div><small>{t('الهاتف','Phone')}</small><b>{userDetail.user.phone||'—'}</b></div><div><small>{t('الدور','Role')}</small><b>{userDetail.user.role||'—'}</b></div><div><small>{t('الدولة','Country')}</small><b>{userDetail.user.country||'—'}</b></div><div><small>{t('حالة التحقق','Verification')}</small><b>{userDetail.user.verified?t('موثق','Verified'):t('غير موثق','Unverified')}</b></div><div><small>{t('حساب الدخول','Auth account')}</small><b>{userDetail.user.auth_linked?t('مرتبط','Linked'):t('غير مرتبط','Not linked')}</b></div><div><small>{t('تاريخ التسجيل','Registered')}</small><b>{new Date(userDetail.user.created_at).toLocaleString(en?'en-US':'ar-SA')}</b></div></div></section>}{(userDetail?.family||familyDetail)&&(()=>{const f=userDetail?.family||familyDetail!;return <><section className="admin-detail-section"><h3>{t('المساحة الأسرية','Family workspace')}</h3><div className="admin-detail-grid"><div><small>{t('اسم الأسرة','Family name')}</small><b>{f.name}</b></div><div><small>{t('الموقع','Location')}</small><b>{f.city} · {f.country}</b></div><div><small>{t('العملة','Currency')}</small><b>{f.currency}</b></div><div><small>{t('ولي الأمر النشط','Active parent')}</small><b>{f.active_parent}</b></div><div><small>{t('تاريخ الإنشاء','Created')}</small><b>{dateLabel(f.created_at,en)}</b></div></div></section><section className="admin-detail-section"><h3>{t('أولياء الأمور','Parents')} · {f.members.length}</h3><div className="admin-detail-list">{f.members.map(m=><div key={m.id}><b>{m.name}</b><small>{m.role||'—'} · {m.email||'—'} · {m.phone||'—'}</small><span>{m.verified?t('موثق','Verified'):t('غير موثق','Unverified')}</span></div>)}{!f.members.length&&<small>{t('لا يوجد أعضاء مرتبطون','No linked members')}</small>}</div></section><section className="admin-detail-section"><h3>{t('ملفات الأطفال','Child profiles')} · {f.children.length}</h3><div className="admin-detail-children">{f.children.map(ch=><article key={ch.id}><span>{ch.emoji||'🧒'}</span><div><b>{ch.name}</b><small>{ch.age_stage} · {ch.gender||'—'} · {ch.birth||'—'}</small><small>{t('الاهتمامات','Interests')}: {ch.interests||ch.passions_or_heroes||'—'}</small><small>{t('سجلات الحياة','Life records')}: {number(ch.life_records_count)} · {ch.last_record_at?dateLabel(ch.last_record_at,en):'—'}</small><small>{ch.growth_height_cm?`${ch.growth_height_cm} cm`:''}{ch.growth_weight_kg?` · ${ch.growth_weight_kg} kg`:''}</small></div></article>)}{!f.children.length&&<small>{t('لا توجد ملفات أطفال','No child profiles')}</small>}</div></section><section className="admin-detail-section"><h3>{t('سجل أنواع الحياة','Life record summary')}</h3><div className="admin-detail-chips">{f.record_summary.map(r=><span key={r.type}>{recordLabel(r.type,en)} · {number(r.count)}</span>)}{!f.record_summary.length&&<small>{t('لا توجد سجلات حتى الآن','No life records yet')}</small>}</div></section><section className="admin-detail-section"><h3>{t('الدعوات الأسرية','Family invitations')} · {f.invitations.length}</h3><div className="admin-detail-list">{f.invitations.map(inv=><div key={inv.id}><b>{inv.partner_name}</b><small>{inv.partner_email} · {inv.partner_phone} · {inv.partner_role}</small><span>{inv.status}{inv.verified?' · '+t('موثق','Verified'):''}</span></div>)}{!f.invitations.length&&<small>{t('لا توجد دعوات','No invitations')}</small>}</div></section></>;})()}</div>}<div className="admin-modal-actions"><button className="admin-primary-btn" type="button" onClick={closeDetailModal}>{t('إغلاق','Close')}</button></div></section></div>}
      {staffModal&&<div className="admin-modal-backdrop" data-admin-modal="staff" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!savingStaff)setStaffModal(false);}}><form className="admin-staff-modal" role="dialog" aria-modal="true" aria-label={editingStaffId?t('تعديل بيانات الموظف','Edit employee'):t('إضافة موظف جديد','Add a new employee')} tabIndex={-1} onSubmit={saveStaff}><div className="admin-modal-head"><div><span className="admin-modal-kicker">{t('إدارة الفريق','WORKFORCE')}</span><h2>{editingStaffId?t('تعديل بيانات الموظف','Edit employee'):t('إضافة موظف جديد','Add a new employee')}</h2><p>{t('سجّل بيانات الموظف الأساسية وحدد مكانه في الهيكل.','Enter employee details and assign their place in the organization.')}</p></div><button type="button" className="admin-icon-btn" aria-label={t('إغلاق','Close')} disabled={savingStaff} onClick={()=>setStaffModal(false)}><X size={17}/></button></div><div className="admin-staff-form-grid"><label>{t('الاسم بالكامل','Full name')}<input required value={staffForm.fullName} onChange={e=>setStaffForm(v=>({...v,fullName:e.target.value}))}/></label><label>{t('البريد الإلكتروني','Email')}<input required type="email" value={staffForm.email} onChange={e=>setStaffForm(v=>({...v,email:e.target.value}))}/></label><label>{t('رقم الهاتف','Phone')}<input value={staffForm.phone} onChange={e=>setStaffForm(v=>({...v,phone:e.target.value}))}/></label><label>{t('الإدارة','Department')}<select value={staffForm.department} onChange={e=>setStaffForm(v=>({...v,department:e.target.value}))}>{['executive','operations','sales','marketing','customer_success','content','product','engineering','finance','hr'].map(d=><option key={d} value={d}>{deptLabel(d,en)}</option>)}</select></label><label>{t('المسمى الوظيفي','Job title')}<input value={staffForm.jobTitle} onChange={e=>setStaffForm(v=>({...v,jobTitle:e.target.value}))}/></label><label>{t('خطة التوسع','Growth cohort')}<select value={staffForm.cohort} onChange={e=>setStaffForm(v=>({...v,cohort:e.target.value}))}><option value="first_50">{t('أول 50 موظف','First 50 employees')}</option><option value="next_150">{t('التوسع حتى 150','Scale to 150')}</option></select></label><label>{t('حالة التوظيف','Employment status')}<select value={staffForm.status} onChange={e=>setStaffForm(v=>({...v,status:e.target.value}))}><option value="planned">{t('مخطط','Planned')}</option><option value="invited">{t('تمت دعوته','Invited')}</option><option value="active">{t('نشط','Active')}</option><option value="on_leave">{t('إجازة','On leave')}</option><option value="inactive">{t('غير نشط','Inactive')}</option><option value="terminated">{t('انتهى التعاقد','Terminated')}</option></select></label><label>{t('المدير المباشر','Direct manager')}<select value={staffForm.managerId} onChange={e=>setStaffForm(v=>({...v,managerId:e.target.value}))}><option value="">{t('بدون مدير مباشر','No direct manager')}</option>{staffRows.filter(s=>s.id!==editingStaffId&&['active','on_leave'].includes(s.status)).map(s=><option key={s.id} value={s.id}>{s.name} · {s.employee_code}</option>)}</select></label></div><p className="admin-form-note">{t('سيتم ربط حساب الدخول تلقائياً إذا وُجد حساب مسجل بنفس البريد وكان البريد مؤكداً. إرسال دعوة بريدية سيتم تفعيله في خطوة منفصلة بعد التحقق من إعدادات البريد.','An existing account is linked automatically only when the same email is already verified. Email invitations will be enabled separately after mail configuration is verified.')}</p><div className="admin-modal-actions"><button type="button" className="admin-cancel-btn" disabled={savingStaff} onClick={()=>setStaffModal(false)}>{t('إلغاء','Cancel')}</button><button className="admin-primary-btn" type="submit" disabled={savingStaff}>{savingStaff?t('جارٍ الحفظ…','Saving…'):t('حفظ بيانات الموظف','Save employee')}</button></div></form></div>}
      {storeModal&&<div className="admin-modal-backdrop" data-admin-modal="store" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!savingStore)setStoreModal(null);}}><form className="admin-staff-modal b2b-modal" role="dialog" aria-modal="true" aria-label={storeModal==='partner'?t('بيانات الشريك التجاري','Business partner'):t('بيانات المنتج التجاري','B2B product')} tabIndex={-1} onSubmit={saveStoreRecord}><div className="admin-modal-head"><div><span className="admin-modal-kicker">{t('التجارة بين الشركات','B2B COMMERCE')}</span><h2>{storeModal==='partner'?(editingStoreId?t('تعديل شريك تجاري','Edit business partner'):t('إضافة شريك تجاري','Add business partner')):(editingStoreId?t('تعديل منتج B2B','Edit B2B product'):t('إضافة منتج B2B','Add B2B product'))}</h2><p>{t('كل التعديلات محفوظة في قاعدة بيانات الإدارة ومسجلة في سجل التدقيق.','Changes are stored in the private admin database and written to the audit log.')}</p></div><button type="button" className="admin-icon-btn" aria-label={t('إغلاق','Close')} disabled={savingStore} onClick={()=>setStoreModal(null)}><X size={17}/></button></div>
      {storeModal==='partner'?<div className="admin-staff-form-grid"><label>{t('الاسم القانوني','Legal name')}<input required value={storeForm.legalName} onChange={e=>setStoreForm(v=>({...v,legalName:e.target.value}))}/></label><label>{t('الاسم التجاري','Trade name')}<input value={storeForm.displayName} onChange={e=>setStoreForm(v=>({...v,displayName:e.target.value}))}/></label><label>{t('نوع الشريك','Partner type')}<select value={storeForm.partnerType} onChange={e=>setStoreForm(v=>({...v,partnerType:e.target.value}))}><option value="supplier">{t('مورد','Supplier')}</option><option value="distributor">{t('موزع','Distributor')}</option><option value="retailer">{t('تاجر تجزئة','Retailer')}</option><option value="service_provider">{t('مقدم خدمة','Service provider')}</option><option value="corporate_buyer">{t('عميل شركات','Corporate buyer')}</option></select></label><label>{t('الرقم الضريبي','Tax number')}<input value={storeForm.taxNumber} onChange={e=>setStoreForm(v=>({...v,taxNumber:e.target.value}))}/></label><label>{t('الدولة','Country code')}<input value={storeForm.country} onChange={e=>setStoreForm(v=>({...v,country:e.target.value.toUpperCase()}))}/></label><label>{t('المدينة','City')}<input value={storeForm.city} onChange={e=>setStoreForm(v=>({...v,city:e.target.value}))}/></label><label>{t('مسؤول التواصل','Contact person')}<input value={storeForm.contactName} onChange={e=>setStoreForm(v=>({...v,contactName:e.target.value}))}/></label><label>{t('البريد','Email')}<input type="email" value={storeForm.email} onChange={e=>setStoreForm(v=>({...v,email:e.target.value}))}/></label><label>{t('الهاتف','Phone')}<input value={storeForm.phone} onChange={e=>setStoreForm(v=>({...v,phone:e.target.value}))}/></label><label>{t('الموقع الإلكتروني','Website')}<input value={storeForm.website} onChange={e=>setStoreForm(v=>({...v,website:e.target.value}))}/></label><label>{t('حالة الشريك','Partner status')}<select value={storeForm.partnerStatus} onChange={e=>setStoreForm(v=>({...v,partnerStatus:e.target.value}))}><option value="prospect">Prospect</option><option value="onboarding">Onboarding</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="archived">Archived</option></select></label><label>{t('العملة','Currency')}<select value={storeForm.currency} onChange={e=>setStoreForm(v=>({...v,currency:e.target.value}))}><option>SAR</option><option>EGP</option><option>AED</option><option>KWD</option><option>QAR</option><option>BHD</option><option>OMR</option><option>USD</option></select></label><label>{t('أجل السداد بالأيام','Payment terms (days)')}<input type="number" min="0" max="365" value={storeForm.paymentTermsDays} onChange={e=>setStoreForm(v=>({...v,paymentTermsDays:e.target.value}))}/></label><label>{t('حد الائتمان','Credit limit')}<input type="number" min="0" step="0.01" value={storeForm.creditLimit} onChange={e=>setStoreForm(v=>({...v,creditLimit:e.target.value}))}/></label><label className="catalog-description">{t('ملاحظات','Notes')}<textarea rows={3} value={storeForm.notes} onChange={e=>setStoreForm(v=>({...v,notes:e.target.value}))}/></label></div>:<div className="admin-staff-form-grid"><label>{t('اسم المنتج بالعربية','Product name (Arabic)')}<input required value={storeForm.nameAr} onChange={e=>setStoreForm(v=>({...v,nameAr:e.target.value}))}/></label><label>{t('اسم المنتج بالإنجليزية','Product name (English)')}<input value={storeForm.nameEn} onChange={e=>setStoreForm(v=>({...v,nameEn:e.target.value}))}/></label><label>{t('المورد','Supplier')}<select value={storeForm.partnerId} onChange={e=>setStoreForm(v=>({...v,partnerId:e.target.value}))}><option value="">{t('بدون مورد مرتبط','No linked supplier')}</option>{(b2bStore?.partners||[]).filter(p=>p.partner_type==='supplier'||p.partner_type==='distributor').map(p=><option key={p.id} value={p.id}>{p.display_name} · {p.partner_code}</option>)}</select></label><label>{t('التصنيف','Category')}<input value={storeForm.category} onChange={e=>setStoreForm(v=>({...v,category:e.target.value}))}/></label><label>{t('وحدة القياس','Unit')}<input value={storeForm.unit} onChange={e=>setStoreForm(v=>({...v,unit:e.target.value}))}/></label><label>{t('الحد الأدنى للطلب','Minimum order quantity')}<input type="number" min="0.001" step="0.001" value={storeForm.minOrderQty} onChange={e=>setStoreForm(v=>({...v,minOrderQty:e.target.value}))}/></label><label>{t('تكلفة الوحدة','Unit cost')}<input type="number" min="0" step="0.01" value={storeForm.costPrice} onChange={e=>setStoreForm(v=>({...v,costPrice:e.target.value}))}/></label><label>{t('سعر الجملة','Wholesale price')}<input type="number" min="0" step="0.01" value={storeForm.wholesalePrice} onChange={e=>setStoreForm(v=>({...v,wholesalePrice:e.target.value}))}/></label><label>{t('سعر التجزئة','Retail price')}<input type="number" min="0" step="0.01" value={storeForm.retailPrice} onChange={e=>setStoreForm(v=>({...v,retailPrice:e.target.value}))}/></label><label>{t('العملة','Currency')}<select value={storeForm.currency} onChange={e=>setStoreForm(v=>({...v,currency:e.target.value}))}><option>SAR</option><option>EGP</option><option>AED</option><option>KWD</option><option>QAR</option><option>USD</option></select></label><label>{t('الضريبة %','Tax rate %')}<input type="number" min="0" max="100" step="0.01" value={storeForm.taxRate} onChange={e=>setStoreForm(v=>({...v,taxRate:e.target.value}))}/></label><label>{t('المخزون المتاح','Available stock')}<input type="number" min="0" step="0.001" value={storeForm.stockQty} onChange={e=>setStoreForm(v=>({...v,stockQty:e.target.value}))} placeholder={t('اتركه فارغاً لعدم التتبع','Leave blank to disable tracking')}/></label><label>{t('حد إعادة الطلب','Reorder threshold')}<input type="number" min="0" step="0.001" value={storeForm.reorderLevel} onChange={e=>setStoreForm(v=>({...v,reorderLevel:e.target.value}))}/></label><label className="catalog-description">{t('شرائح أسعار الكميات (JSON)','Volume price tiers (JSON)')}<textarea rows={3} value={storeForm.priceTiers} onChange={e=>setStoreForm(v=>({...v,priceTiers:e.target.value}))} placeholder='[{"min_qty":10,"unit_price":95},{"min_qty":50,"unit_price":88}]'/></label><label>{t('الدولة','Country')}<input value={storeForm.productCountry} onChange={e=>setStoreForm(v=>({...v,productCountry:e.target.value.toUpperCase()}))}/></label><label>{t('المدينة','City')}<input value={storeForm.productCity} onChange={e=>setStoreForm(v=>({...v,productCity:e.target.value}))}/></label><label>{t('حالة المنتج','Product status')}<select value={storeForm.productStatus} onChange={e=>setStoreForm(v=>({...v,productStatus:e.target.value}))}><option value="draft">Draft</option><option value="active">Active</option><option value="out_of_stock">Out of stock</option><option value="discontinued">Discontinued</option></select></label><label className="catalog-description">{t('الوصف','Description')}<textarea rows={3} value={storeForm.description} onChange={e=>setStoreForm(v=>({...v,description:e.target.value}))}/></label></div>}
      {storeModal==='product'&&!editingStoreId&&<p className="admin-form-note">{t('احفظ المنتج أولاً، ثم افتحه للتعديل لإضافة صورته.','Save the product first, then reopen it to upload its image.')}</p>}
      {storeModal==='product'&&editingStoreId&&<LazyPanelBoundary en={en}><React.Suspense fallback={<div className="directory-loading" role="status">{t('جارٍ تحميل صور المنتج…','Loading product images…')}</div>}><B2BProductImageManager productId={editingStoreId} imagePath={b2bStore?.products.find(p=>p.id===editingStoreId)?.image_path} ownerType="platform" language={en?'en':'ar'} canManage={can('store.products.manage')} onChanged={()=>void loadB2BStore()}/></React.Suspense></LazyPanelBoundary>}
      <div className="admin-modal-actions"><button type="button" className="admin-cancel-btn" disabled={savingStore} onClick={()=>setStoreModal(null)}>{t('إلغاء','Cancel')}</button><button className="admin-primary-btn" type="submit" disabled={savingStore}>{savingStore?t('جارٍ الحفظ…','Saving…'):t('حفظ البيانات','Save record')}</button></div></form></div>}
      {orderModalOpen&&<div className="admin-modal-backdrop" data-admin-modal="order" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!savingOrder)setOrderModalOpen(false);}}><form className="admin-staff-modal b2b-modal" role="dialog" aria-modal="true" aria-label={t('إنشاء طلب شركة','Create corporate order')} tabIndex={-1} onSubmit={createB2BOrder}><div className="admin-modal-head"><div><span className="admin-modal-kicker">{t('طلب توريد / شراء','B2B ORDER')}</span><h2>{t('إنشاء طلب شركة','Create corporate order')}</h2><p>{t('يتم تطبيق الحد الأدنى للطلب وشرائح سعر الكمية والضريبة والمخزون تلقائياً من قاعدة البيانات.','Minimum order quantities, volume pricing, tax and stock are validated by the database.')}</p></div><button type="button" className="admin-icon-btn" aria-label={t('إغلاق','Close')} disabled={savingOrder} onClick={()=>setOrderModalOpen(false)}><X size={17}/></button></div><div className="admin-staff-form-grid"><label>{t('العميل التجاري','Business buyer')}<select required value={orderBuyerId} onChange={e=>setOrderBuyerId(e.target.value)}><option value="">{t('اختر العميل','Select buyer')}</option>{(b2bStore?.partners||[]).filter(p=>p.status==='active'&&['corporate_buyer','retailer','distributor'].includes(p.partner_type)).map(p=><option key={p.id} value={p.id}>{p.display_name} · {p.currency}</option>)}</select></label><label>{t('موعد التسليم المطلوب','Requested delivery date')}<input type="date" value={orderDeliveryDate} onChange={e=>setOrderDeliveryDate(e.target.value)}/></label><div className="b2b-order-lines"><div className="b2b-order-lines-head"><b>{t('بنود الطلب','Order lines')}</b><button type="button" className="admin-edit-btn" onClick={()=>setOrderLines(v=>[...v,{productId:'',quantity:'1'}])}>{t('إضافة بند','Add line')}</button></div>{orderLines.map((line,index)=><div className="b2b-order-line" key={index}><select aria-label={t('منتج بند الطلب','Order line product')} value={line.productId} onChange={e=>setOrderLines(v=>v.map((x,i)=>i===index?{...x,productId:e.target.value}:x))}><option value="">{t('اختر منتجاً نشطاً','Select active product')}</option>{(b2bStore?.products||[]).filter(p=>p.status==='active').map(p=><option key={p.id} value={p.id}>{p.name_ar} · {p.sku} · {p.currency}</option>)}</select><input aria-label={t('الكمية','Quantity')} type="number" min="0.001" step="0.001" value={line.quantity} onChange={e=>setOrderLines(v=>v.map((x,i)=>i===index?{...x,quantity:e.target.value}:x))}/><button type="button" className="admin-icon-btn" aria-label={t('حذف سطر الطلب','Remove order line')} disabled={orderLines.length===1} onClick={()=>setOrderLines(v=>v.filter((_,i)=>i!==index))}><X size={14}/></button></div>)}</div><label className="catalog-description">{t('ملاحظات الطلب','Order notes')}<textarea rows={3} value={orderNotes} onChange={e=>setOrderNotes(e.target.value)}/></label></div><div className="admin-modal-actions"><button type="button" className="admin-cancel-btn" disabled={savingOrder} onClick={()=>setOrderModalOpen(false)}>{t('إلغاء','Cancel')}</button><button className="admin-primary-btn" type="submit" disabled={savingOrder}>{savingOrder?t('جارٍ إنشاء الطلب…','Creating order…'):t('إنشاء الطلب','Create order')}</button></div></form></div>}
      {documentModal&&<div className="admin-modal-backdrop" data-admin-modal="document" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!savingDocument)setDocumentModal(null);}}><form className="admin-staff-modal b2b-modal" role="dialog" aria-modal="true" aria-label={documentModal.kind==='quote'?t('إنشاء عرض سعر','Create quotation'):t('إنشاء فاتورة','Create invoice')} tabIndex={-1} onSubmit={createB2BDocument}><div className="admin-modal-head"><div><span className="admin-modal-kicker">{documentModal.kind==='quote'?t('عرض سعر تجاري','B2B QUOTATION'):t('فاتورة تجارية','B2B INVOICE')}</span><h2>{documentModal.kind==='quote'?t('إنشاء عرض سعر','Create quotation'):t('إنشاء فاتورة','Create invoice')}</h2><p>{documentModal.order.order_no} · {documentModal.order.buyer_name} · {number(documentModal.order.total)} {documentModal.order.currency}</p></div><button type="button" className="admin-icon-btn" aria-label={t('إغلاق','Close')} disabled={savingDocument} onClick={()=>setDocumentModal(null)}><X size={17}/></button></div><div className="admin-staff-form-grid"><label>{documentModal.kind==='quote'?t('صالح حتى','Valid until'):t('تاريخ الاستحقاق','Due date')}<input type="date" value={documentDate} onChange={e=>setDocumentDate(e.target.value)}/></label>{documentModal.kind==='quote'&&<label className="catalog-description">{t('الشروط التجارية','Commercial terms')}<textarea rows={3} value={documentTerms} onChange={e=>setDocumentTerms(e.target.value)}/></label>}</div><div className="admin-modal-actions"><button type="button" className="admin-cancel-btn" disabled={savingDocument} onClick={()=>setDocumentModal(null)}>{t('إلغاء','Cancel')}</button><button className="admin-primary-btn" type="submit" disabled={savingDocument}>{savingDocument?t('جارٍ الإنشاء…','Creating…'):t('تأكيد الإنشاء','Confirm')}</button></div></form></div>}
      {inventoryProduct&&<div className="admin-modal-backdrop" data-admin-modal="inventory" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget){nextSeq('inventory');setInventoryProduct(null);}}}><section className="admin-staff-modal b2b-modal" role="dialog" aria-modal="true" aria-label={t('سجل حركة المخزون','Inventory history')} tabIndex={-1}><div className="admin-modal-head"><div><span className="admin-modal-kicker">{t('سجل حركة المخزون','INVENTORY HISTORY')}</span><h2>{inventoryProduct.name_ar} · {inventoryProduct.sku}</h2><p>{t('سجل افتتاح المخزون والتعديلات مع المرجع والتوقيت.','Opening and adjustment movements with reference and timestamp.')}</p></div><button type="button" className="admin-icon-btn" aria-label={t('إغلاق','Close')} onClick={()=>{nextSeq('inventory');setInventoryProduct(null);}}><X size={17}/></button></div>{inventoryLoading?<div className="directory-loading" role="status" aria-live="polite">{t('جارٍ تحميل سجل المخزون…','Loading inventory history…')}</div>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th scope="col">{t('نوع الحركة','Movement')}</th><th scope="col">{t('التغير','Delta')}</th><th scope="col">{t('المرجع','Reference')}</th><th scope="col">{t('ملاحظات','Notes')}</th><th scope="col">{t('التاريخ','Date')}</th></tr></thead><tbody>{inventoryRows.map(m=><tr key={m.id}><td>{m.movement_type}</td><td>{number(m.quantity_delta)}</td><td>{m.reference}</td><td>{m.notes}</td><td>{new Date(m.created_at).toLocaleString(en?'en-US':'ar-SA')}</td></tr>)}{!inventoryRows.length&&<tr><td colSpan={5} className="admin-empty-cell">{t('لا توجد حركات مخزون مسجلة.','No inventory movements recorded.')}</td></tr>}</tbody></table></div>}<div className="admin-modal-actions"><button type="button" className="admin-primary-btn" onClick={()=>{nextSeq('inventory');setInventoryProduct(null);}}>{t('إغلاق','Close')}</button></div></section></div>}
      {paymentInvoice&&<div className="admin-modal-backdrop" data-admin-modal="payment" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!savingPayment)setPaymentInvoice(null);}}><form className="admin-staff-modal b2b-modal" role="dialog" aria-modal="true" aria-label={t('تسجيل دفعة فاتورة','Record invoice payment')} tabIndex={-1} onSubmit={recordInvoicePayment}><div className="admin-modal-head"><div><span className="admin-modal-kicker">{t('تحصيل الفواتير','INVOICE COLLECTION')}</span><h2>{paymentInvoice.invoice_no}</h2><p>{paymentInvoice.buyer_name} · {t('الرصيد المتبقي','Balance due')}: {number(paymentInvoice.balance_due)} {paymentInvoice.currency}</p></div><button type="button" className="admin-icon-btn" aria-label={t('إغلاق','Close')} disabled={savingPayment} onClick={()=>setPaymentInvoice(null)}><X size={17}/></button></div><div className="admin-staff-form-grid"><label>{t('قيمة الدفعة','Payment amount')}<input required type="number" min="0.01" max={paymentInvoice.balance_due} step="0.01" value={paymentAmount} onChange={e=>setPaymentAmount(e.target.value)}/></label><label>{t('ملاحظة / مرجع التحصيل','Payment note / reference')}<input value={paymentNote} onChange={e=>setPaymentNote(e.target.value)}/></label></div><div className="admin-modal-actions"><button type="button" className="admin-cancel-btn" disabled={savingPayment} onClick={()=>setPaymentInvoice(null)}>{t('إلغاء','Cancel')}</button><button className="admin-primary-btn" type="submit" disabled={savingPayment}>{savingPayment?t('جارٍ التسجيل…','Recording…'):t('تسجيل الدفعة','Record payment')}</button></div></form></div>}
      {catalogModal&&<div className="admin-modal-backdrop" data-admin-modal="catalog" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!savingCatalog)setCatalogModal(false);}}><form className="admin-staff-modal catalog-modal" role="dialog" aria-modal="true" aria-label={editingCatalogId?t('تعديل عنصر الكتالوج','Edit catalog item'):t('إضافة عنصر كتالوج','Add catalog item')} tabIndex={-1} onSubmit={saveCatalogItem}><div className="admin-modal-head"><div><span className="admin-modal-kicker">{t('المحتوى والخدمات','CONTENT & SERVICES')}</span><h2>{editingCatalogId?t('تعديل عنصر الكتالوج','Edit catalog item'):t('إضافة عنصر جديد','Add catalog item')}</h2><p>{t('إدارة بيانات العرض والأسعار وحالة النشر. كل تعديل يسجل في سجل الإدارة.','Manage listing, prices and publishing. Every change is audited.')}</p></div><button type="button" className="admin-icon-btn" aria-label={t('إغلاق','Close')} disabled={savingCatalog} onClick={()=>setCatalogModal(false)}><X size={17}/></button></div><div className="admin-staff-form-grid"><label>{t('الاسم بالعربية','Arabic title')}<input required value={catalogForm.title} onChange={e=>setCatalogForm(v=>({...v,title:e.target.value}))}/></label><label>{t('الاسم بالإنجليزية','English title')}<input value={catalogForm.nameEn} onChange={e=>setCatalogForm(v=>({...v,nameEn:e.target.value}))}/></label><label>{t('نوع العنصر','Item type')}<select value={catalogForm.itemType} onChange={e=>setCatalogForm(v=>({...v,itemType:e.target.value,fulfillmentMode:e.target.value==='service'?'onsite':(e.target.value==='digital_feature'||e.target.value==='game'?'digital':'shipping')}))}><option value="product">{t('منتج','Product')}</option><option value="service">{t('خدمة','Service')}</option><option value="digital_feature">{t('ميزة رقمية','Digital feature')}</option><option value="game">{t('لعبة','Game')}</option></select></label><label>{t('التصنيف البرمجي','Category key')}<input value={catalogForm.category} onChange={e=>setCatalogForm(v=>({...v,category:e.target.value}))} placeholder="toys"/></label><label>{t('اسم التصنيف','Category label')}<input value={catalogForm.categoryLabel} onChange={e=>setCatalogForm(v=>({...v,categoryLabel:e.target.value}))}/></label><label>{t('الدولة (ALL أو SA أو EG)','Country code')}<input value={catalogForm.country} onChange={e=>setCatalogForm(v=>({...v,country:e.target.value.toUpperCase()}))}/></label><label>{t('المدينة','City')}<input value={catalogForm.city} onChange={e=>setCatalogForm(v=>({...v,city:e.target.value}))}/></label><label>{t('السعر بالجنيه المصري','Price in EGP')}<input type="number" min="0" step="0.01" value={catalogForm.priceEgp} onChange={e=>setCatalogForm(v=>({...v,priceEgp:e.target.value}))}/></label><label>{t('السعر بالريال السعودي','Price in SAR')}<input type="number" min="0" step="0.01" value={catalogForm.priceSar} onChange={e=>setCatalogForm(v=>({...v,priceSar:e.target.value}))}/></label><label>{t('رمز / Emoji','Emoji')}<input value={catalogForm.emoji} onChange={e=>setCatalogForm(v=>({...v,emoji:e.target.value}))}/></label>{catalogForm.itemType==='service'&&<><label>{t('مدة الخدمة بالدقائق','Service duration (minutes)')}<input type="number" min="1" max="10080" value={catalogForm.durationMinutes} onChange={e=>setCatalogForm(v=>({...v,durationMinutes:e.target.value}))} placeholder="60"/></label><label className="catalog-check"><input type="checkbox" checked={catalogForm.bookingRequired} onChange={e=>setCatalogForm(v=>({...v,bookingRequired:e.target.checked}))}/>{t('تتطلب حجز موعد','Appointment booking required')}</label><label>{t('طريقة تقديم الخدمة','Service delivery')}<select value={catalogForm.fulfillmentMode} onChange={e=>setCatalogForm(v=>({...v,fulfillmentMode:e.target.value}))}><option value="online">{t('عن بُعد / أونلاين','Online')}</option><option value="onsite">{t('في مقر مقدم الخدمة','At provider location')}</option><option value="at_home">{t('في منزل العميل','At customer home')}</option><option value="digital">{t('تسليم رقمي','Digital delivery')}</option></select></label><label>{t('مقدم الخدمة','Service provider')}<input value={catalogForm.providerName} onChange={e=>setCatalogForm(v=>({...v,providerName:e.target.value}))}/></label></>}{catalogForm.itemType==='product'&&<label>{t('طريقة الاستلام','Fulfillment')}<select value={catalogForm.fulfillmentMode} onChange={e=>setCatalogForm(v=>({...v,fulfillmentMode:e.target.value}))}><option value="shipping">{t('شحن وتوصيل','Shipping')}</option><option value="pickup">{t('استلام من الموقع','Pickup')}</option></select></label>}<label>{t('مدة صلاحية العرض بالأيام','Listing validity (days)')}<input type="number" min="1" max="3650" value={catalogForm.validityDays} onChange={e=>setCatalogForm(v=>({...v,validityDays:e.target.value}))} placeholder={t('بدون تاريخ انتهاء','No expiry')}/></label><label>{t('بداية العرض','Listing starts at')}<input type="datetime-local" value={catalogForm.listingStartsAt} onChange={e=>setCatalogForm(v=>({...v,listingStartsAt:e.target.value}))}/></label><label>{t('نهاية العرض','Listing ends at')}<input type="datetime-local" value={catalogForm.listingEndsAt} onChange={e=>setCatalogForm(v=>({...v,listingEndsAt:e.target.value}))}/></label><label>{t('العلامة التجارية','Brand')}<input maxLength={120} value={catalogForm.brand} onChange={e=>setCatalogForm(v=>({...v,brand:e.target.value}))}/></label><label>{t('العمر المناسب','Suitable age')}<input maxLength={80} value={catalogForm.ageRange} onChange={e=>setCatalogForm(v=>({...v,ageRange:e.target.value}))} placeholder={t('مثال: من 3 إلى 6 سنوات','e.g. 3–6 years')}/></label><label className="catalog-description">{t('الوصف','Description')}<textarea rows={3} value={catalogForm.description} onChange={e=>setCatalogForm(v=>({...v,description:e.target.value}))}/></label><label className="catalog-description">{t('صور المنتج الفعلية — رابط HTTPS لكل صورة في سطر','Exact product photo URLs — one HTTPS URL per line')}<textarea rows={4} maxLength={16384} value={catalogForm.galleryImages} onChange={e=>setCatalogForm(v=>({...v,galleryImages:e.target.value}))} placeholder={'https://...\nhttps://...'}/><small>{t('حتى 8 صور. لا تستخدم صورًا توضيحية على أنها صور المنتج.','Up to 8 images. Do not present illustrative photos as actual product photos.')}</small></label><label className="catalog-description">{t('الألوان والمقاسات والخيارات — سطر لكل اختيار','Colors, sizes and variants — one per line')}<textarea rows={3} value={catalogForm.variants} onChange={e=>setCatalogForm(v=>({...v,variants:e.target.value}))}/></label><label className="catalog-description">{t('المواصفات بالعربية — سطر لكل مواصفة','Arabic specifications — one per line')}<textarea rows={3} value={catalogForm.specificationsAr} onChange={e=>setCatalogForm(v=>({...v,specificationsAr:e.target.value}))}/></label><label className="catalog-description">{t('المواصفات بالإنجليزية — سطر لكل مواصفة','English specifications — one per line')}<textarea rows={3} value={catalogForm.specificationsEn} onChange={e=>setCatalogForm(v=>({...v,specificationsEn:e.target.value}))}/></label><label className="catalog-check"><input type="checkbox" checked={catalogForm.isSponsored} onChange={e=>setCatalogForm(v=>({...v,isSponsored:e.target.checked}))}/>{t('محتوى مميز / برعاية','Sponsored listing')}</label><label className="catalog-check"><input type="checkbox" checked={catalogForm.isActive} onChange={e=>setCatalogForm(v=>({...v,isActive:e.target.checked}))}/>{t('مفعل في النظام','Active in system')}</label><label className="catalog-check"><input type="checkbox" checked={catalogForm.marketplaceVisible} onChange={e=>setCatalogForm(v=>({...v,marketplaceVisible:e.target.checked}))}/>{t('إظهار في المتجر / Marketplace','Show in marketplace')}</label></div><div className="admin-modal-actions"><button type="button" className="admin-cancel-btn" disabled={savingCatalog} onClick={()=>setCatalogModal(false)}>{t('إلغاء','Cancel')}</button><button className="admin-primary-btn" type="submit" disabled={savingCatalog}>{savingCatalog?t('جارٍ الحفظ…','Saving…'):t('حفظ العنصر','Save item')}</button></div></form></div>}
      {toast&&<div className="admin-toast" role={/^(تعذر|لا يمكن|شرائح|اختر|فشل|Could not|Invalid|Select a|A product needs)/.test(toast)?'alert':'status'} aria-live={/^(تعذر|لا يمكن|شرائح|اختر|فشل|Could not|Invalid|Select a|A product needs)/.test(toast)?'assertive':'polite'}>{/^(تعذر|لا يمكن|شرائح|اختر|فشل|Could not|Invalid|Select a|A product needs)/.test(toast)?<X size={17}/>:<CheckCircle2 size={17}/>}{toast}</div>}
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import {
  FamilySpaceState,
  ChildProfile,
  RoutineTask,
  CalendarEvent,
  WishItem,
  FamilyMember,
  MediaContentItem,
  CommercialCatalogItem,
  convertCatalogPrice,
  formatCurrency,
  getCountryMetadata,
  getDefaultCityForCountry,
  getSuggestedCurrencyForCountry,
  locText,
  CHILD_COLOR_PALETTE_ORDER,
  CHILD_VISUAL_IDENTITY_THEMES,
  resolveChildColorTheme,
} from '../../domain/familySpaceCore';
import { AVATAR_ACCESSORY_THEMES } from '../../domain/assetManifest3D';
import { getProductUnsplashImageUrl } from '../../domain/cardBackgrounds';
import { SoftFilledIcon, UnifiedBadge } from '../DesignSystem';
import { PageId } from '../../context/FamilyAppContext';
import { ThreeDIcon, ThreeDIconId } from '../ThreeDVisuals';
import { AiModelId } from '../AiAssistantSection';

export interface FamilyAppModalsProps {
  state: FamilySpaceState;
  todayISO: string;
  todayFormattedCombined: string;
  cartItemCount: number;
  // 1. Child Modal
  childModalOpen: boolean;
  editingChild: ChildProfile | null;
  childPhotoDraft: string | undefined;
  childUse3DAvatarDraft: boolean;
  onCloseChildModal: () => void;
  onSaveChild: (e: React.FormEvent<HTMLFormElement>) => void;
  onChildPhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onToggleChildUse3DAvatar: (use3D: boolean) => void;
  // 2. Delete Child Confirm Modal
  childToDelete: ChildProfile | null | undefined;
  childDeleteSummary: {
    relatedTasks: number;
    relatedEvents: number;
    relatedWishes: number;
    total: number;
  } | null;
  onCancelDeleteChild: () => void;
  onConfirmDeleteChild: () => void;
  // 3. Routine Task Modal
  taskModalOpen: boolean;
  editingTask: RoutineTask | null;
  onCloseTaskModal: () => void;
  onSaveTask: (e: React.FormEvent<HTMLFormElement>) => void;
  // 4. Calendar Event Modal
  eventModalOpen: boolean;
  editingEvent: CalendarEvent | null;
  onCloseEventModal: () => void;
  onSaveEvent: (e: React.FormEvent<HTMLFormElement>) => void;
  // 5. Wish Modal
  wishModalOpen: boolean;
  editingWish: WishItem | null;
  onCloseWishModal: () => void;
  onSaveWish: (e: React.FormEvent<HTMLFormElement>) => void;
  // 6. Family Member Modal
  personModalOpen: boolean;
  onClosePersonModal: () => void;
  onSavePerson: (e: React.FormEvent<HTMLFormElement>) => void;
  // 7. Granular Permissions Modal
  permModalMember: FamilyMember | null;
  onClosePermModal: () => void;
  onSaveMemberPermissions: (e: React.FormEvent<HTMLFormElement>) => void;
  // 8. Master Control Slide Bar & Quick Controls Drawer
  roleModalOpen: boolean;
  onCloseRoleModal: () => void;
  onOpenOnboardingFromDrawer: () => void;
  onOpenCartFromDrawer: () => void;
  onOpenWishesFromDrawer?: () => void;
  onToggleLanguageFromDrawer?: () => void;
  onNavigateFromDrawer?: (page: PageId) => void;
  onOpenStoreCategoryFromDrawer?: (categoryId: string) => void;
  onSelectAiSubActionFromDrawer?: (action: { modelId?: AiModelId; openHistory?: boolean }) => void;
  onReplaySplashFromDrawer?: () => void;
  activePage?: PageId;
  onEnableHighContrast: () => void;
  onToggleDarkMode: () => void;
  bedtimeMode?: boolean;
  onToggleBedtimeMode?: () => void;
  // 9. Media Reader Modal
  activeMediaModal: MediaContentItem | null;
  onCloseMediaModal: () => void;
  // 10. Commercial Item Detail Modal
  activeCommercialModal: CommercialCatalogItem | null;
  selectedModalVariant: string;
  onSelectModalVariant: (variant: string) => void;
  onCloseCommercialModal: () => void;
  onAddToCart: (item: CommercialCatalogItem, variant?: string) => void;
  onBookService: (item: CommercialCatalogItem) => void;
  onQuickAddWish: (name: string, priceEGP: number, priceSAR: number, emoji: string) => void;
  // 11. Confirm Reset Modal
  confirmResetModal: boolean;
  onCloseConfirmResetModal: () => void;
  onResetAllData: () => void;
}

export const FamilyAppModals: React.FC<FamilyAppModalsProps> = ({
  state,
  todayISO,
  todayFormattedCombined,
  cartItemCount,
  childModalOpen,
  editingChild,
  childPhotoDraft,
  childUse3DAvatarDraft,
  onCloseChildModal,
  onSaveChild,
  onChildPhotoUpload,
  onToggleChildUse3DAvatar,
  childToDelete,
  childDeleteSummary,
  onCancelDeleteChild,
  onConfirmDeleteChild,
  taskModalOpen,
  editingTask,
  onCloseTaskModal,
  onSaveTask,
  eventModalOpen,
  editingEvent,
  onCloseEventModal,
  onSaveEvent,
  wishModalOpen,
  editingWish,
  onCloseWishModal,
  onSaveWish,
  personModalOpen,
  onClosePersonModal,
  onSavePerson,
  permModalMember,
  onClosePermModal,
  onSaveMemberPermissions,
  roleModalOpen,
  onCloseRoleModal,
  onOpenOnboardingFromDrawer,
  onOpenCartFromDrawer,
  onOpenWishesFromDrawer,
  onToggleLanguageFromDrawer,
  onNavigateFromDrawer,
  onOpenStoreCategoryFromDrawer,
  onSelectAiSubActionFromDrawer,
  onReplaySplashFromDrawer,
  activePage = 'home',
  onEnableHighContrast,
  onToggleDarkMode,
  bedtimeMode = false,
  onToggleBedtimeMode,
  activeMediaModal,
  onCloseMediaModal,
  activeCommercialModal,
  selectedModalVariant,
  onSelectModalVariant,
  onCloseCommercialModal,
  onAddToCart,
  onBookService,
  onQuickAddWish,
  confirmResetModal,
  onCloseConfirmResetModal,
  onResetAllData,
}) => {
  const lang = state.language;
  const isEn = lang === 'en';
  const [expandedAccordionId, setExpandedAccordionId] = useState<string>('home');
  const [quickControlsAccordionOpen, setQuickControlsAccordionOpen] = useState<boolean>(false);
  const [navigationSearch, setNavigationSearch] = useState<string>('');
  const [activeCommercialPhotoIndex, setActiveCommercialPhotoIndex] = useState(0);
  useEffect(() => {
    setActiveCommercialPhotoIndex(0);
  }, [activeCommercialModal?.id]);
  const activeParentProfile = state.parentAccounts[state.activeParentAccount];
  const drawerCountry = activeParentProfile?.country || state.country;
  const drawerCity = activeParentProfile?.city || state.city || getDefaultCityForCountry(drawerCountry);
  const drawerCountryMeta = getCountryMetadata(drawerCountry);
  const commercialPhotos = activeCommercialModal
    ? [...(activeCommercialModal.galleryImages || []), activeCommercialModal.imageUrl || '']
        .filter((url, index, all) => Boolean(url) && all.indexOf(url) === index)
        .slice(0, 8)
    : [];
  const hasExactCommercialPhotos = commercialPhotos.length > 0;
  const activeCommercialPhoto = hasExactCommercialPhotos
    ? commercialPhotos[Math.min(activeCommercialPhotoIndex, commercialPhotos.length - 1)]
    : activeCommercialModal
      ? getProductUnsplashImageUrl(activeCommercialModal.category, activeCommercialModal.id)
      : '';

  return (
    <>
      {/* 1. Add / Edit Child Modal (With 3D Avatar Theme + Real Photo Preservation) */}
      {childModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseChildModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="childModalTitle"
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between">
              <h2 id="childModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                {editingChild
                  ? `تعديل ملف ${editingChild.name}`
                  : 'إضافة ملف طفل جديد (هوية 3D أو صورة حقيقية)'}
              </h2>
              <button
                type="button"
                onClick={onCloseChildModal}
                aria-label="إغلاق النافذة"
                className="px-3 py-1 rounded-lg bg-[var(--color-control-muted)] text-sm font-bold text-[var(--color-text)]"
              >
                ×
              </button>
            </div>

            <form onSubmit={onSaveChild} className="space-y-3">
              <div>
                <label htmlFor="kidNameInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  اسم الطفل *
                </label>
                <input
                  id="kidNameInput"
                  name="name"
                  required
                  maxLength={80}
                  defaultValue={editingChild?.name || ''}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="kidGenderInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    النوع واللون المميز
                  </label>
                  <select
                    id="kidGenderInput"
                    name="gender"
                    defaultValue={editingChild?.gender || 'boy'}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    <option value="boy">ولد — أكوا</option>
                    <option value="girl">بنت — روز</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="kidBirthInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    تاريخ الميلاد
                  </label>
                  <input
                    id="kidBirthInput"
                    name="birth"
                    type="date"
                    max={todayISO}
                    defaultValue={editingChild?.birth || ''}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
              </div>

              {/* 3D Avatar Personality Theme & Real Photo Upload */}
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-control-muted)] p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-[var(--color-text)] flex items-center gap-1.5">
                  <SoftFilledIcon id="children" size={16} />
                  <span>الهوية البصرية للطفل (شخصية ثلاثية الأبعاد 3D أو صورة حقيقية محفوظة)</span>
                </div>

                <div>
                  <label htmlFor="kidAvatarThemeInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    سمة الشخصية ثلاثية الأبعاد (3D Character Theme)
                  </label>
                  <select
                    id="kidAvatarThemeInput"
                    name="avatarTheme"
                    defaultValue={editingChild?.avatarTheme || 'astronaut'}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)]"
                  >
                    {AVATAR_ACCESSORY_THEMES.map((th) => (
                      <option key={th.id} value={th.id}>
                        {th.labelAr} ({th.labelEn})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="kidColorThemeInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    {isEn ? 'Child Dedicated Color Theme' : 'اللون المخصص لهوية الطفل'}
                  </label>
                  <select
                    id="kidColorThemeInput"
                    name="colorTheme"
                    defaultValue={
                      editingChild
                        ? resolveChildColorTheme(editingChild, state.kids)
                        : ''
                    }
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)]"
                  >
                    <option value="">
                      {isEn
                        ? 'Automatic (distinct from siblings)'
                        : 'تلقائي (لون مميز غير مكرر بين الإخوة)'}
                    </option>
                    {CHILD_COLOR_PALETTE_ORDER.map((colorId) => {
                      const spec = CHILD_VISUAL_IDENTITY_THEMES[colorId];
                      return (
                        <option key={colorId} value={colorId}>
                          {isEn ? `${spec.labelEn}` : `${spec.labelAr} (${spec.labelEn})`}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-semibold cursor-pointer text-[var(--color-text)]">
                    رفع صورة حقيقية للطفل (تُحفظ محليًا)
                    <input
                      type="file"
                      accept="image/*"
                      onChange={onChildPhotoUpload}
                      className="sr-only"
                    />
                  </label>

                  {childPhotoDraft && (
                    <label className="flex items-center gap-1.5 text-xs cursor-pointer text-[var(--color-text)]">
                      <input
                        type="checkbox"
                        checked={!childUse3DAvatarDraft}
                        onChange={(e) => onToggleChildUse3DAvatar(!e.target.checked)}
                        className="accent-[var(--color-accent)]"
                      />
                      <span>عرض الصورة الحقيقية المرفوعة بدلًا من المجسم 3D</span>
                    </label>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="kidInterestsInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  الاهتمامات والأنشطة المفضلة
                </label>
                <input
                  id="kidInterestsInput"
                  name="interests"
                  maxLength={240}
                  defaultValue={editingChild?.interests || ''}
                  placeholder="مثلاً: المكعبات، الرسم، القصص، السباحة"
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="kidHeightInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    الطول التقريبي (سم)
                  </label>
                  <input
                    id="kidHeightInput"
                    name="growthHeightCm"
                    type="number"
                    min={30}
                    max={180}
                    defaultValue={editingChild?.growthHeightCm || ''}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="kidWeightInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    الوزن التقريبي (كجم)
                  </label>
                  <input
                    id="kidWeightInput"
                    name="growthWeightKg"
                    type="number"
                    step="0.1"
                    min={1}
                    max={80}
                    defaultValue={editingChild?.growthWeightKg || ''}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[var(--color-control-muted)] p-3 space-y-2">
                <div className="text-xs font-bold text-[var(--color-text)] flex items-center gap-1.5">
                  <SoftFilledIcon id="shield" size={16} />
                  <span>بيانات صحية وتطعيمات (خاصة بالوالدين افتراضيًا)</span>
                </div>
                <div>
                  <label htmlFor="kidVaccinationInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    ملاحظات التطعيمات
                  </label>
                  <input
                    id="kidVaccinationInput"
                    name="vaccinationsNote"
                    maxLength={200}
                    defaultValue={editingChild?.vaccinationsNote || ''}
                    placeholder="مثلاً: مكتمل حتى عمر 3 سنوات"
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="kidHealthInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    ملاحظات صحية أو حساسية
                  </label>
                  <input
                    id="kidHealthInput"
                    name="healthNotePrivate"
                    maxLength={240}
                    defaultValue={editingChild?.healthNotePrivate || ''}
                    placeholder="مثلاً: حساسية الألبان أو المكسرات (أو لا يوجد)"
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseChildModal}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                >
                  حفظ الملف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Delete Child Confirmation Modal (Cascade Warning) */}
      {childToDelete && childDeleteSummary && (
        <div className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delChildTitle"
            className="w-full max-w-md rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <h2 id="delChildTitle" className="text-lg font-bold text-[var(--color-text)]">
              تأكيد حذف ملف {childToDelete.name}؟
            </h2>
            <p className="text-sm text-[var(--color-muted)] leading-relaxed">
              {childDeleteSummary.total > 0
                ? `سيتم أيضًا حذف ${childDeleteSummary.relatedTasks} مهمة روتين و${childDeleteSummary.relatedEvents} موعد تقويم و${childDeleteSummary.relatedWishes} أمنية مرتبطة بهذا الطفل لمنع بقاء بيانات يتيمة.`
                : 'لا توجد عناصر مرتبطة بهذا الملف. هل تريد المتابعة في الحذف؟'}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCancelDeleteChild}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={onConfirmDeleteChild}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-red-600 text-white"
              >
                نعم، احذف الملف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Add / Edit Routine Task Modal */}
      {taskModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseTaskModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="taskModalTitle"
            className="w-full max-w-md rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between">
              <h2 id="taskModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                {editingTask ? 'تعديل مهمة الروتين' : 'إضافة مهمة للروتين'}
              </h2>
              <button
                type="button"
                onClick={onCloseTaskModal}
                aria-label="إغلاق"
                className="px-3 py-1 rounded-lg bg-[var(--color-control-muted)] text-sm font-bold text-[var(--color-text)]"
              >
                ×
              </button>
            </div>

            <form onSubmit={onSaveTask} className="space-y-3">
              <div>
                <label htmlFor="taskNameInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  اسم المهمة *
                </label>
                <input
                  id="taskNameInput"
                  name="name"
                  required
                  maxLength={120}
                  defaultValue={editingTask?.name || ''}
                  placeholder="مثلاً: قراءة قصة قبل النوم"
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="taskTimeInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    الوقت
                  </label>
                  <input
                    id="taskTimeInput"
                    name="time"
                    maxLength={40}
                    defaultValue={editingTask?.time || ''}
                    placeholder="مثلاً 07:30 م"
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="taskCadenceInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    الدورية
                  </label>
                  <select
                    id="taskCadenceInput"
                    name="cadence"
                    defaultValue={editingTask?.cadence || 'daily'}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    <option value="daily">يومي (اليوم)</option>
                    <option value="weekly">أسبوعي (الأسبوع)</option>
                    <option value="monthly">شهري (الشهر)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="taskKidInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  تخصيص المهمة
                </label>
                <select
                  id="taskKidInput"
                  name="kidId"
                  defaultValue={editingTask?.kidId ? String(editingTask.kidId) : ''}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                >
                  <option value="">مهمة أسرية مشتركة</option>
                  {state.kids.map((k) => (
                    <option key={k.id} value={String(k.id)}>
                      {k.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="taskCategoryInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    التصنيف
                  </label>
                  <select
                    id="taskCategoryInput"
                    name="category"
                    defaultValue={editingTask?.category || 'روتين يومي'}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    <option value="روتين يومي">روتين يومي</option>
                    <option value="روتين عام">روتين عام</option>
                    <option value="الأكل والتغذية">الأكل والتغذية</option>
                    <option value="أكل وشرب">أكل وشرب</option>
                    <option value="النوم والراحة">النوم والراحة</option>
                    <option value="نوم">نوم</option>
                    <option value="التعليم والتعلم">التعليم والتعلم</option>
                    <option value="لعب وتعلم">لعب وتعلم</option>
                    <option value="الرياضة والحركة">الرياضة والحركة</option>
                    <option value="الصحة والمتابعة">الصحة والمتابعة</option>
                    <option value="صحة">صحة</option>
                    <option value="الصلاة والقيم">الصلاة والقيم</option>
                    <option value="مواعيد وأنشطة">مواعيد وأنشطة</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="taskOwnerInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    المسؤول
                  </label>
                  <select
                    id="taskOwnerInput"
                    name="owner"
                    defaultValue={editingTask?.owner || 'مشترك'}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    <option value="مشترك">مشترك</option>
                    <option value="الأم">الأم</option>
                    <option value="الأب">الأب</option>
                    <option value="مقدم رعاية">مقدم رعاية</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="taskDayOfWeekInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    يوم الأسبوع (للمهام الأسبوعية)
                  </label>
                  <select
                    id="taskDayOfWeekInput"
                    name="dayOfWeek"
                    defaultValue={
                      editingTask?.dayOfWeek !== undefined
                        ? String(editingTask.dayOfWeek)
                        : String(new Date().getDay())
                    }
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    <option value="0">الأحد</option>
                    <option value="1">الإثنين</option>
                    <option value="2">الثلاثاء</option>
                    <option value="3">الأربعاء</option>
                    <option value="4">الخميس</option>
                    <option value="5">الجمعة</option>
                    <option value="6">السبت</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="taskDayOfMonthInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    يوم الشهر (للمهام الشهرية ١–٣١)
                  </label>
                  <input
                    id="taskDayOfMonthInput"
                    name="dayOfMonth"
                    type="number"
                    min={1}
                    max={31}
                    defaultValue={editingTask?.dayOfMonth ?? new Date().getDate()}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseTaskModal}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                >
                  حفظ المهمة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Add / Edit Calendar Event Modal */}
      {eventModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseEventModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="eventModalTitle"
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between">
              <h2 id="eventModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                {editingEvent ? 'تعديل الحدث' : 'إضافة حدث للتقويم الأسري'}
              </h2>
              <button
                type="button"
                onClick={onCloseEventModal}
                aria-label="إغلاق"
                className="px-3 py-1 rounded-lg bg-[var(--color-control-muted)] text-sm font-bold text-[var(--color-text)]"
              >
                ×
              </button>
            </div>

            <form onSubmit={onSaveEvent} className="space-y-3">
              <div>
                <label htmlFor="eventTitleInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  اسم الحدث *
                </label>
                <input
                  id="eventTitleInput"
                  name="title"
                  required
                  maxLength={120}
                  defaultValue={editingEvent?.title || ''}
                  placeholder="مثلاً: موعد تطعيم أو تمرين سباحة"
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="eventDateInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    التاريخ *
                  </label>
                  <input
                    id="eventDateInput"
                    name="date"
                    type="date"
                    required
                    defaultValue={editingEvent?.date || todayISO}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="eventTimeInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    الوقت (اختياري)
                  </label>
                  <input
                    id="eventTimeInput"
                    name="time"
                    type="time"
                    defaultValue={editingEvent?.time || ''}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="eventTypeInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    نوع الحدث
                  </label>
                  <select
                    id="eventTypeInput"
                    name="type"
                    defaultValue={editingEvent?.type || 'موعد عائلي'}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    {[
                      'موعد عائلي',
                      'موعد طبي',
                      'تطعيم',
                      'حضانة / مدرسة',
                      'نشاط',
                      'عيد ميلاد',
                      'أخرى',
                    ].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="eventChildInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    مرتبط بمين؟
                  </label>
                  <select
                    id="eventChildInput"
                    name="childId"
                    defaultValue={editingEvent?.childId ? String(editingEvent.childId) : ''}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    <option value="">الأسرة كلها</option>
                    {state.kids.map((k) => (
                      <option key={k.id} value={String(k.id)}>
                        {k.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="eventRepeatInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  التكرار
                </label>
                <select
                  id="eventRepeatInput"
                  name="repeat"
                  defaultValue={editingEvent?.repeat || 'none'}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                >
                  <option value="none">بدون تكرار</option>
                  <option value="weekly">أسبوعيًا (تسجيل وصفي فقط)</option>
                  <option value="monthly">شهريًا (تسجيل وصفي فقط)</option>
                  <option value="yearly">سنويًا (تسجيل وصفي فقط)</option>
                </select>
              </div>

              <div>
                <label htmlFor="eventNoteInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  ملاحظات / نص التذكير
                </label>
                <textarea
                  id="eventNoteInput"
                  name="note"
                  maxLength={500}
                  defaultValue={editingEvent?.note || ''}
                  placeholder="مثلاً: إحضار كارت التطعيمات"
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] p-3 text-sm min-h-[70px] text-[var(--color-text)]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseEventModal}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                >
                  حفظ الحدث
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Add / Edit Wish Modal */}
      {wishModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseWishModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="wishModalTitle"
            className="w-full max-w-md rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between">
              <h2 id="wishModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                {editingWish ? 'تعديل الأمنية' : 'إضافة أمنية أو هدف للطفل'}
              </h2>
              <button
                type="button"
                onClick={onCloseWishModal}
                aria-label="إغلاق"
                className="px-3 py-1 rounded-lg bg-[var(--color-control-muted)] text-sm font-bold text-[var(--color-text)]"
              >
                ×
              </button>
            </div>

            <form onSubmit={onSaveWish} className="space-y-3">
              <div>
                <label htmlFor="wishNameInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  اسم الأمنية أو الهدية *
                </label>
                <input
                  id="wishNameInput"
                  name="name"
                  required
                  maxLength={120}
                  defaultValue={editingWish?.name || ''}
                  placeholder="مثلاً: دراجة توازن أو رحلة عائلية"
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wishKidSelect" className="block text-xs text-[var(--color-muted)] mb-1">
                    الطفل *
                  </label>
                  <select
                    id="wishKidSelect"
                    name="kid"
                    defaultValue={editingWish?.kid || state.kids[0]?.id}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    {state.kids.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="wishPriceInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    السعر التقريبي ({state.currency})
                  </label>
                  <input
                    id="wishPriceInput"
                    name="price"
                    type="number"
                    min={0}
                    defaultValue={editingWish?.price ?? 250}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wishProgressInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    نسبة الادخار / الإنجاز (0–100%)
                  </label>
                  <input
                    id="wishProgressInput"
                    name="progress"
                    type="number"
                    min={0}
                    max={100}
                    defaultValue={editingWish?.progress ?? 40}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="wishGoalTypeInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    نوع الهدف
                  </label>
                  <input
                    id="wishGoalTypeInput"
                    name="goalType"
                    defaultValue={editingWish?.goalType || 'هدية / ادخار عائلي'}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseWishModal}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                >
                  حفظ الأمنية
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Add Family Member Modal */}
      {personModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClosePersonModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="personModalTitle"
            className="w-full max-w-md rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between">
              <h2 id="personModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                إضافة فرد لمساحة العائلة
              </h2>
              <button
                type="button"
                onClick={onClosePersonModal}
                aria-label="إغلاق"
                className="px-3 py-1 rounded-lg bg-[var(--color-control-muted)] text-sm font-bold text-[var(--color-text)]"
              >
                ×
              </button>
            </div>

            <form onSubmit={onSavePerson} className="space-y-3">
              <div>
                <label htmlFor="personNameInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  الاسم *
                </label>
                <input
                  id="personNameInput"
                  name="name"
                  required
                  maxLength={80}
                  placeholder="مثلاً: خالتو سلمى أو جدو محمود"
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </div>

              <div>
                <label htmlFor="personRoleSelect" className="block text-xs text-[var(--color-muted)] mb-1">
                  صلة القرابة
                </label>
                <select
                  id="personRoleSelect"
                  name="role"
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                >
                  <option>الأب</option>
                  <option>الأم</option>
                  <option>جدة الأم</option>
                  <option>جد الأم</option>
                  <option>جدة الأب</option>
                  <option>جد الأب</option>
                  <option>عم/خال</option>
                  <option>عمة/خالة</option>
                  <option>مشرفة حضانة</option>
                  <option>معلمة مدرسة</option>
                  <option>مربية أطفال</option>
                </select>
              </div>

              <div>
                <label htmlFor="personSideSelect" className="block text-xs text-[var(--color-muted)] mb-1">
                  جهة العائلة
                </label>
                <select
                  id="personSideSelect"
                  name="side"
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                >
                  <option>الأسرة الأساسية</option>
                  <option>عيلة الأم</option>
                  <option>عيلة الأب</option>
                  <option>الحضانة والمدرسة</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClosePersonModal}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                >
                  إضافة الفرد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Granular Permissions Modal (Expanded 12 Permissions) */}
      {permModalMember && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClosePermModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="permModalTitle"
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between">
              <h2 id="permModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                صلاحيات الاطلاع والرعاية لـ {permModalMember.name}
              </h2>
              <button
                type="button"
                onClick={onClosePermModal}
                aria-label="إغلاق"
                className="px-3 py-1 rounded-lg bg-[var(--color-control-muted)] text-sm font-bold text-[var(--color-text)]"
              >
                ×
              </button>
            </div>

            <form onSubmit={onSaveMemberPermissions} className="space-y-3">
              <p className="text-xs text-[var(--color-muted)]">
                مبدأ الصلاحيات الأقل (Least Privilege): كل فئة أدناه مستقلة، والفئات الصحية والصور الخاصة مغلقة افتراضيًا.
              </p>

              <div className="divide-y divide-[var(--color-border)] text-sm">
                {[
                  {
                    key: 'profile',
                    label: 'الملف الأساسي للطفل (الاسم والعمر التقريبي)',
                    checked: permModalMember.permissions?.profile ?? true,
                    sensitive: false,
                  },
                  {
                    key: 'routine',
                    label: 'عرض وتحديث مهام الروتين اليومي',
                    checked: permModalMember.permissions?.routine ?? true,
                    sensitive: false,
                  },
                  {
                    key: 'calendar',
                    label: 'المناسبات والمواعيد المشتركة',
                    checked: permModalMember.permissions?.calendar ?? permModalMember.events,
                    sensitive: false,
                  },
                  {
                    key: 'receiveReminders',
                    label: 'استقبال التذكيرات اليومية للمهام',
                    checked: permModalMember.permissions?.receiveReminders ?? true,
                    sensitive: false,
                  },
                  {
                    key: 'submitCareUpdates',
                    label: 'إرسال ملاحظات الرعاية أو تقارير الحضانة/المدرسة',
                    checked: permModalMember.permissions?.submitCareUpdates ?? false,
                    sensitive: false,
                  },
                  {
                    key: 'emergencyAccess',
                    label: 'الوصول لبيانات الطوارئ وأرقام التواصل السريع',
                    checked: permModalMember.permissions?.emergencyAccess ?? false,
                    sensitive: false,
                  },
                  {
                    key: 'viewEducational',
                    label: 'الاطلاع على المحتوى التربوي والأنشطة المقترحة',
                    checked: permModalMember.permissions?.viewEducational ?? true,
                    sensitive: false,
                  },
                  {
                    key: 'uploadReports',
                    label: 'رفع صور الأنشطة المدرسية والتقارير بإذن الوالدين',
                    checked: permModalMember.permissions?.uploadReports ?? false,
                    sensitive: false,
                  },
                  {
                    key: 'wishes',
                    label: 'قائمة الأمنيات والهدايا',
                    checked: permModalMember.permissions?.wishes ?? permModalMember.wishes,
                    sensitive: false,
                  },
                  {
                    key: 'growth',
                    label: 'سجل النمو والقياسات',
                    checked: permModalMember.permissions?.growth ?? false,
                    sensitive: false,
                  },
                  {
                    key: 'health',
                    label: 'السجلات الصحية والتطعيمات (بيانات شديدة الحساسية)',
                    checked: permModalMember.permissions?.health ?? false,
                    sensitive: true,
                  },
                  {
                    key: 'privatePhotos',
                    label: 'الصور والملاحظات الخاصة (مغلقة افتراضيًا)',
                    checked: permModalMember.permissions?.privatePhotos ?? false,
                    sensitive: true,
                  },
                ].map((item) => (
                  <label key={item.key} className="py-2 flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-xs font-semibold text-[var(--color-text)]">{item.label}</span>
                    <input
                      type="checkbox"
                      name={item.key}
                      defaultChecked={item.sensitive && state.disputeFreezeActive ? false : item.checked}
                      disabled={item.sensitive && state.disputeFreezeActive}
                      className="w-4 h-4 accent-[var(--color-accent)]"
                    />
                  </label>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClosePermModal}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                >
                  حفظ الصلاحيات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. Master Control Slide Bar with Expandable Accordion Sub-Menus (Adaptive RTL/LTR) */}
      {roleModalOpen && (
        <div
          id="master-control-slidebar-backdrop"
          data-testid="master-control-slidebar-backdrop"
          dir={isEn ? 'ltr' : 'rtl'}
          className={`fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-stretch ${isEn ? 'justify-start' : 'justify-start'} drawer-backdrop`}
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseRoleModal();
          }}
        >
          <aside
            id="master-control-slidebar"
            data-testid="master-control-slidebar"
            role="dialog"
            aria-modal="true"
            aria-labelledby="roleModalTitle"
            className={`drawer-panel w-[min(86vw,360px)] max-w-[360px] h-[100dvh] overflow-y-auto overscroll-contain bg-[var(--color-surface)] dark:bg-[#0B131A] border-e border-[var(--color-border)] dark:border-[#1E3646] px-3 pt-safe pb-safe space-y-3 shadow-2xl flex flex-col justify-between ${isEn ? 'drawer-enter-ltr' : 'drawer-enter-rtl'}`}
          >
            <div className="space-y-4">
              {/* Premium brand panel: identity, family location and one-tap language */}
              <section className="drawer-brand-panel relative overflow-hidden rounded-[22px] p-3 text-white">
                <div className="drawer-brand-orb drawer-brand-orb-one" aria-hidden="true" />
                <div className="drawer-brand-orb drawer-brand-orb-two" aria-hidden="true" />
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="drawer-brand-mark w-12 h-12 rounded-2xl flex items-center justify-center shrink-0">
                      <ThreeDIcon id="home" size={25} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold tracking-wide text-white/75">
                        {isEn ? 'YOUR FAMILY, IN ONE SPACE' : 'مساحتكم العائلية'}
                      </div>
                      <h2 id="roleModalTitle" className="text-lg font-black leading-tight text-white mt-0.5">
                        {isEn ? 'Nekbaar' : 'نكبر'}
                      </h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onCloseRoleModal}
                    aria-label={isEn ? 'Close navigation' : 'إغلاق القائمة'}
                    className="drawer-brand-close min-w-[42px] min-h-[42px] rounded-xl flex items-center justify-center text-xl font-bold shrink-0"
                  >
                    ×
                  </button>
                </div>
                <div className="relative z-10 mt-3 grid grid-cols-[1fr_auto] gap-1.5 items-center">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateFromDrawer?.('settings');
                      onCloseRoleModal();
                      window.setTimeout(() => document.getElementById('family-places-settings')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
                    }}
                    className="drawer-brand-location min-h-[48px] min-w-0 rounded-2xl px-3 py-2 flex items-center gap-2.5 text-start"
                    aria-label={isEn ? 'Change country and city' : 'تغيير الدولة والمدينة'}
                  >
                    <span className="text-xl shrink-0" aria-hidden="true">{drawerCountryMeta.flag}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] font-bold text-white/70">{isEn ? 'YOUR LOCATION' : 'موقع حسابك'}</span>
                      <span className="block text-[13px] font-extrabold text-white truncate">
                        {locText(drawerCity, lang)}
                        <span className="font-medium text-white/75"> · {isEn ? drawerCountryMeta.nameEn : drawerCountryMeta.nameAr}</span>
                      </span>
                    </span>
                    <span className="text-white/75 text-sm shrink-0">{isEn ? 'Edit' : 'تعديل'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleLanguageFromDrawer?.()}
                    className="drawer-brand-language min-h-[48px] min-w-[58px] rounded-2xl px-2.5 flex flex-col items-center justify-center gap-0.5"
                    aria-label={isEn ? 'Switch interface to Arabic' : 'تغيير لغة الواجهة إلى الإنجليزية'}
                  >
                    <span className="text-base" aria-hidden="true">🌐</span>
                    <span className="text-[11px] font-black">{isEn ? 'عربي' : 'EN'}</span>
                  </button>
                </div>
                <div className="relative z-10 mt-1.5 flex items-center justify-between text-[10px] font-semibold text-white/75">
                  <span>{isEn ? 'One place for everyday family life' : 'كل تفاصيل الأسرة في مكان واحد'}</span>
                  <span dir="ltr" className="tabular-nums">{getSuggestedCurrencyForCountry(drawerCountry)}</span>
                </div>
              </section>

              {/* MASTER QUICK TOGGLES ACCORDION (Sidebar Top): Language Switcher, Eye-Comfort Dark/Light, Cart, Wishlist & Parent Profiles */}
              <div
                id="slidebar-master-quick-toggles"
                data-testid="slidebar-master-quick-toggles"
                className="rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/50 dark:bg-[#101D26] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setQuickControlsAccordionOpen((prev) => !prev)}
                  aria-expanded={quickControlsAccordionOpen}
                  className="w-full min-h-[48px] p-3.5 flex items-center justify-between gap-2 text-start cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] active:scale-95 transition-all duration-300 ease-in-out"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-teal-500/15 text-[#0d9488] dark:text-[#2DD4BF] flex items-center justify-center text-xs font-black shrink-0">
                      ⚡
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] leading-snug">
                      {isEn ? 'Quick Settings' : 'إعدادات سريعة'}
                    </span>
                  </div>
                  <span className="w-8 h-8 rounded-lg bg-[var(--color-surface)] dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] text-[var(--color-text)] dark:text-[#F8FAFC] flex items-center justify-center text-xs font-black shrink-0">
                    {quickControlsAccordionOpen ? '⌄' : '›'}
                  </span>
                </button>

                {quickControlsAccordionOpen && (
                  <div className="px-2.5 pb-2.5 pt-1 border-t border-[var(--color-border)]/60 dark:border-[#1E3646] space-y-1.5 animate-tab-enter">
                    {/* Row 1: Instant Language Switcher + Eye-Comfort Dark/Light Mode Switch */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        id="slidebar-language-toggle-btn"
                        type="button"
                        onClick={() => {
                          if (onToggleLanguageFromDrawer) {
                            onToggleLanguageFromDrawer();
                          }
                        }}
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#142430] hover:border-[#0d9488] text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] flex flex-wrap items-center justify-between gap-1.5 cursor-pointer transition-all"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span>🌐</span>
                          <span>{isEn ? 'Language' : 'اللغة'}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#0d9488]/15 text-[#0d9488] dark:text-[#2DD4BF] text-[10px] font-black">
                          {isEn ? 'عربي' : 'EN'}
                        </span>
                      </button>

                      <button
                        id="slidebar-dark-mode-toggle-btn"
                        type="button"
                        onClick={onToggleDarkMode}
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-teal-400/50 bg-teal-50/80 dark:bg-[#142430] text-teal-950 dark:text-[#A5F3FC] text-xs font-extrabold flex flex-wrap items-center justify-between gap-1.5 cursor-pointer transition-all"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span>{state.darkMode ? '☀️' : '🌙'}</span>
                          <span>{isEn ? 'Eye Comfort' : 'راحة العين'}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#0d9488] text-white text-[9.5px] font-black shrink-0">
                          {state.darkMode ? (isEn ? 'Dark' : 'ليلي') : isEn ? 'Light' : 'نهاري'}
                        </span>
                      </button>
                    </div>

                    {/* Row 2: Direct Links for Shopping Cart (hidden in Community & Account) & Wishlist */}
                    <div className="grid grid-cols-2 gap-1.5">
                      {activePage !== 'community' &&
                        activePage !== 'settings' &&
                        activePage !== 'family' && (
                          <button
                            id="slidebar-cart-link-btn"
                            type="button"
                            onClick={onOpenCartFromDrawer}
                            className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#142430] hover:border-[#0d9488] text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] flex flex-wrap items-center justify-between gap-1.5 cursor-pointer transition-all"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <span>🛒</span>
                              <span>{isEn ? 'Cart' : 'السلة'}</span>
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#FF8C61] text-white text-[10px] font-black tabular-nums">
                              {cartItemCount}
                            </span>
                          </button>
                        )}

                      <button
                        id="slidebar-wishlist-link-btn"
                        type="button"
                        onClick={() => {
                          if (onOpenWishesFromDrawer) {
                            onOpenWishesFromDrawer();
                          } else if (onNavigateFromDrawer) {
                            onNavigateFromDrawer('wishes');
                            onCloseRoleModal();
                          }
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#142430] hover:border-[#FF8C61] text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] flex flex-wrap items-center justify-between gap-1.5 cursor-pointer transition-all ${
                          activePage === 'community' ||
                          activePage === 'settings' ||
                          activePage === 'family'
                            ? 'col-span-2'
                            : ''
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span>🧡</span>
                          <span>{isEn ? 'Wishlist' : 'قائمة الأمنيات'}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-black tabular-nums">
                          {state.wishes.length}
                        </span>
                      </button>
                    </div>

                    {/* Compact bedtime toggle only; account setup lives in the account settings flow. */}
                    {onToggleBedtimeMode && (
                      <button
                        id="drawer-bedtime-mode-btn"
                        type="button"
                        onClick={onToggleBedtimeMode}
                        aria-pressed={bedtimeMode}
                        className="w-full min-h-[36px] px-2.5 py-1 rounded-xl border border-amber-300/80 dark:border-amber-500/40 bg-amber-50/80 dark:bg-[#142430] text-amber-950 dark:text-amber-200 font-extrabold text-[11px] inline-flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true">🕯️</span><span>{isEn ? 'Bedtime Filter' : 'هدوء المساء'}</span></span>
                        <span className="text-[10px] font-black">{bedtimeMode ? (isEn ? 'ON' : 'مفعّل') : isEn ? 'OFF' : 'إيقاف'}</span>
                      </button>
                    )}


                  </div>
                )}
              </div>

              {/* 12 EXPANDABLE ACCORDION SUB-MENUS IN NATURAL EGYPTIAN ARABIC & STRICT PRIORITY ORDER */}
              <div
                id="slidebar-expandable-accordions"
                data-testid="slidebar-expandable-accordions"
                className="space-y-1.5"
              >
                <div className="px-1 text-xs font-black text-[var(--color-muted)] dark:text-[#94A3B8] uppercase tracking-wider">
                  {isEn ? 'Explore Family Space' : 'استكشف مساحة الأسرة'}
                </div>

                <label className="drawer-search flex items-center gap-2.5 min-h-[48px] px-3.5 rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/65 dark:bg-[#101D26] focus-within:border-[#0d9488] focus-within:ring-2 focus-within:ring-[#0d9488]/10">
                  <SoftFilledIcon id="search" size={17} />
                  <input
                    type="search"
                    value={navigationSearch}
                    onChange={(e) => setNavigationSearch(e.target.value)}
                    placeholder={isEn ? 'Find a section or feature…' : 'ابحث عن قسم أو ميزة…'}
                    aria-label={isEn ? 'Search app sections' : 'البحث في أقسام التطبيق'}
                    className="min-w-0 flex-1 bg-transparent border-0 outline-none text-sm font-semibold text-[var(--color-text)] placeholder:text-[var(--color-muted)]"
                  />
                  {navigationSearch && (
                    <button
                      type="button"
                      onClick={() => setNavigationSearch('')}
                      aria-label={isEn ? 'Clear search' : 'مسح البحث'}
                      className="min-w-[32px] min-h-[32px] rounded-full bg-[var(--color-surface)] dark:bg-[#142430] text-[var(--color-muted)] flex items-center justify-center"
                    >
                      ×
                    </button>
                  )}
                </label>

                {(() => {
                  const masterAccordionSections: Array<{
                    id: string;
                    pageId: PageId;
                    iconId: ThreeDIconId;
                    titleAr: string;
                    titleEn: string;
                    badgeAr?: string;
                    badgeEn?: string;
                    subItems: Array<{
                      id: string;
                      labelAr: string;
                      labelEn: string;
                      icon: string;
                      onSelect: () => void;
                    }>;
                  }> = [
                    {
                      id: 'home',
                      pageId: 'home',
                      iconId: 'home',
                      titleAr: 'الرئيسية',
                      titleEn: 'Home',
                      badgeAr: 'الرئيسية',
                      badgeEn: 'Overview',
                      subItems: [
                        {
                          id: 'home-prod',
                          labelAr: 'لوحة الأسرة الرئيسية',
                          labelEn: 'Family Dashboard',
                          icon: '🏡',
                          onSelect: () => {
                            onNavigateFromDrawer?.('home');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'home-promos',
                          labelAr: 'العروض والمحتوى المميز',
                          labelEn: 'Featured Content & Offers',
                          icon: '🔥',
                          onSelect: () => {
                            onNavigateFromDrawer?.('home');
                            onCloseRoleModal();
                            window.setTimeout(() => {
                              document
                                .getElementById('home-promotional-showcase')
                                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }, 180);
                          },
                        },
                        {
                          id: 'home-welcome-splash',
                          labelAr: 'إعادة عرض شاشة الترحيب',
                          labelEn: 'Replay Welcome Screen',
                          icon: '✨',
                          onSelect: () => {
                            onCloseRoleModal();
                            onReplaySplashFromDrawer?.();
                          },
                        },
                      ],
                    },
                    {
                      id: 'assistant',
                      pageId: 'assistant',
                      iconId: 'assistant',
                      titleAr: 'المساعد الذكي',
                      titleEn: 'AI Assistant',
                      badgeAr: '3 موديلات',
                      badgeEn: '3 Models',
                      subItems: [
                        {
                          id: 'ai-history',
                          labelAr: 'سجل المحادثات السابقة',
                          labelEn: 'Saved Conversation History',
                          icon: '🗂️',
                          onSelect: () => {
                            onSelectAiSubActionFromDrawer?.({ openHistory: true });
                            onNavigateFromDrawer?.('assistant');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'ai-consultant',
                          labelAr: 'استشارات تربوية وأفكار عملية',
                          labelEn: 'Parenting Guidance',
                          icon: '🧠',
                          onSelect: () => {
                            onSelectAiSubActionFromDrawer?.({
                              modelId: 'consultant',
                              openHistory: false,
                            });
                            onNavigateFromDrawer?.('assistant');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'ai-planner',
                          labelAr: 'تنظيم اليوم والتغذية',
                          labelEn: 'Daily Planning & Nutrition',
                          icon: '📅',
                          onSelect: () => {
                            onSelectAiSubActionFromDrawer?.({
                              modelId: 'planner',
                              openHistory: false,
                            });
                            onNavigateFromDrawer?.('assistant');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'ai-behavior',
                          labelAr: 'فهم السلوك والتعامل معه',
                          labelEn: 'Understanding Behaviour',
                          icon: '💛',
                          onSelect: () => {
                            onSelectAiSubActionFromDrawer?.({
                              modelId: 'behavior',
                              openHistory: false,
                            });
                            onNavigateFromDrawer?.('assistant');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'children',
                      pageId: 'children',
                      iconId: 'children',
                      titleAr: 'الأطفال والنمو',
                      titleEn: 'Children & Growth',
                      badgeAr: `${state.kids.length} أطفال`,
                      badgeEn: `${state.kids.length} Kids`,
                      subItems: [
                        {
                          id: 'kids-profiles',
                          labelAr: 'الملفات الشخصية والهوية 3D',
                          labelEn: '3D Profiles & Avatars',
                          icon: '👶',
                          onSelect: () => {
                            onNavigateFromDrawer?.('children');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'kids-growth',
                          labelAr: 'قياسات النمو والطول والوزن',
                          labelEn: 'Growth, Height & Weight Charts',
                          icon: '📏',
                          onSelect: () => {
                            onNavigateFromDrawer?.('children');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'kids-health-vaccines',
                          labelAr: 'السجل الصحي والتطعيمات',
                          labelEn: 'Health Log & Vaccinations',
                          icon: '💉',
                          onSelect: () => {
                            onNavigateFromDrawer?.('children');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'routine',
                      pageId: 'routine',
                      iconId: 'routine',
                      titleAr: 'الروتين والمهام',
                      titleEn: 'Routines & Tasks',
                      badgeAr: `${state.tasks.filter((tItem) => tItem.done).length}/${state.tasks.length}`,
                      badgeEn: `${state.tasks.filter((tItem) => tItem.done).length}/${state.tasks.length}`,
                      subItems: [
                        {
                          id: 'routine-daily-weekly',
                          labelAr: 'المهام اليومية والأسبوعية',
                          labelEn: 'Daily & Weekly Tasks',
                          icon: '✅',
                          onSelect: () => {
                            onNavigateFromDrawer?.('routine');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'routine-healthy-lunchbox',
                          labelAr: 'أكلات صحية ولانش بوكس',
                          labelEn: 'Healthy Meals & Lunchbox',
                          icon: '🍱',
                          onSelect: () => {
                            onNavigateFromDrawer?.('routine');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'routine-play-sleep',
                          labelAr: 'وقت اللعب والنوم الهادئ',
                          labelEn: 'Playtime & Calm Sleep Routine',
                          icon: '🌙',
                          onSelect: () => {
                            onNavigateFromDrawer?.('routine');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'services',
                      pageId: 'services',
                      iconId: 'services',
                      titleAr: 'المتجر والخدمات',
                      titleEn: 'Store & Services',
                      badgeAr: '٦ أقسام',
                      badgeEn: '6 Categories',
                      subItems: [
                        {
                          id: 'store-montessori',
                          labelAr: 'ألعاب مونتيسوري وتنمية إدراك',
                          labelEn: 'Montessori & Cognitive Toys',
                          icon: '🧸',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('toys');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'store-baby-essentials',
                          labelAr: 'ملابس ومستلزمات الرضع',
                          labelEn: 'Baby Gear & Essentials',
                          icon: '🍼',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('essentials');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'store-shoes-apparel',
                          labelAr: 'أحذية وإكسسوارات وأزياء قطنية',
                          labelEn: 'Shoes, Accessories & Cotton Apparel',
                          icon: '👟',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('clothing');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'store-nurseries-schools',
                          labelAr: 'دليل الحضانات والمدارس',
                          labelEn: 'Nurseries & Schools Directory',
                          icon: '🏫',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('nursery');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'store-courses-centers',
                          labelAr: 'مراكز كورسات وأنشطة تفاعلية',
                          labelEn: 'Interactive Courses & Activity Centers',
                          icon: '🎨',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('courses');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'store-online-platforms',
                          labelAr: 'منصات ودروس أونلاين وقصص',
                          labelEn: 'Online Learning Platforms & Books',
                          icon: '💻',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('books');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'store-live-tracking',
                          labelAr: 'متابعة حالة الطلب',
                          labelEn: 'Order Status & Tracking',
                          icon: '🛵',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('live_tracking');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'calendar',
                      pageId: 'calendar',
                      iconId: 'calendar',
                      titleAr: 'التقويم والمواعيد',
                      titleEn: 'Calendar & Appointments',
                      badgeAr: `${state.events.length} مواعيد`,
                      badgeEn: `${state.events.length} Events`,
                      subItems: [
                        {
                          id: 'cal-shared',
                          labelAr: 'التقويم المشترك ميلادي وهجري',
                          labelEn: 'Shared Gregorian & Hijri Calendar',
                          icon: '📅',
                          onSelect: () => {
                            onNavigateFromDrawer?.('calendar');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'cal-medical',
                          labelAr: 'المواعيد الطبية والتطعيمات',
                          labelEn: 'Medical & Vaccine Appointments',
                          icon: '🩺',
                          onSelect: () => {
                            onNavigateFromDrawer?.('calendar');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'cal-family-events',
                          labelAr: 'الأحداث والمناسبات العائلية',
                          labelEn: 'Family Occasions & Memories',
                          icon: '🎉',
                          onSelect: () => {
                            onNavigateFromDrawer?.('calendar');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'medical',
                      pageId: 'medical',
                      iconId: 'health',
                      titleAr: 'الصحة والرعاية الطبية',
                      titleEn: 'Health & Medical Care',
                      badgeAr: 'دليل الرعاية',
                      badgeEn: 'Care Directory',
                      subItems: [
                        {
                          id: 'med-book-doc',
                          labelAr: 'استكشف أطباء الأطفال والعيادات',
                          labelEn: 'Explore Pediatricians & Clinics',
                          icon: '👨‍⚕️',
                          onSelect: () => {
                            onNavigateFromDrawer?.('medical');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'med-clinics',
                          labelAr: 'تخصصات الأطفال والتغذية والتخاطب',
                          labelEn: 'Pediatric Specialties, Nutrition & Speech',
                          icon: '🏥',
                          onSelect: () => {
                            onNavigateFromDrawer?.('medical');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'med-instant-consult',
                          labelAr: 'معلومات وإرشادات لصحة الطفل',
                          labelEn: 'Child Health Guides',
                          icon: '⚡',
                          onSelect: () => {
                            onNavigateFromDrawer?.('medical');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'media',
                      pageId: 'media',
                      iconId: 'video',
                      titleAr: 'المحتوى والفيديو',
                      titleEn: 'Media & Learning',
                      badgeAr: '9:16 ريلز',
                      badgeEn: '9:16 Reels',
                      subItems: [
                        {
                          id: 'media-guided-videos',
                          labelAr: 'فيديوهات إرشادية للأم والأب',
                          labelEn: 'Guided Parenting Videos',
                          icon: '🎬',
                          onSelect: () => {
                            onNavigateFromDrawer?.('media');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'media-short-reels',
                          labelAr: 'ريلز قصيرة سريعة (٦٠ ثانية)',
                          labelEn: 'Short 60s Parenting Reels',
                          icon: '📱',
                          onSelect: () => {
                            onNavigateFromDrawer?.('media');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'media-podcast',
                          labelAr: 'بودكاست عائلي وقصص صوتية',
                          labelEn: 'Family Podcast & Audio Stories',
                          icon: '🎧',
                          onSelect: () => {
                            onNavigateFromDrawer?.('media');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'community',
                      pageId: 'community',
                      iconId: 'community',
                      titleAr: 'مجتمع الأهل',
                      titleEn: 'Parent Community',
                      badgeAr: 'تواصل وتبادل',
                      badgeEn: 'Connect & Share',
                      subItems: [
                        {
                          id: 'comm-open-chat',
                          labelAr: 'موضوعات ونقاشات الأهل',
                          labelEn: 'Open Parents Discussions',
                          icon: '💬',
                          onSelect: () => {
                            onNavigateFromDrawer?.('community');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'comm-tips',
                          labelAr: 'نصائح وتجارب الأهل الحقيقية',
                          labelEn: 'Real Parent Tips & Experiences',
                          icon: '🌟',
                          onSelect: () => {
                            onNavigateFromDrawer?.('community');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'comm-safe',
                          labelAr: 'مساحة تواصل للأهل',
                          labelEn: 'Parent Community Space',
                          icon: '🛡️',
                          onSelect: () => {
                            onNavigateFromDrawer?.('community');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'chat',
                      pageId: 'chat',
                      iconId: 'messages',
                      titleAr: 'الرسائل والمحادثات',
                      titleEn: 'Messages',
                      badgeAr: 'داخلي',
                      badgeEn: 'Private',
                      subItems: [
                        {
                          id: 'chat-parents-caregivers',
                          labelAr: 'المحادثات الداخلية بين الوالدين ومقدمي الرعاية',
                          labelEn: 'Family & Caregiver Messages',
                          icon: '👨‍👩‍👧‍👦',
                          onSelect: () => {
                            onNavigateFromDrawer?.('chat');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'chat-pediatric-consult',
                          labelAr: 'رسائل واستشارات أطباء الأطفال',
                          labelEn: 'Pediatrician Direct Consultations',
                          icon: '🩺',
                          onSelect: () => {
                            onNavigateFromDrawer?.('chat');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'chat-family-notes',
                          labelAr: 'الملاحظات والتنبيهات العائلية السريعة',
                          labelEn: 'Pinned Family Notes & Alerts',
                          icon: '📌',
                          onSelect: () => {
                            onNavigateFromDrawer?.('chat');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'family',
                      pageId: 'family',
                      iconId: 'family',
                      titleAr: 'الأسرة والصلاحيات',
                      titleEn: 'Family & Access',
                      badgeAr: `${state.family.length} أفراد`,
                      badgeEn: `${state.family.length} Members`,
                      subItems: [
                        {
                          id: 'fam-members',
                          labelAr: 'إدارة الأفراد ومقدمي الرعاية',
                          labelEn: 'Manage Family & Caregivers',
                          icon: '👥',
                          onSelect: () => {
                            onNavigateFromDrawer?.('family');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'fam-permissions',
                          labelAr: 'الصلاحيات المخصصة لكل طفل',
                          labelEn: 'Child-Scoped Granular Permissions',
                          icon: '🔐',
                          onSelect: () => {
                            onNavigateFromDrawer?.('family');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'fam-invitations',
                          labelAr: 'الدعوات ومشاركة الرعاية الآمنة',
                          labelEn: 'Invitations & Safe Care Sharing',
                          icon: '📩',
                          onSelect: () => {
                            onNavigateFromDrawer?.('family');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'settings',
                      pageId: 'settings',
                      iconId: 'settings',
                      titleAr: 'الإعدادات',
                      titleEn: 'Settings',
                      badgeAr: 'تحكم كامل',
                      badgeEn: 'Full Control',
                      subItems: [
                        {
                          id: 'set-themes',
                          labelAr: 'تخصيص السمات وراحة العين',
                          labelEn: 'Theme & Eye-Comfort Customization',
                          icon: '🎨',
                          onSelect: () => {
                            onNavigateFromDrawer?.('settings');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'set-lang-city',
                          labelAr: 'اللغة، الدولة والمدينة',
                          labelEn: 'Language, Country & City',
                          icon: '📍',
                          onSelect: () => {
                            onNavigateFromDrawer?.('settings');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'set-backup-drive',
                          labelAr: 'النسخ الاحتياطي JSON ومزامنة Drive',
                          labelEn: 'JSON Backup & Google Drive Sync',
                          icon: '☁️',
                          onSelect: () => {
                            onNavigateFromDrawer?.('settings');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'contact',
                      pageId: 'contact',
                      iconId: 'shield',
                      titleAr: 'المساعدة والتواصل',
                      titleEn: 'Help & Support',
                      badgeAr: 'الدعم',
                      badgeEn: 'Support',
                      subItems: [
                        {
                          id: 'contact-direct-page',
                          labelAr: 'نموذج التواصل المباشر والشكاوى والمقترحات',
                          labelEn: 'Direct Contact & Feedback Form',
                          icon: '✉️',
                          onSelect: () => {
                            onNavigateFromDrawer?.('contact');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'contact-whatsapp-hotline',
                          labelAr: 'قنوات التواصل والدعم',
                          labelEn: 'Contact & Support Channels',
                          icon: '📞',
                          onSelect: () => {
                            onNavigateFromDrawer?.('contact');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'contact-official-email',
                          labelAr: 'بيانات التواصل والدعم',
                          labelEn: 'Contact & Support Details',
                          icon: '🌐',
                          onSelect: () => {
                            onNavigateFromDrawer?.('contact');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                  ];

                  const query = navigationSearch.trim().toLocaleLowerCase();
                  const visibleSections = masterAccordionSections
                    .map((sec) => {
                      const groupMatches = !query || `${sec.titleAr} ${sec.titleEn}`.toLocaleLowerCase().includes(query);
                      const matchingSubItems = !query || groupMatches
                        ? sec.subItems
                        : sec.subItems.filter((sub) =>
                            `${sub.labelAr} ${sub.labelEn}`.toLocaleLowerCase().includes(query)
                          );
                      return { ...sec, subItems: matchingSubItems, matchesSearch: groupMatches || matchingSubItems.length > 0 };
                    })
                    .filter((sec) => !query || sec.matchesSearch);

                  return visibleSections.map((sec) => {
                    const isExpanded = Boolean(query) || expandedAccordionId === sec.id;
                    const isPageActive = activePage === sec.pageId;
                    return (
                      <div
                        key={sec.id}
                        data-testid={`slidebar-accordion-${sec.id}`}
                        className={`drawer-nav-group rounded-2xl border transition-all overflow-hidden ${
                          isPageActive
                            ? 'border-[#0d9488] bg-teal-50/40 dark:bg-[#142430]'
                            : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 p-2.5 sm:p-3">
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedAccordionId((prev) => (prev === sec.id ? '' : sec.id));
                            }}
                            aria-expanded={isExpanded}
                            className="flex-1 min-w-0 min-h-[48px] flex items-center gap-3 text-start cursor-pointer"
                          >
                            <span className="w-10 h-10 rounded-2xl bg-[var(--color-control-muted)] dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] flex items-center justify-center shrink-0">
                              <ThreeDIcon id={sec.iconId} size={17} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="drawer-section-title text-sm font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] truncate">
                                {isEn ? sec.titleEn : sec.titleAr}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            {sec.badgeAr && (
                              <span className="px-2.5 py-1 rounded-full bg-teal-500/12 text-[#0d9488] dark:text-[#2DD4BF] text-xs font-black">
                                {isEn ? sec.badgeEn : sec.badgeAr}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAccordionId((prev) => (prev === sec.id ? '' : sec.id))
                              }
                              aria-label={isExpanded ? 'Collapse' : 'Expand'}
                              className="w-7 h-7 rounded-lg bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] flex items-center justify-center text-xs font-black transition-transform cursor-pointer"
                            >
                              <span>{isExpanded ? '⌄' : '›'}</span>
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="px-2.5 pb-2.5 pt-1 border-t border-[var(--color-border)]/60 dark:border-[#1E3646] space-y-1 bg-[var(--color-control-muted)]/35 dark:bg-[#0B131A]/60 animate-tab-enter">
                            {sec.subItems.map((sub) => (
                              <button
                                key={sub.id}
                                data-testid={`slidebar-subitem-${sub.id}`}
                                type="button"
                                onClick={sub.onSelect}
                                className="drawer-subitem w-full min-h-[48px] px-3 py-2.5 rounded-xl text-start text-[13px] font-semibold text-[var(--color-text)] dark:text-[#E2E8F0] hover:bg-[#0d9488]/10 hover:text-[var(--color-role-text)] dark:hover:text-[#5EEAD4] transition-all flex items-center justify-between gap-2 cursor-pointer group"
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span className="text-sm leading-none shrink-0">{sub.icon}</span>
                                  <span className="truncate">
                                    {isEn ? sub.labelEn : sub.labelAr}
                                  </span>
                                </span>
                                <span className="text-[10px] opacity-60 group-hover:opacity-100 shrink-0">
                                  {isEn ? '→' : '←'}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>


            </div>
          </aside>
        </div>
      )}

      {/* 9. Media Reader / Video Details Modal */}
      {activeMediaModal && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMediaModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mediaReaderTitle"
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[20px] bg-[var(--color-surface)] p-6 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-[var(--color-muted)]">
                  {activeMediaModal.tags.join(' · ')} · مناسب لعمر{' '}
                  {activeMediaModal.ageStage === 'all' ? '0–8 سنوات' : `${activeMediaModal.ageStage} سنوات`}
                </div>
                <h2 id="mediaReaderTitle" className="text-xl font-bold text-[var(--color-text)] mt-1">
                  {lang === 'en' ? activeMediaModal.titleEn : activeMediaModal.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onCloseMediaModal}
                aria-label={lang === 'en' ? 'Close' : 'إغلاق'}
                className="w-8 h-8 rounded-xl bg-[var(--color-control-muted)] dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] text-lg font-black leading-none text-[var(--color-text)] flex items-center justify-center shrink-0 cursor-pointer"
              >
                ×
              </button>
            </div>

            {activeMediaModal.isSponsored && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                إفصاح إعلاني: {activeMediaModal.sponsorLabel || 'محتوى برعاية تجارية'}
              </div>
            )}

            <div className="space-y-3 text-sm text-[var(--color-text)] leading-relaxed">
              {activeMediaModal.body.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>

            <div className="pt-3 border-t border-[var(--color-border)] flex items-center justify-between">
              <span className="text-xs text-[var(--color-muted)]">
                {activeMediaModal.durationLabel} · تقييم {activeMediaModal.rating}/5
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 10. Rich 3D Product / Service Detail Modal */}
      {activeCommercialModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-overlay)] p-2.5 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseCommercialModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="commercialModalTitle"
            className="w-full max-w-5xl max-h-[94vh] overflow-y-auto rounded-[26px] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl dark:border-[#1E3646] dark:bg-[#101D26]"
          >
            <div className="grid lg:grid-cols-[1.04fr_.96fr]">
              <div className="space-y-3 bg-[#F4F7F7] p-3 sm:p-5 dark:bg-[#0B1820]">
                <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[20px] border border-slate-200/80 bg-white dark:border-[#1E3646] dark:bg-[#142430]">
                  {activeCommercialPhoto ? (
                    <img src={activeCommercialPhoto} alt={lang === 'en' ? activeCommercialModal.nameEn : activeCommercialModal.name} loading="lazy" decoding="async" className="h-full w-full object-contain p-3 sm:p-5" />
                  ) : (
                    <div className="text-7xl">{activeCommercialModal.emoji || '🧸'}</div>
                  )}
                  <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                    <span className="rounded-full border border-white/15 bg-slate-950/80 px-3 py-1.5 text-[10px] font-extrabold text-white">{activeCommercialModal.emoji} {locText(activeCommercialModal.categoryLabel, lang)}</span>
                    {Number(activeCommercialModal.rating) > 0 && (
                      <span className="rounded-full border border-white/15 bg-slate-950/80 px-3 py-1.5 text-[10px] font-extrabold text-amber-300">
                        {activeCommercialModal.isDemoData ? (lang === 'en' ? 'Illustrative rating' : 'تقييم توضيحي') : `★ ${activeCommercialModal.rating}${typeof activeCommercialModal.reviewCount === 'number' && activeCommercialModal.reviewCount > 0 ? ' (' + activeCommercialModal.reviewCount + ')' : ''}`}
                      </span>
                    )}
                  </div>
                  {commercialPhotos.length > 1 && (
                    <>
                      <button type="button" onClick={() => setActiveCommercialPhotoIndex((index) => (index - 1 + commercialPhotos.length) % commercialPhotos.length)} aria-label={lang === 'en' ? 'Previous photo' : 'الصورة السابقة'} className="absolute start-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-white/90 text-lg font-black text-slate-800 shadow-md">‹</button>
                      <button type="button" onClick={() => setActiveCommercialPhotoIndex((index) => (index + 1) % commercialPhotos.length)} aria-label={lang === 'en' ? 'Next photo' : 'الصورة التالية'} className="absolute end-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-white/90 text-lg font-black text-slate-800 shadow-md">›</button>
                      <span className="absolute bottom-3 end-3 rounded-full bg-slate-950/80 px-2.5 py-1 text-[10px] font-bold text-white">{activeCommercialPhotoIndex + 1} / {commercialPhotos.length}</span>
                    </>
                  )}
                </div>
                {commercialPhotos.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1" aria-label={isEn ? 'Product photos' : 'صور المنتج'}>
                    {commercialPhotos.map((photo, index) => (
                      <button key={photo} type="button" onClick={() => setActiveCommercialPhotoIndex(index)} aria-label={isEn ? 'Show photo ' + (index + 1) : 'عرض الصورة ' + (index + 1)} aria-pressed={activeCommercialPhotoIndex === index} className={'h-[62px] w-[62px] shrink-0 overflow-hidden rounded-xl border-2 bg-white transition-all dark:bg-[#142430] ' + (activeCommercialPhotoIndex === index ? 'border-teal-600 ring-2 ring-teal-500/20' : 'border-slate-200 dark:border-slate-700')}>
                        <img src={photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
                {activeCommercialModal.isDemoData ? (
                  <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-[10px] font-semibold leading-5 text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/20 dark:text-sky-200">
                    {isEn ? 'Preview gallery: illustrative category photos, not actual seller product photos.' : 'معرض معاينة: الصور توضيحية للقسم وليست صور المنتج الفعلية من البائع.'}
                  </div>
                ) : !hasExactCommercialPhotos ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[10px] font-semibold leading-5 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-200">
                    {isEn ? 'The seller has not uploaded exact product photos yet.' : 'البائع لم يرفع صور المنتج الفعلية بعد.'}
                  </div>
                ) : null}
              </div>

              <div className="flex min-w-0 flex-col p-4 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-teal-700 dark:text-teal-300">{locText(activeCommercialModal.categoryLabel, lang)} <span className="px-1 text-slate-300">/</span> {locText(activeCommercialModal.city, lang)}</div>
                    <h2 id="commercialModalTitle" className="mt-2 text-xl font-black leading-snug text-[var(--color-text)] sm:text-2xl">{lang === 'en' ? activeCommercialModal.nameEn : activeCommercialModal.name}</h2>
                    {activeCommercialModal.isDemoData && <span className="mt-2 inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-[9px] font-extrabold text-amber-900 dark:bg-[#3A2A17] dark:text-amber-200">{lang === 'en' ? 'Illustrative demo listing' : 'عرض تجريبي توضيحي'}</span>}
                    {activeCommercialModal.isSponsored && <span className="ms-2 mt-2 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-extrabold text-slate-700 dark:bg-slate-800 dark:text-slate-200">{lang === 'en' ? 'Paid promotion' : 'إعلان ممول'}</span>}
                    <p className="mt-2 text-[10px] leading-5 text-[var(--color-muted)]">{lang === 'en' ? 'Seller/provider information is shown as provided; check age, safety warnings and returns before ordering.' : 'معلومات البائع أو مقدم الخدمة معروضة كما قدمها؛ راجعوا العمر وتحذيرات السلامة والاسترجاع قبل الطلب.'}</p>
                  </div>
                  <button type="button" onClick={onCloseCommercialModal} aria-label={lang === 'en' ? 'Close' : 'إغلاق'} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-control-muted)] text-xl font-bold text-[var(--color-text)] transition hover:bg-slate-200 dark:hover:bg-slate-700">×</button>
                </div>

                <p className="mt-4 text-[13px] leading-7 text-[var(--color-muted)]">{lang === 'en' && activeCommercialModal.descriptionEn ? activeCommercialModal.descriptionEn : activeCommercialModal.description}</p>

                {activeCommercialModal.kind === 'service' && (
                  <div className="mt-4 rounded-2xl border border-teal-200/80 bg-teal-50/70 p-3.5 dark:border-[#1E3646] dark:bg-[#142430]">
                    <div className="mb-2 text-xs font-black text-teal-900 dark:text-[#A5F3FC]">{lang === 'en' ? 'Service details' : 'تفاصيل الخدمة'}</div>
                    <div className="flex flex-wrap gap-2 text-[10px] font-bold text-[var(--color-muted)]">
                      <span className="rounded-lg bg-white px-2.5 py-2 dark:bg-[#101D26]">⏱ {activeCommercialModal.serviceDurationMinutes ? `${activeCommercialModal.serviceDurationMinutes} ${lang === 'en' ? 'minutes' : 'دقيقة'}` : (lang === 'en' ? 'Duration by agreement' : 'المدة حسب الاتفاق')}</span>
                      {activeCommercialModal.bookingRequired && <span className="rounded-lg bg-white px-2.5 py-2 dark:bg-[#101D26]">📅 {lang === 'en' ? 'Appointment required' : 'يتطلب تحديد موعد'}</span>}
                      {activeCommercialModal.fulfillmentMode && <span className="rounded-lg bg-white px-2.5 py-2 dark:bg-[#101D26]">{activeCommercialModal.fulfillmentMode === 'online' ? (lang === 'en' ? 'Online' : 'عن بُعد') : activeCommercialModal.fulfillmentMode === 'at_home' ? (lang === 'en' ? 'At home' : 'في المنزل') : activeCommercialModal.fulfillmentMode === 'onsite' ? (lang === 'en' ? 'At provider location' : 'في مقر مقدم الخدمة') : activeCommercialModal.fulfillmentMode === 'digital' ? (lang === 'en' ? 'Digital service' : 'خدمة رقمية') : activeCommercialModal.fulfillmentMode === 'pickup' ? (lang === 'en' ? 'Pickup' : 'استلام') : (lang === 'en' ? 'Delivery' : 'توصيل')}</span>}
                    </div>
                    {(activeCommercialModal.providerName || activeCommercialModal.sellerName) && <p className="mt-2 text-[11px] text-[var(--color-muted)]"><strong>{lang === 'en' ? 'Provider: ' : 'مقدم الخدمة: '}</strong>{locText(activeCommercialModal.providerName || activeCommercialModal.sellerName || '', lang)}</p>}
                  </div>
                )}

                {activeCommercialModal.kind !== 'service' && (
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {activeCommercialModal.partnerBrand && <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-control-muted)] p-3"><div className="text-[9px] text-[var(--color-muted)]">{lang === 'en' ? 'Brand' : 'العلامة التجارية'}</div><div className="mt-1 break-words text-xs font-extrabold text-[var(--color-text)]">{activeCommercialModal.partnerBrand}</div></div>}
                    {(activeCommercialModal.ageRange || activeCommercialModal.ageStage) && <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-control-muted)] p-3"><div className="text-[9px] text-[var(--color-muted)]">{lang === 'en' ? 'Suitable age' : 'العمر المناسب'}</div><div className="mt-1 text-xs font-extrabold text-[var(--color-text)]">{activeCommercialModal.ageRange || (activeCommercialModal.ageStage === 'all' ? (lang === 'en' ? 'All ages' : 'كل الأعمار') : activeCommercialModal.ageStage?.replace('-', '–') + (lang === 'en' ? ' years' : ' سنوات'))}</div></div>}
                    {activeCommercialModal.deliveryEstimateAr && <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-control-muted)] p-3"><div className="text-[9px] text-[var(--color-muted)]">{lang === 'en' ? 'Delivery estimate' : 'موعد التوصيل'}</div><div className="mt-1 text-xs font-extrabold text-[var(--color-text)]">{lang === 'en' ? activeCommercialModal.deliveryEstimateEn || activeCommercialModal.deliveryEstimateAr : activeCommercialModal.deliveryEstimateAr}</div></div>}
                    {activeCommercialModal.fulfillmentMode && <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-control-muted)] p-3"><div className="text-[9px] text-[var(--color-muted)]">{lang === 'en' ? 'Fulfillment' : 'طريقة الاستلام'}</div><div className="mt-1 text-xs font-extrabold text-[var(--color-text)]">{activeCommercialModal.fulfillmentMode === 'pickup' ? (lang === 'en' ? 'Pickup' : 'استلام') : activeCommercialModal.fulfillmentMode === 'shipping' ? (lang === 'en' ? 'Shipping' : 'توصيل') : activeCommercialModal.fulfillmentMode === 'digital' ? (lang === 'en' ? 'Digital' : 'رقمي') : activeCommercialModal.fulfillmentMode === 'online' ? (lang === 'en' ? 'Online' : 'عن بُعد') : activeCommercialModal.fulfillmentMode === 'at_home' ? (lang === 'en' ? 'At home' : 'في المنزل') : (lang === 'en' ? 'At provider location' : 'في مقر مقدم الخدمة')}</div></div>}
                  </div>
                )}

                {activeCommercialModal.variants && activeCommercialModal.variants.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <label className="block text-xs font-extrabold text-[var(--color-text)]">{lang === 'en' ? 'Choose size or option' : 'اختر المقاس أو الباقة'}</label>
                    <div className="flex flex-wrap gap-2">
                      {activeCommercialModal.variants.map((variant) => (
                        <button key={variant} type="button" onClick={() => onSelectModalVariant(variant)} aria-pressed={selectedModalVariant === variant} className={'min-h-10 rounded-xl border px-3.5 py-2 text-[11px] font-bold transition ' + (selectedModalVariant === variant ? 'border-teal-600 bg-teal-50 text-teal-800 ring-2 ring-teal-500/15 dark:bg-teal-950/30 dark:text-teal-200' : 'border-[var(--color-border)] bg-[var(--color-control-bg)] text-[var(--color-text)] hover:border-teal-500')}>{locText(variant, lang)}</button>
                      ))}
                    </div>
                  </div>
                )}

                {activeCommercialModal.specificationsAr && activeCommercialModal.specificationsAr.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-control-muted)] p-3.5">
                    <div className="mb-2 text-xs font-black text-[var(--color-text)]">{lang === 'en' ? 'Seller-provided specifications' : 'المواصفات كما قدمها البائع'}</div>
                    <ul className="space-y-1.5 text-[11px] leading-5 text-[var(--color-muted)]">
                      {(lang === 'en' ? activeCommercialModal.specificationsEn || activeCommercialModal.specificationsAr : activeCommercialModal.specificationsAr).map((spec, index) => <li key={index} className="flex gap-2"><span className="text-teal-600">✓</span><span>{spec}</span></li>)}
                    </ul>
                  </div>
                )}

                <div className="mt-auto pt-5">
                  <div className="flex items-end justify-between gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-[#0B1820]">
                    <div><div className="text-[10px] font-semibold text-[var(--color-muted)]">{lang === 'en' ? 'Price' : 'السعر'}</div><div className="mt-1 text-2xl font-black tabular-nums text-[var(--color-text)]">{formatCurrency(convertCatalogPrice(activeCommercialModal.priceEGP, activeCommercialModal.priceSAR, state.currency), state.currency, state.language)}</div></div>
                    {(activeCommercialModal.providerName || activeCommercialModal.sellerName) && <div className="max-w-[48%] text-end text-[10px] leading-5 text-[var(--color-muted)]"><strong className="block text-[var(--color-text)]">{activeCommercialModal.kind === 'service' ? (lang === 'en' ? 'Provider' : 'مقدم الخدمة') : (lang === 'en' ? 'Seller' : 'البائع')}</strong>{locText(activeCommercialModal.providerName || activeCommercialModal.sellerName || '', lang)}</div>}
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
                    {activeCommercialModal.kind === 'service' ? (
                      <button type="button" onClick={() => { onBookService(activeCommercialModal); onCloseCommercialModal(); }} className="min-h-12 rounded-xl bg-teal-700 px-5 py-3 text-xs font-extrabold text-white transition hover:bg-teal-800">{lang === 'en' ? 'Book this service' : 'احجز الخدمة'}</button>
                    ) : (
                      <button type="button" onClick={() => { onAddToCart(activeCommercialModal, selectedModalVariant); onCloseCommercialModal(); }} className="min-h-12 rounded-xl bg-teal-700 px-5 py-3 text-xs font-extrabold text-white transition hover:bg-teal-800">{lang === 'en' ? 'Add to cart' : 'أضف إلى السلة'}</button>
                    )}
                    <button type="button" onClick={() => { onQuickAddWish(activeCommercialModal.name, activeCommercialModal.priceEGP, activeCommercialModal.priceSAR, activeCommercialModal.emoji); onCloseCommercialModal(); }} className="min-h-12 rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-4 py-3 text-xs font-bold text-[var(--color-text)] transition hover:border-teal-500">{lang === 'en' ? '♡ Save' : '♡ أضف للأمنيات'}</button>
                  </div>
                  <p className="mt-2 text-center text-[9px] leading-4 text-[var(--color-muted)]">{activeCommercialModal.isDemoData ? (lang === 'en' ? 'Demo listing · no real payment or booking is processed' : 'عرض تجريبي · لا يتم تحصيل أموال أو إرسال حجز فعلي') : (lang === 'en' ? 'Product information supplied by the seller' : 'بيانات المنتج مقدمة من البائع')}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 11. Confirm Reset All Data Modal */}
      {confirmResetModal && (
        <div className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="resetModalTitle"
            className="w-full max-w-md rounded-[20px] bg-[var(--color-surface)] dark:bg-[#101D26] p-5 space-y-4 border border-[var(--color-border)] dark:border-[#1E3646]"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 id="resetModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                مسح البيانات المحلية وإعادة الضبط؟
              </h2>
              <button
                type="button"
                onClick={onCloseConfirmResetModal}
                aria-label="إغلاق"
                className="w-8 h-8 rounded-xl bg-[var(--color-control-muted)] dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] text-lg font-black leading-none text-[var(--color-text)] flex items-center justify-center shrink-0 cursor-pointer"
              >
                ×
              </button>
            </div>
            <p className="text-sm text-[var(--color-muted)]">
              سيتم مسح التعديلات المحفوظة في هذا المتصفح واستعادة الإعدادات الافتراضية للحساب. يُنصح بتصدير نسخة احتياطية أولًا إذا كنت ترغب في الاحتفاظ ببياناتك.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCloseConfirmResetModal}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={onResetAllData}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-red-600 text-white"
              >
                نعم، أعد الضبط
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

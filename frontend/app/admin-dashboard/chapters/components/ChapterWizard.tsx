"use client";

import { useState, useRef, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { gooeyToast } from "goey-toast";
import "goey-toast/styles.css";
import {
  Upload,
  FileText,
  Plus,
  Trash2,
  ChevronDown,
  CheckCircle,
  Loader2,
  AlertCircle,
} from "lucide-react";

import {
  ChapterFull,
  WizardFormData,
  WizardStep1,
  WizardStep2,
  WizardStep3,
  WizardStep4,
  WizardImageEntry,
  WizardDocumentEntry,
  WizardOfficerEntry,
  WizardActivityEntry,
  WizardAnnouncementEntry,
} from "../types";
import { chaptersApi } from "../../../lib/chapters-api";
import ChapterCover from "../../../components/chapter-cover/ChapterCover";
import ChapterCoverPreview from "./ChapterCoverPreview";
import coverStyles from "./ChapterCoverPreview.module.css";
import { selectChapterCover } from "../utils/select-chapter-cover";
import {
  chapterToWizardData,
  EDIT_SECTIONS,
  getChapterChanges,
  getSaveErrors,
  sectionChanged,
  wizardToPayload,
  type ChapterField,
} from "../utils/chapter-edit";
import ChapterEditReview from "./ChapterEditReview";
import "./ChapterWizard.css";

// ── REGIONS_MAP — canonical source, matches ChapterToolbar.tsx ───────────────
export const REGIONS_MAP: Record<string, string[]> = {
  Luzon: [
    "NCR",
    "CAR",
    "Ilocos Region",
    "Cagayan Valley",
    "Central Luzon",
    "CALABARZON",
    "MIMAROPA",
    "Bicol Region",
  ],
  Visayas: ["Western Visayas", "Central Visayas", "Eastern Visayas"],
  Mindanao: [
    "Zamboanga Peninsula",
    "Northern Mindanao",
    "Davao Region",
    "SOCCSKSARGEN",
    "Caraga",
    "BARMM",
  ],
};

// ── Helper: unique key ────────────────────────────────────────────────────────
let _keyCounter = 0;
const uniqueKey = () => `k-${Date.now()}-${++_keyCounter}`;

// ── Step definitions ──────────────────────────────────────────────────────────
const STEPS = [
  { number: 1, label: "Basic Info" },
  { number: 2, label: "Overview" },
  { number: 3, label: "Officers" },
  { number: 4, label: "Activities" },
  { number: 5, label: "Review" },
];

// ── Default form state ────────────────────────────────────────────────────────
const defaultStep1 = (): WizardStep1 => ({
  title: "",
  short_description: "",
  island_group: "",
  region: "",
  images: [],
  documents: [],
});

const defaultStep2 = (): WizardStep2 => ({ overview: "", mission: "", vision: "" });
const defaultStep3 = (): WizardStep3 => ({ officers: [] });
const defaultStep4 = (): WizardStep4 => ({ activities: [], announcements: [] });

// ── Step transition variants ──────────────────────────────────────────────────
const stepVariants = {
  enter: (dir: number) => ({ opacity: 0, x: dir > 0 ? 40 : -40 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir > 0 ? -40 : 40 }),
};

// ── Props ─────────────────────────────────────────────────────────────────────
type ChapterWizardProps = { mode: "create"; initialData?: never } | { mode: "edit"; initialData: ChapterFull };

// ═════════════════════════════════════════════════════════════════════════════
// Main Component
// ═════════════════════════════════════════════════════════════════════════════
export default function ChapterWizard({ mode, initialData }: ChapterWizardProps) {
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);

  const [formData, setFormData] = useState<WizardFormData>(() =>
    initialData ? chapterToWizardData(initialData) : {
      step1: defaultStep1(),
      step2: defaultStep2(),
      step3: defaultStep3(),
      step4: defaultStep4(),
    }
  );
  const [initialPayload] = useState(() => initialData ? wizardToPayload(formData) : undefined);
  const changes = initialPayload ? getChapterChanges(initialPayload, formData) : undefined;
  const changed = (field: ChapterField) => !changes || field in changes;
  const changedSections = changes ? EDIT_SECTIONS.filter((section) => sectionChanged(changes, section)) : [];

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<{ message: string; sections: ReturnType<typeof getSaveErrors> }>();
  const [publication, setPublication] = useState(initialData);
  const [publicationError, setPublicationError] = useState("");
  const [checkingPublication, setCheckingPublication] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [leaving, startReturn] = useTransition();
  const returnToList = () => startReturn(() => router.push("/admin-dashboard/chapters"));
  const [pendingUploads, setPendingUploads] = useState(0);
  const navigationBlocked = isSubmitting || leaving || pendingUploads > 0;
  const trackUpload = (delta: number) => setPendingUploads((count) => count + delta);
  const focusSection = useRef(false);

  // ── Navigation helpers ────────────────────────────────────────────────────

  const goTo = (next: number) => {
    if (navigationBlocked) return;
    setDirection(next > step ? 1 : -1);
    setErrors({});
    setSaveError(undefined);
    focusSection.current = next !== step;
    setStep(next);
  };

  const validateStep1 = (): Record<string, string> => {
    const e: Record<string, string> = {};
    const s = formData.step1;
    if (changed("title")) {
      if (!s.title.trim()) e.title = "Chapter name is required.";
      else if (s.title.length > 255) e.title = "Chapter name must be 255 characters or fewer.";
    }
    if (changed("short_description") && !s.short_description.trim()) e.short_description = "Short description is required.";
    if (changed("island_group") || changed("region")) {
      if (!s.island_group) e.island_group = "Island group is required.";
      if (!s.region) e.region = "Region is required.";
      else if (s.island_group && !REGIONS_MAP[s.island_group]?.includes(s.region)) {
        e.region = "Select a region in the chosen island group.";
      }
    }
    if (changed("images") && s.images.length === 0) e.images = "At least one image is required.";
    if (changed("documents") && s.documents.length === 0) e.documents = "At least one document is required.";
    return e;
  };

  const validateStep2 = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (changed("overview") && !formData.step2.overview.trim()) e.overview = "Overview is required.";
    return e;
  };

  const validateStep3 = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!changed("officers")) return e;
    formData.step3.officers.forEach((o, i) => {
      if (!o.name.trim()) e[`officer_name_${i}`] = "Name is required.";
      if (!o.category_type.trim()) e[`officer_cat_${i}`] = "Role is required.";
      if (!o.year_joined || Number(o.year_joined) < 1900) {
        e[`officer_year_${i}`] = "Valid start year is required.";
      }
      if (o.year_end !== undefined && o.year_end !== null && o.year_end !== "") {
        const end = Number(o.year_end);
        const start = o.year_joined ? Number(o.year_joined) : null;
        if (end < 1900) {
          e[`officer_year_end_${i}`] = "Valid end year is required.";
        } else if (start !== null && end < start) {
          e[`officer_year_end_${i}`] = "Term End cannot be earlier than Term Start.";
        }
      }
    });
    return e;
  };

  const validateStep4 = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (changed("activities")) formData.step4.activities.forEach((activity, index) => {
      if (!activity.title.trim()) e[`activity_title_${index}`] = `Activity ${index + 1}: Enter a title.`;
      if (!activity.description.trim()) e[`activity_description_${index}`] = `Activity ${index + 1}: Enter a description.`;
      if (!activity.date) e[`activity_date_${index}`] = `Activity ${index + 1}: Enter a date.`;
    });
    if (changed("announcements")) formData.step4.announcements.forEach((announcement, index) => {
      if (!announcement.title.trim()) e[`announcement_title_${index}`] = `Announcement ${index + 1}: Enter a title.`;
      if (!announcement.content.trim()) e[`announcement_content_${index}`] = `Announcement ${index + 1}: Enter the announcement.`;
      if (!announcement.date) e[`announcement_date_${index}`] = `Announcement ${index + 1}: Enter a date.`;
    });
    return e;
  };

  const validateAll = (): { hasErrors: boolean; firstErrorStep?: number; errors: Record<string, string> } => {
    const e1 = validateStep1();
    if (Object.keys(e1).length > 0) return { hasErrors: true, firstErrorStep: 1, errors: e1 };
    const e2 = validateStep2();
    if (Object.keys(e2).length > 0) return { hasErrors: true, firstErrorStep: 2, errors: e2 };
    const e3 = validateStep3();
    if (Object.keys(e3).length > 0) return { hasErrors: true, firstErrorStep: 3, errors: e3 };
    if (changes) {
      const e4 = validateStep4();
      if (Object.keys(e4).length > 0) return { hasErrors: true, firstErrorStep: 4, errors: e4 };
    }
    return { hasErrors: false, errors: {} };
  };

  const handleNext = () => {
    let errs: Record<string, string> = {};
    if (step === 1) errs = validateStep1();
    if (step === 2) errs = validateStep2();
    if (step === 3) errs = validateStep3();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    goTo(step + 1);
  };

  const handleBack = () => goTo(step - 1);

  const checkForm = () => {
    const validation = validateAll();
    if (validation.hasErrors) {
      goTo(validation.firstErrorStep!);
      setErrors(validation.errors);
      return false;
    }
    return true;
  };

  const refreshPublication = async () => {
    if (!initialData || checkingPublication) return;
    setCheckingPublication(true);
    setPublicationError("");
    try {
      const result = await chaptersApi.get(initialData.id);
      if (!result?.success || !result.data) throw new Error("Could not load the chapter.");
      setPublication(result.data);
    } catch {
      setPublicationError("Could not refresh the publication status. Try again to confirm the current status.");
    } finally {
      setCheckingPublication(false);
    }
  };

  const reviewChanges = async () => {
    if (navigationBlocked || !checkForm()) return;
    goTo(5);
    await refreshPublication();
  };

  const handleSubmit = async (publish: boolean) => {
    if (navigationBlocked || (changes && (checkingPublication || publicationError))) return;
    if (!checkForm()) {
      if (mode === "create") gooeyToast.error("Please resolve the validation errors before saving.");
      return;
    }

    setIsSubmitting(true);
    setSaveError(undefined);
    try {
      const payload = { ...(changes ?? wizardToPayload(formData)), ...(publish && { publish: true }) };
      const result = initialData
        ? await chaptersApi.update(initialData.id, payload)
        : await chaptersApi.create(payload);
      if (!result?.success) throw new Error(result?.message || "Could not save this chapter.");

      gooeyToast.success(publish ? "Chapter published." : mode === "create" ? "Draft chapter saved." : "Chapter changes saved.");
      returnToList();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred. Please try again.";
      if (mode === "edit") setSaveError({ message: msg, sections: getSaveErrors(err) });
      else gooeyToast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const sectionContent = (
    <>
      {step === 1 && (
        <Step1
          data={formData.step1}
          errors={errors}
          onChange={(update) => setFormData((f) => ({ ...f, step1: update(f.step1) }))}
          trackUpload={trackUpload}
        />
      )}
      {step === 2 && (
        <Step2
          data={formData.step2}
          errors={errors}
          onChange={(s2) => setFormData((f) => ({ ...f, step2: s2 }))}
        />
      )}
      {step === 3 && (
        <Step3
          data={formData.step3}
          errors={errors}
          setErrors={setErrors}
          onChange={(s3) => setFormData((f) => ({ ...f, step3: s3 }))}
          onAvatarUploaded={(key, imageUrl) => setFormData((f) => ({
            ...f,
            step3: { officers: f.step3.officers.map((officer) => officer._key === key ? { ...officer, image_url: imageUrl } : officer) },
          }))}
          trackUpload={trackUpload}
        />
      )}
      {step === 4 && (
        <Step4
          data={formData.step4}
          onChange={(s4) => setFormData((f) => ({ ...f, step4: s4 }))}
          onImageUploaded={(key, imageUrl) => setFormData((f) => ({
            ...f,
            step4: { ...f.step4, activities: f.step4.activities.map((activity) => activity._key === key ? { ...activity, image_url: imageUrl } : activity) },
          }))}
          trackUpload={trackUpload}
        />
      )}
    </>
  );

  if (changes) {
    const saveBlocked = navigationBlocked || checkingPublication || Boolean(publicationError);
    const invalidSection = EDIT_SECTIONS.find((section) => section.step === step);

    return (
      <div className="chapter-wizard">
        <nav className="chapter-edit-sections" aria-label="Chapter sections">
          {EDIT_SECTIONS.map((section) => {
            const edited = sectionChanged(changes, section);
            const editedId = `chapter-edit-section-${section.step}-edited`;
            return (
              <button
                key={section.step}
                type="button"
                className="wizard-btn wizard-btn--secondary"
                aria-current={step === section.step ? "true" : undefined}
                aria-label={section.label}
                aria-describedby={edited ? editedId : undefined}
                onClick={() => goTo(section.step)}
                disabled={navigationBlocked}
              >
                {section.label}
                {edited && <span id={editedId} className="chapter-edit-changed">Edited</span>}
              </button>
            );
          })}
        </nav>
        <div
          key={step}
          tabIndex={-1}
          ref={(element) => {
            if (element && focusSection.current) {
              focusSection.current = false;
              element.focus();
            }
          }}
          role="region"
          aria-label={invalidSection?.label ?? "Review Changes"}
        >
          {invalidSection && Object.keys(errors).length > 0 && (
            <div className="chapter-edit-alert" role="alert">
              <strong>Check {invalidSection.label}</strong>
              {step === 4 && <ul>{Object.entries(errors).map(([field, message]) => <li key={field}>{message}</li>)}</ul>}
            </div>
          )}
          {sectionContent}
          {step === 5 && publication && (
            <ChapterEditReview
              data={formData}
              changes={changes}
              publication={publicationError ? undefined : publication}
              checkingPublication={checkingPublication}
            >
              {publicationError && (
                <div className="chapter-edit-alert" role="alert">
                  <p>{publicationError}</p>
                  <button type="button" className="wizard-review__edit-btn" onClick={refreshPublication}>Refresh publication status</button>
                </div>
              )}
              {saveError && (
                <div className="chapter-edit-alert" role="alert">
                  <strong>Could not save {changedSections.map(({ label }) => label).join(", ") || "publication"}.</strong>
                  {saveError.sections.length ? (
                    <ul>{saveError.sections.map(({ label, messages }) => (
                      <li key={label}>{label} — {messages.join(" ")}</li>
                    ))}</ul>
                  ) : <p>{saveError.message}</p>}
                  <p>Your edits are still here. You can retry or return to a section.</p>
                </div>
              )}
            </ChapterEditReview>
          )}
        </div>
        <div className="wizard-nav">
          <button
            type="button"
            className="wizard-btn wizard-btn--secondary"
            onClick={returnToList}
            disabled={navigationBlocked}
          >Cancel</button>
          <div className="wizard-nav__right">
            {step < 5 ? (
              <button type="button" className="wizard-btn wizard-btn--primary" onClick={reviewChanges} disabled={navigationBlocked}>
                {pendingUploads > 0 ? "Uploading…" : "Review Changes"}
              </button>
            ) : (
              <>
                {isSubmitting && <span role="status">Saving chapter…</span>}
                <button type="button" className="wizard-btn wizard-btn--primary" onClick={() => handleSubmit(false)} disabled={saveBlocked || changedSections.length === 0}>
                  Save Changes
                </button>
                <button type="button" className="wizard-btn wizard-btn--success" onClick={() => handleSubmit(true)} disabled={saveBlocked}>
                  Save &amp; Publish
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="chapter-wizard">
      <StepIndicator currentStep={step} />
      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={step}
          custom={direction}
          variants={stepVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.2, ease: "easeInOut" }}
        >
          {sectionContent}
          {step === 5 && <Step5 data={formData} onEditStep={goTo} />}
        </motion.div>
      </AnimatePresence>

      {/* Navigation */}
      <div className="wizard-nav">
        <span className="wizard-step-badge">Step {step} of {STEPS.length}</span>

        <div className="wizard-nav__right">
          {step > 1 && (
            <button
              type="button"
              className="wizard-btn wizard-btn--secondary"
              onClick={handleBack}
              disabled={navigationBlocked}
            >
              ← Back
            </button>
          )}

          {step < 5 && (
            <button
              type="button"
              className="wizard-btn wizard-btn--primary"
              onClick={handleNext}
              disabled={navigationBlocked}
            >
              {pendingUploads > 0 ? "Uploading…" : "Next →"}
            </button>
          )}

          {step === 5 && (
            <>
              <button
                type="button"
                className="wizard-btn wizard-btn--secondary"
                onClick={() => handleSubmit(false)}
                disabled={navigationBlocked}
              >
                {isSubmitting ? <span className="wizard-spinner" /> : null}
                Save as Draft
              </button>
              <button
                type="button"
                className="wizard-btn wizard-btn--success"
                onClick={() => handleSubmit(true)}
                disabled={navigationBlocked}
              >
                {isSubmitting ? <span className="wizard-spinner" /> : null}
                Publish Chapter
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// Step Indicator
// ═════════════════════════════════════════════════════════════════════════════
function StepIndicator({ currentStep }: { currentStep: number }) {
  return (
    <div className="wizard-stepper" role="list" aria-label="Wizard progress">
      {STEPS.map((s) => {
        const isActive = s.number === currentStep;
        const isCompleted = s.number < currentStep;

        const content = (
          <>
            <div className="wizard-stepper__circle">
              {isCompleted ? <CheckCircle size={22} strokeWidth={2.5} /> : s.number}
            </div>
            <span className="wizard-stepper__label">{s.label}</span>
          </>
        );

        return (
          <div
            key={s.number}
            className={`wizard-stepper__step${isActive ? " wizard-stepper__step--active" : ""}${isCompleted ? " wizard-stepper__step--completed" : ""}`}
            role="listitem"
            aria-current={isActive ? "step" : undefined}
          >
            <div className="wizard-stepper__btn wizard-stepper__btn--disabled">{content}</div>
          </div>
        );
      })}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// Step 1 — Basic Information
// ═════════════════════════════════════════════════════════════════════════════
function Step1({
  data,
  errors,
  onChange,
  trackUpload,
}: {
  data: WizardStep1;
  errors: Record<string, string>;
  onChange: (update: (previous: WizardStep1) => WizardStep1) => void;
  trackUpload: (delta: number) => void;
}) {
  const [uploadingImages, setUploadingImages] = useState<string[]>([]);
  const [uploadingDocs, setUploadingDocs] = useState<string[]>([]);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  const regions = data.island_group ? REGIONS_MAP[data.island_group] ?? [] : [];
  const [cover, ...gallery] = data.images;

  const set = (patch: Partial<WizardStep1>) => onChange((previous) => ({ ...previous, ...patch }));
  const removeImage = (image: WizardImageEntry) => onChange((previous) => ({
    ...previous,
    images: previous.images.filter((candidate) => candidate !== image),
  }));

  // ── Image upload ────────────────────────────────────────────────────────
  const handleImageFiles = async (files: File[]) => {
    trackUpload(files.length);
    for (const file of files) {
      const id = uniqueKey();
      setUploadingImages((prev) => [...prev, id]);
      try {
        const result = await chaptersApi.uploadImage(file);
        if (!result?.success || !result.data?.url) throw new Error(`Could not upload “${file.name}”.`);
        const uploaded: WizardImageEntry = {
          file_url: result.data.url,
          file_name: result.data.fileName ?? file.name,
        };
        onChange((previous) => ({ ...previous, images: [...previous.images, uploaded] }));
        gooeyToast.success(`Image "${file.name}" uploaded.`);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Image upload failed.";
        gooeyToast.error(msg);
      } finally {
        setUploadingImages((prev) => prev.filter((k) => k !== id));
        trackUpload(-1);
      }
    }
  };

  // ── Document upload ──────────────────────────────────────────────────────
  const handleDocFiles = async (files: File[]) => {
    trackUpload(files.length);
    for (const file of files) {
      const id = uniqueKey();
      setUploadingDocs((prev) => [...prev, id]);
      try {
        const result = await chaptersApi.uploadDocument(file);
        if (!result?.success || !result.data?.url) throw new Error(`Could not upload “${file.name}”.`);
        const entry: WizardDocumentEntry = {
          file_url: result.data.url,
          file_name: result.data.fileName ?? file.name,
          file_type: file.type || "application/octet-stream",
        };
        onChange((previous) => ({ ...previous, documents: [...previous.documents, entry] }));
        gooeyToast.success(`Document "${file.name}" uploaded.`);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Document upload failed.";
        gooeyToast.error(msg);
      } finally {
        setUploadingDocs((prev) => prev.filter((k) => k !== id));
        trackUpload(-1);
      }
    }
  };

  return (
    <div className="wizard-panel">
      <div>
        <h2 className="wizard-panel__title">Basic Information</h2>
        <p className="wizard-panel__subtitle">Enter the chapter&apos;s core details, location, and upload required files.</p>
      </div>

      {/* Title */}
      <div className="wizard-field">
        <label className="wizard-field__label" htmlFor="wiz-title">
          Official Chapter Name <span className="wizard-field__required">*</span>
        </label>
        <input
          id="wiz-title"
          type="text"
          className={`wizard-field__input${errors.title ? " wizard-field__input--error" : ""}`}
          value={data.title}
          onChange={(e) => set({ title: e.target.value })}
        />
        {errors.title && <p className="wizard-field__error"><AlertCircle size={15} style={{display:"inline",marginRight:4}}/>{errors.title}</p>}
      </div>

      {/* Short Description */}
      <div className="wizard-field">
        <label className="wizard-field__label" htmlFor="wiz-desc">
          Short Description <span className="wizard-field__required">*</span>
        </label>
        <textarea
          id="wiz-desc"
          className={`wizard-field__textarea${errors.short_description ? " wizard-field__textarea--error" : ""}`}
          placeholder="A brief summary of the chapter (shown on cards)…"
          value={data.short_description}
          onChange={(e) => set({ short_description: e.target.value })}
          rows={3}
        />
        {errors.short_description && <p className="wizard-field__error"><AlertCircle size={15} style={{display:"inline",marginRight:4}}/>{errors.short_description}</p>}
      </div>

      {/* Island Group + Region */}
      <div className="wizard-grid-2">
        <div className="wizard-field">
          <label className="wizard-field__label" htmlFor="wiz-island">
            Island Group <span className="wizard-field__required">*</span>
          </label>
          <div className="wizard-field__select-wrap">
            <select
              id="wiz-island"
              className={`wizard-field__select${errors.island_group ? " wizard-field__select--error" : ""}`}
              value={data.island_group}
              onChange={(e) => set({ island_group: e.target.value as WizardStep1["island_group"], region: "" })}
            >
              <option value="">Select Island Group…</option>
              <option value="Luzon">Luzon</option>
              <option value="Visayas">Visayas</option>
              <option value="Mindanao">Mindanao</option>
            </select>
            <ChevronDown size={16} className="wizard-field__select-chevron" aria-hidden="true" />
          </div>
          {errors.island_group && <p className="wizard-field__error"><AlertCircle size={15} style={{display:"inline",marginRight:4}}/>{errors.island_group}</p>}
        </div>

        <div className="wizard-field">
          <label className="wizard-field__label" htmlFor="wiz-region">
            Region <span className="wizard-field__required">*</span>
          </label>
          <div className="wizard-field__select-wrap">
            <select
              id="wiz-region"
              className={`wizard-field__select${errors.region ? " wizard-field__select--error" : ""}`}
              value={data.region}
              onChange={(e) => set({ region: e.target.value })}
              disabled={!data.island_group}
            >
              <option value="">{data.island_group ? "Select Region…" : "Select Island Group first"}</option>
              {data.region && !regions.includes(data.region) && <option value={data.region}>{data.region}</option>}
              {regions.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <ChevronDown size={16} className="wizard-field__select-chevron" aria-hidden="true" />
          </div>
          {errors.region && <p className="wizard-field__error"><AlertCircle size={15} style={{display:"inline",marginRight:4}}/>{errors.region}</p>}
        </div>
      </div>

      {/* Images */}
      <div className="wizard-section">
        <h3 className="wizard-section__title">Chapter Images <span className="wizard-field__required">*</span></h3>
        <p className="wizard-field__label">Public Cover Preview</p>
        <ChapterCoverPreview image={cover} />
        {cover && (
          <button type="button" className={`wizard-review__edit-btn ${coverStyles.action}`} onClick={() => removeImage(cover)}>
            Remove cover image
          </button>
        )}
        <div
          className="wizard-upload-zone"
          onClick={() => imageInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); void handleImageFiles(Array.from(e.dataTransfer.files)); }}
          role="button"
          tabIndex={0}
          aria-label="Upload chapter images"
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") imageInputRef.current?.click(); }}
        >
          <div className="wizard-upload-zone__icon"><Upload size={36} strokeWidth={1.5} /></div>
          <p className="wizard-upload-zone__label">Click or drag images here</p>
          <p className="wizard-upload-zone__hint">JPG, PNG, WEBP up to 10 MB each. Min 1 required.</p>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
            multiple
            onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; void handleImageFiles(files); }}
          />
        </div>
        {errors.images && <p className="wizard-field__error"><AlertCircle size={15} style={{display:"inline",marginRight:4}}/>{errors.images}</p>}
        {uploadingImages.length > 0 && (
          <p className="wizard-upload-progress"><Loader2 size={16} style={{display:"inline",marginRight:6,animation:"wizard-spin 0.7s linear infinite"}}/>Uploading {uploadingImages.length} image(s)…</p>
        )}
        {gallery.length > 0 && (
          <div className="wizard-preview-grid">
            {gallery.map((image, index) => (
              <div key={`${image.file_url}-${index}`} className={`wizard-preview-item ${coverStyles.candidate}`}>
                <ChapterCover src={image.file_url} className={coverStyles.candidatePhoto} />
                <div className={coverStyles.candidateActions}>
                  <span>{image.file_name}</span>
                  <button
                    type="button"
                    className={`wizard-review__edit-btn ${coverStyles.action}`}
                    aria-label={`Use ${image.file_name} as cover`}
                    onClick={() => onChange((previous) => ({
                      ...previous,
                      images: selectChapterCover(previous.images, image),
                    }))}
                  >Use as cover</button>
                  <button
                    type="button"
                    className={`wizard-review__edit-btn ${coverStyles.action}`}
                    aria-label={`Remove image ${image.file_name}`}
                    onClick={() => removeImage(image)}
                  >Remove</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Documents */}
      <div className="wizard-section">
        <h3 className="wizard-section__title">Chapter Documents <span className="wizard-field__required">*</span></h3>
        <div
          className="wizard-upload-zone"
          onClick={() => docInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); void handleDocFiles(Array.from(e.dataTransfer.files)); }}
          role="button"
          tabIndex={0}
          aria-label="Upload chapter documents"
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") docInputRef.current?.click(); }}
        >
          <div className="wizard-upload-zone__icon"><FileText size={36} strokeWidth={1.5} /></div>
          <p className="wizard-upload-zone__label">Click or drag documents here</p>
          <p className="wizard-upload-zone__hint">PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX up to 20 MB. Min 1 required.</p>
          <input
            ref={docInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            multiple
            onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; void handleDocFiles(files); }}
          />
        </div>
        {errors.documents && <p className="wizard-field__error"><AlertCircle size={15} style={{display:"inline",marginRight:4}}/>{errors.documents}</p>}
        {uploadingDocs.length > 0 && (
          <p className="wizard-upload-progress"><Loader2 size={16} style={{display:"inline",marginRight:6,animation:"wizard-spin 0.7s linear infinite"}}/>Uploading {uploadingDocs.length} document(s)…</p>
        )}
        {data.documents.length > 0 && (
          <div className="wizard-preview-grid">
            {data.documents.map((doc, idx) => (
              <div key={idx} className="wizard-preview-item">
                <div className="wizard-preview-item__doc">
                  <FileText size={22} color="#2563eb" />
                  <span className="wizard-preview-item__doc-name">{doc.file_name}</span>
                </div>
                <button
                  type="button"
                  className="wizard-preview-item__remove"
                  aria-label={`Remove document ${doc.file_name}`}
                  onClick={() => set({ documents: data.documents.filter((_, i) => i !== idx) })}
                >×</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// Step 2 — Overview
// ═════════════════════════════════════════════════════════════════════════════
function Step2({
  data,
  errors,
  onChange,
}: {
  data: WizardStep2;
  errors: Record<string, string>;
  onChange: (d: WizardStep2) => void;
}) {
  const set = (patch: Partial<WizardStep2>) => onChange({ ...data, ...patch });

  return (
    <div className="wizard-panel">
      <div>
        <h2 className="wizard-panel__title">Overview</h2>
        <p className="wizard-panel__subtitle">Describe the chapter&apos;s purpose, mission, and vision.</p>
      </div>

      <div className="wizard-field">
        <label className="wizard-field__label" htmlFor="wiz-overview">
          Chapter Overview <span className="wizard-field__required">*</span>
        </label>
        <textarea
          id="wiz-overview"
          className={`wizard-field__textarea${errors.overview ? " wizard-field__textarea--error" : ""}`}
          placeholder="A comprehensive description of this chapter's goals, scope, and activities…"
          value={data.overview}
          onChange={(e) => set({ overview: e.target.value })}
          rows={6}
        />
        {errors.overview && <p className="wizard-field__error"><AlertCircle size={15} style={{display:"inline",marginRight:4}}/>{errors.overview}</p>}
      </div>

      <div className="wizard-field">
        <label className="wizard-field__label" htmlFor="wiz-mission">
          Mission <span style={{fontWeight:400,color:"#64748b",fontSize:"16px"}}>(Optional)</span>
        </label>
        <textarea
          id="wiz-mission"
          className="wizard-field__textarea"
          placeholder="The chapter's mission statement…"
          value={data.mission}
          onChange={(e) => set({ mission: e.target.value })}
          rows={4}
        />
      </div>

      <div className="wizard-field">
        <label className="wizard-field__label" htmlFor="wiz-vision">
          Vision <span style={{fontWeight:400,color:"#64748b",fontSize:"16px"}}>(Optional)</span>
        </label>
        <textarea
          id="wiz-vision"
          className="wizard-field__textarea"
          placeholder="The chapter's vision statement…"
          value={data.vision}
          onChange={(e) => set({ vision: e.target.value })}
          rows={4}
        />
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// Step 3 — Officers
// ═════════════════════════════════════════════════════════════════════════════
function Step3({
  data,
  errors,
  setErrors,
  onChange,
  onAvatarUploaded,
  trackUpload,
}: {
  data: WizardStep3;
  errors: Record<string, string>;
  setErrors?: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onChange: (d: WizardStep3) => void;
  onAvatarUploaded: (key: string, imageUrl: string) => void;
  trackUpload: (delta: number) => void;
}) {
  const [uploadingAvatars, setUploadingAvatars] = useState<Record<string, boolean>>({});

  const addOfficer = () => {
    const entry: WizardOfficerEntry = {
      _key: uniqueKey(),
      name: "",
      category_type: "",
      year_joined: "",
      year_end: "",
      sort_order: data.officers.length,
    };
    onChange({ officers: [...data.officers, entry] });
  };

  const updateOfficer = (idx: number, patch: Partial<WizardOfficerEntry>) => {
    const updated = data.officers.map((o, i) => (i === idx ? { ...o, ...patch } : o));
    onChange({ officers: updated });

    if (patch.year_joined !== undefined || patch.year_end !== undefined) {
      const off = updated[idx];
      const start = off.year_joined ? Number(off.year_joined) : null;
      const end = off.year_end !== "" && off.year_end !== undefined && off.year_end !== null ? Number(off.year_end) : null;

      setErrors?.((prev) => {
        const next = { ...prev };
        if (start && start >= 1900) {
          delete next[`officer_year_${idx}`];
        }
        if (end !== null && start !== null && end < start) {
          next[`officer_year_end_${idx}`] = "Term End cannot be earlier than Term Start.";
        } else {
          delete next[`officer_year_end_${idx}`];
        }
        return next;
      });
    }
  };

  const removeOfficer = (idx: number) => {
    onChange({ officers: data.officers.filter((_, i) => i !== idx) });
  };

  const handleOfficerAvatarUpload = async (officer: WizardOfficerEntry, file: File) => {
    trackUpload(1);
    try {
      setUploadingAvatars((prev) => ({ ...prev, [officer._key]: true }));
      const result = await chaptersApi.uploadImage(file);
      if (!result?.success || !result.data?.url) throw new Error("Avatar upload failed.");
      onAvatarUploaded(officer._key, result.data.url);
      gooeyToast.success(`Avatar for "${officer.name || "officer"}" uploaded.`);
    } catch (err) {
      gooeyToast.error(err instanceof Error ? err.message : "Avatar upload failed.");
    } finally {
      setUploadingAvatars((prev) => ({ ...prev, [officer._key]: false }));
      trackUpload(-1);
    }
  };

  return (
    <div className="wizard-panel">
      <div>
        <h2 className="wizard-panel__title">Chapter Officers</h2>
        <p className="wizard-panel__subtitle">Add the officers and their roles in this chapter. You can add more later.</p>
      </div>

      <div className="wizard-repeatable">
        {data.officers.length === 0 && (
          <p style={{fontSize:"18px",color:"#94a3b8",fontStyle:"italic"}}>No officers added yet. Click below to add one.</p>
        )}
        {data.officers.map((officer, idx) => (
          <div key={officer._key} className="wizard-row" style={{alignItems:"center"}}>
            {/* Real avatar upload button */}
            <div style={{flexShrink:0, position:"relative"}}>
              <input
                id={`off-avatar-file-${idx}`}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void handleOfficerAvatarUpload(officer, file); }}
              />
              <button
                type="button"
                onClick={() => document.getElementById(`off-avatar-file-${idx}`)?.click()}
                disabled={uploadingAvatars[officer._key]}
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: "50%",
                  padding: 0,
                  border: officer.image_url ? "2px solid #e2e8f0" : "2px dashed #cbd5e1",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  cursor: "pointer",
                  background: "#f8fafc",
                  position: "relative",
                  transition: "all 0.2s ease"
                }}
                className="officer-avatar-upload-btn"
                title="Click to upload profile picture"
              >
                {uploadingAvatars[officer._key] ? (
                  <Loader2 className="animate-spin" size={16} style={{ color: "#94a3b8" }} />
                ) : officer.image_url ? (
                  <Image unoptimized width={52} height={52}
                    src={officer.image_url}
                    alt={officer.name || "Officer avatar"}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      display: "block"
                    }}
                  />
                ) : (
                  <Upload size={16} style={{ color: "#94a3b8" }} />
                )}
              </button>
            </div>
            <div className="wizard-row__field" style={{flex: 2, minWidth: 160}}>
              <label className="wizard-row__label" htmlFor={`off-name-${idx}`}>Name <span style={{color:"#dc2626"}}>*</span></label>
              <input
                id={`off-name-${idx}`}
                type="text"
                className={`wizard-row__input${errors[`officer_name_${idx}`] ? " wizard-row__input--error" : ""}`}
                placeholder="Full name"
                value={officer.name}
                onChange={(e) => updateOfficer(idx, { name: e.target.value })}
              />
              {errors[`officer_name_${idx}`] && <p className="wizard-row__error">{errors[`officer_name_${idx}`]}</p>}
            </div>
            <div className="wizard-row__field" style={{flex: 2, minWidth: 160}}>
              <label className="wizard-row__label" htmlFor={`off-cat-${idx}`}>Role / Category <span style={{color:"#dc2626"}}>*</span></label>
              <input
                id={`off-cat-${idx}`}
                type="text"
                className={`wizard-row__input${errors[`officer_cat_${idx}`] ? " wizard-row__input--error" : ""}`}
                placeholder="e.g. President, Treasurer"
                value={officer.category_type}
                onChange={(e) => updateOfficer(idx, { category_type: e.target.value })}
              />
              {errors[`officer_cat_${idx}`] && <p className="wizard-row__error">{errors[`officer_cat_${idx}`]}</p>}
            </div>
            <div className="wizard-row__field" style={{flex: 1, minWidth: 110, maxWidth: 130}}>
              <label className="wizard-row__label" htmlFor={`off-year-${idx}`}>Term Start <span style={{color:"#dc2626"}}>*</span></label>
              <input
                id={`off-year-${idx}`}
                type="number"
                className={`wizard-row__input${errors[`officer_year_${idx}`] ? " wizard-row__input--error" : ""}`}
                placeholder="2024"
                value={officer.year_joined}
                min={1900}
                max={2099}
                onChange={(e) => updateOfficer(idx, { year_joined: e.target.value === "" ? "" : parseInt(e.target.value, 10) })}
              />
              {errors[`officer_year_${idx}`] && <p className="wizard-row__error">{errors[`officer_year_${idx}`]}</p>}
            </div>
            <div className="wizard-row__field" style={{flex: 1, minWidth: 110, maxWidth: 130}}>
              <label className="wizard-row__label" htmlFor={`off-year-end-${idx}`}>Term End</label>
              <input
                id={`off-year-end-${idx}`}
                type="number"
                className={`wizard-row__input${errors[`officer_year_end_${idx}`] ? " wizard-row__input--error" : ""}`}
                placeholder="Present"
                value={officer.year_end ?? ""}
                min={officer.year_joined ? Number(officer.year_joined) : 1900}
                max={2099}
                onChange={(e) => updateOfficer(idx, { year_end: e.target.value === "" ? "" : parseInt(e.target.value, 10) })}
              />
              {errors[`officer_year_end_${idx}`] && <p className="wizard-row__error">{errors[`officer_year_end_${idx}`]}</p>}
            </div>
            <button
              type="button"
              className="wizard-row__delete"
              aria-label={`Remove officer ${officer.name || idx + 1}`}
              onClick={() => removeOfficer(idx)}
            >
              <Trash2 size={18} strokeWidth={2.2} />
            </button>
          </div>
        ))}
      </div>

      <button type="button" className="wizard-add-btn" onClick={addOfficer}>
        <Plus size={20} strokeWidth={2.5} /> Add Officer
      </button>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// Step 4 — Activities & Announcements
// ═════════════════════════════════════════════════════════════════════════════
function Step4({
  data,
  onChange,
  onImageUploaded,
  trackUpload,
}: {
  data: WizardStep4;
  onChange: (d: WizardStep4) => void;
  onImageUploaded: (key: string, imageUrl: string) => void;
  trackUpload: (delta: number) => void;
}) {
  const [uploadingActivity, setUploadingActivity] = useState<Record<string, boolean>>({});

  const addActivity = () => {
    const entry: WizardActivityEntry = { _key: uniqueKey(), title: "", description: "", date: "", image_url: "" };
    onChange({ ...data, activities: [...data.activities, entry] });
  };

  const updateActivity = (idx: number, patch: Partial<WizardActivityEntry>) => {
    onChange({ ...data, activities: data.activities.map((a, i) => (i === idx ? { ...a, ...patch } : a)) });
  };

  const removeActivity = (idx: number) => onChange({ ...data, activities: data.activities.filter((_, i) => i !== idx) });

  const handleActivityImage = async (key: string, file: File) => {
    setUploadingActivity((previous) => ({ ...previous, [key]: true }));
    trackUpload(1);
    try {
      const result = await chaptersApi.uploadImage(file);
      if (!result?.success || !result.data?.url) throw new Error("Activity image upload failed.");
      onImageUploaded(key, result.data.url);
      gooeyToast.success("Activity image uploaded.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload failed.";
      gooeyToast.error(msg);
    } finally {
      setUploadingActivity((previous) => ({ ...previous, [key]: false }));
      trackUpload(-1);
    }
  };

  const addAnnouncement = () => {
    const entry: WizardAnnouncementEntry = { _key: uniqueKey(), title: "", content: "", date: "" };
    onChange({ ...data, announcements: [...data.announcements, entry] });
  };

  const updateAnnouncement = (idx: number, patch: Partial<WizardAnnouncementEntry>) => {
    onChange({ ...data, announcements: data.announcements.map((a, i) => (i === idx ? { ...a, ...patch } : a)) });
  };

  const removeAnnouncement = (idx: number) => onChange({ ...data, announcements: data.announcements.filter((_, i) => i !== idx) });

  return (
    <div className="wizard-panel">
      <div>
        <h2 className="wizard-panel__title">Activities &amp; Announcements</h2>
        <p className="wizard-panel__subtitle">Both sections are optional. Add as many entries as needed.</p>
      </div>

      {/* Activities */}
      <div className="wizard-section">
        <h3 className="wizard-section__title">Chapter Activities</h3>
        <div className="wizard-repeatable">
          {data.activities.length === 0 && (
            <p style={{fontSize:"18px",color:"#94a3b8",fontStyle:"italic"}}>No activities added yet.</p>
          )}
          {data.activities.map((act, idx) => (
            <div key={act._key} className="wizard-row" style={{flexDirection:"column",alignItems:"stretch"}}>
              <div style={{display:"flex",gap:12,flexWrap:"wrap",alignItems:"flex-end"}}>
                <div className="wizard-row__field" style={{flex:2,minWidth:160}}>
                  <label className="wizard-row__label" htmlFor={`act-title-${idx}`}>Title <span style={{color:"#dc2626"}}>*</span></label>
                  <input
                    id={`act-title-${idx}`}
                    type="text"
                    className="wizard-row__input"
                    placeholder="Activity title"
                    value={act.title}
                    onChange={(e) => updateActivity(idx, { title: e.target.value })}
                  />
                </div>
                <div className="wizard-row__field" style={{maxWidth:160}}>
                  <label className="wizard-row__label" htmlFor={`act-date-${idx}`}>Date <span style={{color:"#dc2626"}}>*</span></label>
                  <input
                    id={`act-date-${idx}`}
                    type="date"
                    className="wizard-row__input"
                    value={act.date}
                    onChange={(e) => updateActivity(idx, { date: e.target.value })}
                  />
                </div>
                <button
                  type="button"
                  className="wizard-row__delete"
                  aria-label={`Remove activity ${idx + 1}`}
                  onClick={() => removeActivity(idx)}
                >
                  <Trash2 size={18} strokeWidth={2.2} />
                </button>
              </div>
              <div className="wizard-row__field">
                <label className="wizard-row__label" htmlFor={`act-desc-${idx}`}>Description <span style={{color:"#dc2626"}}>*</span></label>
                <textarea
                  id={`act-desc-${idx}`}
                  className="wizard-row__input"
                  placeholder="Describe this activity…"
                  value={act.description}
                  rows={2}
                  style={{resize:"vertical"}}
                  onChange={(e) => updateActivity(idx, { description: e.target.value })}
                />
              </div>
              <div className="wizard-row__field">
                <label className="wizard-row__label" htmlFor={`act-img-${idx}`}>Activity Image <span style={{fontWeight:400,color:"#64748b",fontSize:"16px"}}>(Optional)</span></label>
                <div style={{display:"flex",gap:10,alignItems:"center"}}>
                  {act.image_url ? (
                    <>
                      <Image unoptimized width={64} height={48} src={act.image_url} alt="activity" style={{width:64,height:48,objectFit:"cover",borderRadius:6,border:"1.5px solid #e2e8f0"}}/>
                      <button type="button" style={{fontSize:16,color:"#dc2626",background:"none",border:"none",cursor:"pointer"}} onClick={() => updateActivity(idx, { image_url: "" })}>Remove</button>
                    </>
                  ) : (
                    <label style={{cursor:"pointer",fontSize:16,color:"#2563eb",fontWeight:600}}>
                      {uploadingActivity[act._key] ? <Loader2 size={16} style={{display:"inline",marginRight:4,animation:"wizard-spin 0.7s linear infinite"}}/> : <Upload size={16} style={{display:"inline",marginRight:4}}/>}
                      Upload Image
                      <input
                        id={`act-img-${idx}`}
                        type="file"
                        accept="image/*"
                        style={{display:"none"}}
                        disabled={uploadingActivity[act._key]}
                        onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void handleActivityImage(act._key, file); }}
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
        <button type="button" className="wizard-add-btn" onClick={addActivity}>
          <Plus size={20} strokeWidth={2.5} /> Add Activity
        </button>
      </div>

      {/* Announcements */}
      <div className="wizard-section">
        <h3 className="wizard-section__title">Chapter Announcements</h3>
        <div className="wizard-repeatable">
          {data.announcements.length === 0 && (
            <p style={{fontSize:"18px",color:"#94a3b8",fontStyle:"italic"}}>No announcements added yet.</p>
          )}
          {data.announcements.map((ann, idx) => (
            <div key={ann._key} className="wizard-row" style={{flexDirection:"column",alignItems:"stretch"}}>
              <div style={{display:"flex",gap:12,flexWrap:"wrap",alignItems:"flex-end"}}>
                <div className="wizard-row__field" style={{flex:2,minWidth:160}}>
                  <label className="wizard-row__label" htmlFor={`ann-title-${idx}`}>Title <span style={{color:"#dc2626"}}>*</span></label>
                  <input
                    id={`ann-title-${idx}`}
                    type="text"
                    className="wizard-row__input"
                    placeholder="Announcement title"
                    value={ann.title}
                    onChange={(e) => updateAnnouncement(idx, { title: e.target.value })}
                  />
                </div>
                <div className="wizard-row__field" style={{maxWidth:160}}>
                  <label className="wizard-row__label" htmlFor={`ann-date-${idx}`}>Date <span style={{color:"#dc2626"}}>*</span></label>
                  <input
                    id={`ann-date-${idx}`}
                    type="date"
                    className="wizard-row__input"
                    value={ann.date}
                    onChange={(e) => updateAnnouncement(idx, { date: e.target.value })}
                  />
                </div>
                <button
                  type="button"
                  className="wizard-row__delete"
                  aria-label={`Remove announcement ${idx + 1}`}
                  onClick={() => removeAnnouncement(idx)}
                >
                  <Trash2 size={18} strokeWidth={2.2} />
                </button>
              </div>
              <div className="wizard-row__field">
                <label className="wizard-row__label" htmlFor={`ann-content-${idx}`}>Content <span style={{color:"#dc2626"}}>*</span></label>
                <textarea
                  id={`ann-content-${idx}`}
                  className="wizard-row__input"
                  placeholder="Announcement content…"
                  value={ann.content}
                  rows={3}
                  style={{resize:"vertical"}}
                  onChange={(e) => updateAnnouncement(idx, { content: e.target.value })}
                />
              </div>
            </div>
          ))}
        </div>
        <button type="button" className="wizard-add-btn" onClick={addAnnouncement}>
          <Plus size={20} strokeWidth={2.5} /> Add Announcement
        </button>
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// Step 5 — Review & Submission
// ═════════════════════════════════════════════════════════════════════════════
function Step5({
  data,
  onEditStep,
}: {
  data: WizardFormData;
  onEditStep: (step: number) => void;
}) {
  return (
    <div className="wizard-panel">
      <div>
        <h2 className="wizard-panel__title">Review &amp; Submit</h2>
        <p className="wizard-panel__subtitle">Review all details before saving. Click Edit to go back to any section.</p>
      </div>

      <div className="wizard-review">
        {/* Step 1 review */}
        <div className="wizard-review__section">
          <div className="wizard-review__section-header">
            <span className="wizard-review__section-title">Basic Information</span>
            <button type="button" className="wizard-review__edit-btn" onClick={() => onEditStep(1)}>Edit</button>
          </div>
          <div className="wizard-review__body">
            <div className="wizard-review__row">
              <span className="wizard-review__key">Official Chapter Name</span>
              <span className="wizard-review__value">{data.step1.title || <em>—</em>}</span>
            </div>
            <div className="wizard-review__row">
              <span className="wizard-review__key">Short Description</span>
              <span className="wizard-review__value">{data.step1.short_description || <em>—</em>}</span>
            </div>
            <div className="wizard-review__row">
              <span className="wizard-review__key">Location</span>
              <span className="wizard-review__value">
                {data.step1.island_group && <span className="wizard-review__tag">{data.step1.island_group}</span>}
                {data.step1.region && <span className="wizard-review__tag">{data.step1.region}</span>}
              </span>
            </div>
            <div className="wizard-review__row">
              <span className="wizard-review__key">Public Cover</span>
              <ChapterCoverPreview image={data.step1.images[0]} />
            </div>
            {data.step1.images.length > 1 && (
              <div className="wizard-review__row">
                <span className="wizard-review__key">Gallery Images ({data.step1.images.length - 1})</span>
                <div className="wizard-review__image-grid">
                  {data.step1.images.slice(1).map((img, i) => (
                    <ChapterCover key={`${img.file_url}-${i}`} src={img.file_url} className="wizard-review__thumb" />
                  ))}
                </div>
              </div>
            )}
            <div className="wizard-review__row">
              <span className="wizard-review__key">Documents ({data.step1.documents.length})</span>
              <span className="wizard-review__value">
                {data.step1.documents.map((d, i) => (
                  <span key={i} className="wizard-review__tag"><FileText size={13} style={{display:"inline",marginRight:4}}/>{d.file_name}</span>
                ))}
              </span>
            </div>
          </div>
        </div>

        {/* Step 2 review */}
        <div className="wizard-review__section">
          <div className="wizard-review__section-header">
            <span className="wizard-review__section-title">Overview</span>
            <button type="button" className="wizard-review__edit-btn" onClick={() => onEditStep(2)}>Edit</button>
          </div>
          <div className="wizard-review__body">
            <div className="wizard-review__row">
              <span className="wizard-review__key">Overview</span>
              <span className="wizard-review__value" style={{whiteSpace:"pre-wrap"}}>{data.step2.overview || <em>—</em>}</span>
            </div>
            {data.step2.mission && (
              <div className="wizard-review__row">
                <span className="wizard-review__key">Mission</span>
                <span className="wizard-review__value" style={{whiteSpace:"pre-wrap"}}>{data.step2.mission}</span>
              </div>
            )}
            {data.step2.vision && (
              <div className="wizard-review__row">
                <span className="wizard-review__key">Vision</span>
                <span className="wizard-review__value" style={{whiteSpace:"pre-wrap"}}>{data.step2.vision}</span>
              </div>
            )}
          </div>
        </div>

        {/* Step 3 review */}
        <div className="wizard-review__section">
          <div className="wizard-review__section-header">
            <span className="wizard-review__section-title">Officers ({data.step3.officers.length})</span>
            <button type="button" className="wizard-review__edit-btn" onClick={() => onEditStep(3)}>Edit</button>
          </div>
          <div className="wizard-review__body">
            {data.step3.officers.length === 0 ? (
              <span className="wizard-review__value" style={{color:"#94a3b8",fontStyle:"italic"}}>No officers added.</span>
            ) : (
              <div className="wizard-review__officer-list">
                {data.step3.officers.map((o, i) => (
                  <div key={i} className="wizard-review__officer-item" style={{display:"flex",alignItems:"center",gap:12}}>
                    <Image unoptimized width={44} height={44}
                      src={o.image_url || "/images/officer-placeholder.png"}
                      alt={o.name}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: "50%",
                        objectFit: "cover",
                        border: "2px solid #e2e8f0",
                        flexShrink: 0,
                      }}
                    />
                    <span><strong>{o.name}</strong> — {o.category_type} (Term: {o.year_joined} – {o.year_end || "Present"})</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Step 4 review */}
        <div className="wizard-review__section">
          <div className="wizard-review__section-header">
            <span className="wizard-review__section-title">
              Activities ({data.step4.activities.length}) &amp; Announcements ({data.step4.announcements.length})
            </span>
            <button type="button" className="wizard-review__edit-btn" onClick={() => onEditStep(4)}>Edit</button>
          </div>
          <div className="wizard-review__body">
            {data.step4.activities.length > 0 && (
              <div className="wizard-review__row">
                <span className="wizard-review__key">Activities</span>
                <div className="wizard-review__activity-list">
                  {data.step4.activities.map((a, i) => (
                    <div key={i} className="wizard-review__officer-item">
                      <strong>{a.title}</strong> — {a.date}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {data.step4.announcements.length > 0 && (
              <div className="wizard-review__row">
                <span className="wizard-review__key">Announcements</span>
                <div className="wizard-review__announcement-list">
                  {data.step4.announcements.map((a, i) => (
                    <div key={i} className="wizard-review__officer-item">
                      <strong>{a.title}</strong> — {a.date}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {data.step4.activities.length === 0 && data.step4.announcements.length === 0 && (
              <span className="wizard-review__value" style={{color:"#94a3b8",fontStyle:"italic"}}>None added.</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import AdminTypewriterLoader from "../../lib/admin-loader/AdminTypewriterLoader";
import { applicantName, applicantEmail, documentLabels, reviewQueue, educationFields, experienceFields, missingReviewItems } from "./review";
import {
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  X,
  Building2,
  Mail,
  Phone,
  MapPin,
  ClipboardList,
  Download,
  AlertTriangle,
  FolderOpen,
  Printer
} from "lucide-react";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import type { MembershipApplication } from "../../lib/membership-types";
import {
  listMembershipApplications,
  updateMembershipApplicationStatus
} from "../../lib/membership-api";
import { gooeyToast } from "goey-toast";
import "goey-toast/styles.css";
import "./membership-applications.css";
import { adminDate } from "../admin-dates";
import "../admin-dashboard.css";

// ── Constants ───────────────────────────────────────────────────────────────

const categoryLabels: Record<string, string> = {
  life: "Life Member",
  institutional: "Institutional Member",
  associate: "Associate Member",
  regular: "Regular Member"
};

export default function MembershipApplicationsPage() {
  const [applications, setApplications] = useState<MembershipApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshedAt, setRefreshedAt] = useState<string | null>(null);
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  // Table filters
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const [search, setSearch] = useState("");
  const [oldestFirst, setOldestFirst] = useState(false);
  const [decision, setDecision] = useState<"approved" | "rejected" | null>(null);
  const [reason, setReason] = useState("");
  const [decisionError, setDecisionError] = useState("");
  const [reasonInvalid, setReasonInvalid] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  const decisionTitle = useRef<HTMLHeadingElement>(null);
  const reasonField = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { decisionTitle.current?.focus(); }, [decision]);
  useEffect(() => { if (reasonInvalid) reasonField.current?.focus(); }, [reasonInvalid]);

  // Load applications from API
  useEffect(() => {
    fetchApplications();
  }, []);

  useEffect(() => {
    if (!selectedAppId) return;
    const dialog = drawer.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [selectedAppId]);

  const fetchApplications = async () => {
    setIsLoading(true);
    try {
      const data = await listMembershipApplications();
      setApplications(data);
      setRefreshedAt(new Date().toISOString());
    } catch (err) {
      console.error(err);
      gooeyToast.error("Failed to load membership applications.");
    } finally {
      setIsLoading(false);
    }
  };

  const selectedApp = applications.find(app => app.id === selectedAppId) || null;

  const filteredApps = reviewQueue(applications, statusFilter, typeFilter, search, oldestFirst);
  const experience = selectedApp ? experienceFields(selectedApp) : [];
  const missing = selectedApp ? missingReviewItems(selectedApp) : [];

  // Infographic summary counts (based on full non-draft queue, not the filtered view)
  const queueStats = {
    total: applications.filter(a => a.status !== "draft").length,
    submitted: applications.filter(a => a.status === "submitted").length,
    underReview: applications.filter(a => a.status === "under_review").length,
    approved: applications.filter(a => a.status === "approved").length,
    rejected: applications.filter(a => a.status === "rejected").length,
  };

  const handleOpenReview = (appId: string) => {
    setSelectedAppId(appId);
    setDecision(null);
    setReason("");
    setDecisionError("");
    setReasonInvalid(false);
  };

  function closeReview() {
    drawer.current?.close();
    setSelectedAppId(null);
    if (!document.activeElement || document.activeElement === document.body) searchBox.current?.focus();
  }

  function cancelDecision() {
    setDecision(null);
    setDecisionError("");
    setReasonInvalid(false);
    const trigger = decision === "approved" ? ".decision-btn--approve" : ".decision-btn--reject";
    requestAnimationFrame(() => drawer.current?.querySelector<HTMLButtonElement>(trigger)?.focus());
  }

  const handlePrintAcroform = async (app: MembershipApplication) => {
    try {
      setIsGeneratingPdf(true);
      const { generateAcroform } = await import("../../lib/acroform-helper");
      await generateAcroform(app);
      gooeyToast.success("Official PDF generated. Download started.");
    } catch (err) {
      console.error(err);
      gooeyToast.error((err instanceof Error && err.message) || "Failed to generate official PDF form.");
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  async function confirmDecision() {
    if (!selectedApp || !decision || saving) return;
    if (decision === "rejected" && !reason.trim()) {
      if (reasonInvalid) reasonField.current?.focus();
      setReasonInvalid(true);
      return;
    }
    setSaving(true);
    setDecisionError("");
    try {
      const updated = await updateMembershipApplicationStatus(selectedApp.id, decision,
        decision === "rejected" ? reason.trim() : undefined);
      if (updated.id !== selectedApp.id || updated.status !== decision) {
        throw new Error("Couldn’t verify this decision. Refresh the queue before trying again.");
      }
      setApplications(prev => prev.map(app => app.id === selectedApp.id ? { ...app, ...updated } : app));
      closeReview();
      if (statusFilter !== "all" && statusFilter !== decision) searchBox.current?.focus();
      gooeyToast.success(decision === "approved" ? "Application approved." : "Application declined. Reason saved.");
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : "Couldn’t save the decision. Try again.");
    } finally {
      setSaving(false);
    }
  }

  // ── Status Stepper (derived from selectedApp) ───────────────────────────────

  const renderStatusStepper = (status: string) => {
    const isRejected = status === "rejected";
    const steps = [
      { key: "submitted", label: "Submitted", icon: FileText },
      { key: "under_review", label: "Review", icon: Eye },
      { key: isRejected ? "rejected" : "approved", label: isRejected ? "Rejected" : "Approved", icon: isRejected ? XCircle : CheckCircle },
    ];
    const order = ["submitted", "under_review", isRejected ? "rejected" : "approved"];
    const currentIndex = order.indexOf(status);

    return (
      <div className="status-stepper">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          const isActive = idx === currentIndex;
          const isComplete = idx < currentIndex;
          return (
            <div
              key={step.key}
              aria-current={isActive ? "step" : undefined}
              className={`status-step ${isActive ? (step.key === "rejected" ? "status-step--rejected" : "status-step--active") : ""} ${isComplete ? "status-step--complete" : ""}`}
            >
              <div className="status-step__icon"><Icon size={15} /></div>
              <span className="status-step__label">{step.label}</span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <AdminSidebarLayout
      pageClassName="applications-page"
      mainClassName="applications-main"
      title="Membership Applications"
      subtitle="Verify credentials and approve/reject registration submissions."
      eyebrow="Registrar Panel"
    >
      <div className="applications-content admin-records">
        {refreshedAt && (
          <>
            <p className="applications-scope">All time, excluding drafts · Refreshed {adminDate(refreshedAt, true)}</p>
            <div className="stats-grid" role="region" tabIndex={0} aria-label="Application totals">
              <div className="stat-card stat-card--total">
                <div className="stat-card__icon"><FileText size={18} /></div>
                <div className="stat-card__info">
                  <strong>{queueStats.total}</strong>
                  <span>Total</span>
                </div>
              </div>
              <div className="stat-card stat-card--pending">
                <div className="stat-card__icon"><Clock size={18} /></div>
                <div className="stat-card__info">
                  <strong>{queueStats.submitted}</strong>
                  <span>Submitted</span>
                </div>
              </div>
              <div className="stat-card stat-card--review">
                <div className="stat-card__icon"><Eye size={18} /></div>
                <div className="stat-card__info">
                  <strong>{queueStats.underReview}</strong>
                  <span>Under Review</span>
                </div>
              </div>
              <div className="stat-card stat-card--approved">
                <div className="stat-card__icon"><CheckCircle size={18} /></div>
                <div className="stat-card__info">
                  <strong>{queueStats.approved}</strong>
                  <span>Approved</span>
                </div>
              </div>
              <div className="stat-card stat-card--rejected">
                <div className="stat-card__icon"><XCircle size={18} /></div>
                <div className="stat-card__info">
                  <strong>{queueStats.rejected}</strong>
                  <span>Rejected</span>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Toolbar & Filters */}
        <div className="applications-toolbar">
          <div className="applications-count" role="status">
            {isLoading ? "Loading applications..." : !refreshedAt ? "Counts unavailable" : (
              <>Showing <strong>{filteredApps.length} of {queueStats.total}</strong> application{queueStats.total !== 1 ? "s" : ""}</>
            )}
          </div>

          <div className="applications-filters" role="group" aria-label="Application filters">
            <input className="applications-select" type="search" ref={searchBox}
              placeholder="Search name or email" aria-label="Search by applicant name or email"
              value={search} onChange={event => setSearch(event.target.value)} />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="applications-select"
              aria-label="Filter by Status"
            >
              <option value="all">All Statuses</option>
              <option value="submitted">Submitted</option>
              <option value="under_review">Under Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="applications-select"
              aria-label="Filter by Membership Classification"
            >
              <option value="all">All Classifications</option>
              <option value="life">Life Member</option>
              <option value="institutional">Institutional Member</option>
              <option value="associate">Associate Member</option>
              <option value="regular">Regular Member</option>
            </select>
            <select className="applications-select" aria-label="Sort by submission date"
              value={oldestFirst ? "oldest" : "newest"} onChange={event => setOldestFirst(event.target.value === "oldest")}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
            <button type="button" className="applications-reset" onClick={() => {
              setSearch(""); setStatusFilter("all"); setTypeFilter("all"); setOldestFirst(false);
              searchBox.current?.focus();
            }}>Clear filters</button>
          </div>
        </div>

        {/* Data Table */}
        <div className="table-container">
          {isLoading ? (
            <AdminTypewriterLoader label="Loading membership applications..." />
          ) : !refreshedAt ? (
            <p className="applications-scope" role="alert">
              Couldn’t load applications. <button type="button" onClick={fetchApplications}>Try again</button>
            </p>
          ) : (
            <table className="applications-table" role="table" aria-label="Applications moderation queue">
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col" role="columnheader">Applicant Name</th>
                  <th scope="col" role="columnheader">Email Address</th>
                  <th scope="col" role="columnheader">Membership Type</th>
                  <th scope="col" role="columnheader">Submitted Date</th>
                  <th scope="col" role="columnheader">Status</th>
                  <th scope="col" role="columnheader" style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {filteredApps.map((app) => {
                  const fullName = applicantName(app) || "Unnamed applicant";
                  const email = applicantEmail(app) || "Not provided";
                  const submittedDate = adminDate(app.submittedAt ?? null);

                  return (
                    <tr
                      key={app.id}
                      role="row"
                      onClick={(event) => {
                        event.currentTarget.querySelector<HTMLButtonElement>(".row-review-btn")?.focus();
                        handleOpenReview(app.id);
                      }}
                      className={selectedAppId === app.id ? "tr--selected" : ""}
                    >
                      <th scope="row" role="rowheader" data-label="Applicant">{fullName}</th>
                      <td data-label="Email" role="cell">{email}</td>
                      <td data-label="Type" role="cell" style={{ textTransform: "capitalize" }}>{categoryLabels[app.membershipType.toLowerCase()] || app.membershipType}</td>
                      <td data-label="Date" role="cell">{submittedDate}</td>
                      <td data-label="Status" role="cell">
                        <span className={`status-badge status-badge--${app.status}`}>
                          {app.status.replace("_", " ")}
                        </span>
                      </td>
                      <td role="cell" className="table-actions-cell" style={{ textAlign: "right" }}>
                        <button
                          type="button"
                          className="row-review-btn"
                          aria-label={'Review application from ' + fullName}
                          aria-haspopup="dialog"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenReview(app.id);
                          }}
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filteredApps.length === 0 && (
                  <tr role="row">
                    <td colSpan={6} role="cell" className="applications-empty-cell">
                      <ClipboardList size={32} style={{ margin: "0 auto 12px", opacity: 0.5 }} />
                      <p>No membership applications found in the selected queue.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {selectedApp && (
        <dialog ref={drawer} className="detail-drawer admin-records" aria-labelledby="detail-drawer-title"
          onCancel={event => {
            event.preventDefault();
            if (!saving) {
              if (decision) cancelDecision();
              else closeReview();
            }
          }}
          onClick={event => {
            if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left && !saving) closeReview();
          }}>
          <div className="detail-drawer__header">
            <div>
              <span className={`status-badge status-badge--${selectedApp.status}`} style={{ marginBottom: "6px" }}>
                {selectedApp.status.replace("_", " ")}
              </span>
              <h3 className="detail-drawer__title" id="detail-drawer-title">
                {applicantName(selectedApp) || "Unnamed applicant"}
              </h3>
            </div>
            <button
              type="button"
              className="detail-drawer__close"
              onClick={closeReview} disabled={saving}
              aria-label="Close drawer"
            >
              <X size={20} />
            </button>
          </div>

          <div className="detail-drawer__body" tabIndex={0} role="region" aria-label="Application details">
            {renderStatusStepper(selectedApp.status)}
            <p className="applications-scope">Submitted {adminDate(selectedApp.submittedAt ?? null, true)}</p>
            {missing.length > 0 && (
              <div className="review-missing">
                <strong>Missing information</strong>
                <ul>{missing.map(item => <li key={item}>{item}</li>)}</ul>
              </div>
            )}

            {/* 1. Contact Information (icon rows) */}
            <section className="detail-section">
              <div className="detail-section__title">
                <Mail size={13} /> Contact Information
              </div>
              <div className="contact-row-list">
                <div className="contact-row">
                  <Mail size={15} />
                  <span><strong>Email:</strong> {applicantEmail(selectedApp) || "Not provided"}</span>
                </div>
                <div className="contact-row">
                  <Phone size={15} />
                  <span>
                    <strong>Mobile:</strong> {
                      (selectedApp.membershipType?.toLowerCase() === "institutional"
                        ? selectedApp.profileData?.phone
                        : (selectedApp.profileData?.telMobileNo || selectedApp.profileData?.phone)) || "Not provided"
                    }
                  </span>
                </div>
                <div className="contact-row">
                  <Phone size={15} />
                  <span>
                    <strong>Tel:</strong> {
                      (selectedApp.membershipType?.toLowerCase() === "institutional"
                        ? selectedApp.profileData?.telMobileNo
                        : selectedApp.profileData?.telephoneNo) || "Not provided"
                    }
                  </span>
                </div>
                <div className="contact-row">
                  <MapPin size={15} />
                  <span>{selectedApp.profileData?.homeAddress || selectedApp.profileData?.institutionAddress || "Not provided"}</span>
                  {selectedApp.profileData?.region && (
                    <span className="contact-row__region">{selectedApp.profileData.region}</span>
                  )}
                </div>
              </div>

            </section>

            <section className="detail-section">
              <h4 className="detail-section__title">
                <Building2 size={16} /> {categoryLabels[selectedApp.membershipType.toLowerCase()]} details
              </h4>
              <dl className="detail-grid">
                {[...educationFields(selectedApp), ...experience].map(([label, value]) => (
                  <div className="detail-block" key={label}>
                    <dt className="detail-block__label">{label}</dt>
                    <dd className="detail-block__value" style={{ whiteSpace: "pre-wrap" }}>
                      {value === 0 ? 0 : value || "Not provided"}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            {selectedApp.referencesData?.characterReferences?.length || selectedApp.referencesData?.regionalChapterBoardReference ? (
                <section className="detail-section">
                  <div className="detail-section__title">Endorsement References</div>
                  <div className="detail-grid" style={{ marginBottom: "16px" }}>
                    {selectedApp.referencesData?.characterReferences?.map((r, idx) => (
                      <div key={idx} style={{ padding: "12px", background: "var(--af-cream)", borderRadius: "8px" }}>
                        <div style={{ fontWeight: "bold", fontSize: "14px" }}>Character Reference #{idx + 1}: {r.name}</div>
                        {r.position && <div style={{ fontSize: "14px", color: "var(--admin-muted)" }}>Position: {r.position}</div>}
                        <div style={{ fontSize: "14px", color: "var(--admin-muted)", marginTop: "4px" }}>Address: {r.address}</div>
                      </div>
                    ))}
                  </div>
                  {selectedApp.referencesData?.regionalChapterBoardReference && (
                    <div style={{ padding: "12px", background: "var(--af-cream)", borderRadius: "8px" }}>
                      <div style={{ fontWeight: "bold", fontSize: "14px" }}>Regional Chapter Board Endorsement</div>
                      <div style={{ fontSize: "14px", color: "var(--admin-muted)" }}>Name: {selectedApp.referencesData.regionalChapterBoardReference.name}</div>
                      <div style={{ fontSize: "14px", color: "var(--admin-muted)", marginTop: "4px" }}>Address: {selectedApp.referencesData.regionalChapterBoardReference.address}</div>
                    </div>
                  )}
                </section>
            ) : (
              (selectedApp.referencesData?.ref1Name || selectedApp.referencesData?.ref2Name) && (
                <section className="detail-section">
                  <div className="detail-section__title">Endorsement References</div>
                  <div className="detail-grid">
                    {selectedApp.referencesData?.ref1Name && (
                      <div style={{ padding: "12px", background: "var(--af-cream)", borderRadius: "8px" }}>
                        <div style={{ fontWeight: "bold", fontSize: "14px" }}>{selectedApp.referencesData.ref1Name}</div>
                        <div style={{ fontSize: "14px", color: "var(--admin-muted)" }}>{selectedApp.referencesData.ref1Position}</div>
                        <div style={{ fontSize: "14px", color: "var(--admin-muted)", marginTop: "4px" }}>{selectedApp.referencesData.ref1Address}</div>
                      </div>
                    )}
                    {selectedApp.referencesData?.ref2Name && (
                      <div style={{ padding: "12px", background: "var(--af-cream)", borderRadius: "8px" }}>
                        <div style={{ fontWeight: "bold", fontSize: "14px" }}>{selectedApp.referencesData.ref2Name}</div>
                        <div style={{ fontSize: "14px", color: "var(--admin-muted)" }}>{selectedApp.referencesData.ref2Position}</div>
                        <div style={{ fontSize: "14px", color: "var(--admin-muted)", marginTop: "4px" }}>{selectedApp.referencesData.ref2Address}</div>
                      </div>
                    )}
                  </div>
                </section>
              )
            )}

            {/* 5. Classification Details */}
            <section className="detail-section">
              <div className="detail-section__title">Membership Selection &amp; Fee</div>
              <div className="detail-grid">
                <div className="detail-block">
                  <div className="detail-block__label">Classification</div>
                  <div className="detail-block__value" style={{ fontWeight: "bold" }}>
                    {categoryLabels[selectedApp.membershipType.toLowerCase()] || selectedApp.membershipType}
                  </div>
                </div>
                <div className="detail-block">
                  <div className="detail-block__label">Calculated Registration Fee</div>
                  <div className="detail-block__value" style={{ fontWeight: "bold", color: "var(--admin-navy)" }}>
                    ₱{Number(selectedApp.feeAmount).toLocaleString()}
                  </div>
                </div>
              </div>
            </section>

            {/* 6. Uploaded Document Credentials */}
            <section className="detail-section">
              <div className="detail-section__title">
                <FolderOpen size={13} /> Uploaded Documents
              </div>
              <div>
                {(selectedApp.documents || []).length === 0 ? ( // 🆕 fall back to [] so a partial API response can't crash the render
                  <p style={{ color: "var(--admin-muted)", fontStyle: "italic", fontSize: "14px" }}>No documents uploaded.</p>
                ) : (
                  (selectedApp.documents || []).map((doc) => ( // 🆕 same fallback here
                    <div key={doc.id} className="detail-doc-item">
                      <FileText size={18} style={{ color: "var(--admin-blue)", flexShrink: 0 }} />
                      <div style={{ flexGrow: 1, minWidth: 0 }}>
                        <div style={{ fontSize: "14px", fontWeight: "bold" }}>
                          {documentLabels[doc.documentType] || doc.documentType}
                        </div>
                        <div style={{ fontSize: "14px", color: "var(--admin-muted)" }}>
                          {doc.fileName}
                        </div>
                      </div>
                      <a
                        href={doc.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="detail-doc-item__link"
                      >
                        <Download size={12} /> View File
                      </a>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Rejection Audit feedback log */}
            {selectedApp.status === "rejected" && selectedApp.rejectionReason && (
              <section className="detail-section rejection-note">
                <div className="detail-block__label rejection-note__label">
                  <AlertTriangle size={14} /> Rejection Reason Feedback
                </div>
                <p className="rejection-note__text">
                  {selectedApp.rejectionReason}
                </p>
              </section>
            )}
          </div>

          {/* Actions Footer */}
          <div className="decision-block">
            {!decision ? (
              <div className="decision-actions">
                <button type="button" className="decision-btn decision-btn--reject"
                  disabled={selectedApp.status === "rejected"}
                  onClick={() => { setDecision("rejected"); setReason(""); }}>
                  <XCircle size={17} /> Decline
                </button>
                <button type="button" className="decision-btn decision-btn--print"
                  onClick={() => handlePrintAcroform(selectedApp)} disabled={isGeneratingPdf}>
                  <Printer size={17} /> {isGeneratingPdf ? "Generating…" : "Download form"}
                </button>
                <button type="button" className="decision-btn decision-btn--approve"
                  disabled={selectedApp.status === "approved"} onClick={() => setDecision("approved")}>
                  <CheckCircle size={17} /> Approve
                </button>
              </div>
            ) : (
              <div className="decision-confirm">
                <h3 tabIndex={-1} ref={decisionTitle}>
                  {decision === "approved" ? "Approve" : "Decline"} {applicantName(selectedApp) || "this application"}?
                </h3>
                <p>{decision === "approved"
                  ? "This marks the application approved and clears any previous decline reason. It does not create an account."
                  : "This marks the application rejected and saves the reason with the application. No email will be sent."}</p>
                {decision === "rejected" && <>
                  <label htmlFor="rejection-reason" className="decision-reason-label">Reason for declining (required)</label>
                  <textarea className="decision-reason-textarea" id="rejection-reason" ref={reasonField} required disabled={saving}
                    aria-invalid={reasonInvalid} aria-describedby={reasonInvalid ? "rejection-reason-error" : undefined}
                    value={reason} onChange={event => { setReason(event.target.value); setReasonInvalid(false); setDecisionError(""); }} />
                  {reasonInvalid && <p role="alert" className="decision-error" id="rejection-reason-error">
                    Enter a reason for declining this application.
                  </p>}
                </>}
                {decisionError && <p role="alert" className="decision-error">{decisionError}</p>}
                <div className="decision-actions">
                  <button type="button" className="decision-btn decision-btn--cancel" disabled={saving} onClick={cancelDecision}>Cancel</button>
                  <button type="button" disabled={saving} onClick={confirmDecision}
                    className={"decision-btn decision-btn--" + (decision === "approved" ? "approve" : "confirm-reject")}>
                    {saving ? "Saving…" : decision === "approved" ? "Confirm approval" : "Confirm decline"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </dialog>
      )}
    </AdminSidebarLayout>
  );
}

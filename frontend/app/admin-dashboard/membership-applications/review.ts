import type { MembershipApplication } from "../../lib/membership-types";

export const documentLabels: Record<string, string> = {
  registrar_certification: "Registrar certification of enrolment",
  active_member_id: "Active-member ID or certification",
  degree_proof: "Proof of graduate degree",
  current_enrollment_proof: "Proof of graduate enrollment",
  photo_1x1: "1×1 photo",
};

export function applicantName({ profileData: profile }: MembershipApplication) {
  return profile?.fullName?.trim() || profile?.name?.trim() || profile?.collegeUniversityName?.trim()
    || [profile?.firstName, profile?.lastName].filter(Boolean).join(" ").trim();
}

export function applicantEmail({ profileData: profile }: MembershipApplication) {
  return profile?.email?.trim() || profile?.emailAddress?.trim() || "";
}

export function reviewQueue(apps: MembershipApplication[], status: string, type: string, search: string, oldestFirst: boolean) {
  const query = search.trim().toLowerCase();
  return apps.filter(app => app.status !== "draft"
    && (status === "all" || app.status === status)
    && (type === "all" || app.membershipType.toLowerCase() === type)
    && (!query || [applicantName(app), applicantEmail(app)].some(text => text.toLowerCase().includes(query))))
    .sort((a, b) => {
      const left = Date.parse(a.submittedAt ?? "");
      const right = Date.parse(b.submittedAt ?? "");
      if (!Number.isFinite(left) || !Number.isFinite(right)) return Number.isFinite(right) ? 1 : Number.isFinite(left) ? -1 : 0;
      return oldestFirst ? left - right : right - left;
    });
}

type ReviewField = [label: string, value: string | number | undefined];

export function educationFields(app: MembershipApplication): ReviewField[] {
  const type = app.membershipType.toLowerCase();
  const edu = app.educationJobData;
  if (type === "institutional") {
    return [
      ["President", app.profileData?.presidentName],
      ["Graduate school head", app.profileData?.deanHeadGraduateSchool],
      ["Graduate faculty", edu?.totalGraduateFaculty],
      ["Current enrollment", edu?.currentEnrollmentCount ?? app.profileData?.enrolleeCount],
      ["Enrollment period", edu?.enrollmentYearRange],
      ["Undergraduate programs", edu?.educationCoursesOffered?.join(", ")],
      ["Graduate programs", edu?.graduateCoursesOffered?.join(", ")],
    ];
  }
  if (type === "associate") {
    return [
      ["Graduate school", edu?.currentGraduateSchool],
      ["Degree program", edu?.degreeProgram],
      ["Undergraduate institution", edu?.institution],
      ["Expected graduation year", edu?.expectedGraduationYear],
      ["Academic status", (edu?.currentAcademicStatus || edu?.currentEnrollmentStatus)?.replaceAll("_", " ")],
    ];
  }
  // Older forms used institution for employment and degreeInstitution for the degree.
  return [
    ["Employer", edu?.whereEmployed || (edu?.degreeInstitution ? edu.institution : undefined)],
    ["Office address", edu?.businessAddress || edu?.address],
    ["Position", edu?.presentPosition],
    ["Highest degree", edu?.degreeObtained],
    ["Specialization", edu?.specialization],
    ["Degree-granting institution", edu?.degreeInstitution || edu?.institution],
    ["Year obtained", edu?.yearObtained],
  ];
}

export function experienceFields(app: MembershipApplication): ReviewField[] {
  const exp = app.experienceData;
  const edu = app.educationJobData;
  const fields: ReviewField[] = [];
  if (app.membershipType.toLowerCase() === "life") fields.push(["Years active in PAGE", exp?.yearsActiveInPAGE]);
  if (edu?.accreditationDetails) fields.push(["Accreditation", edu.accreditationDetails]);
  if (edu?.researchInterests) fields.push(["Research interests", edu.researchInterests]);
  if (exp?.relevantActivities) fields.push(["Activities", exp.relevantActivities]);
  if (!exp) return fields;
  const history = (entries: typeof exp.teachingExperience) => entries?.map(entry =>
    [entry.role, entry.institution, [entry.fromYear, entry.toYear].filter(Boolean).join("–")].filter(Boolean).join(" · ")
  ).filter(Boolean).join("\n");
  const teaching = history(exp.teachingExperience) || [exp.teachingExp, exp.teachingInst, exp.teachingFrom, exp.teachingTo].filter(Boolean).join(" · ");
  const administration = history(exp.administrativeExperience) || [exp.adminExp, exp.adminInst, exp.adminFrom, exp.adminTo].filter(Boolean).join(" · ");
  const publications = exp.recentPublications?.join("\n") || [exp.pub1, exp.pub2, exp.pub3, exp.pub4].filter(Boolean).join("\n");
  const affiliations = exp.professionalAffiliations?.join("\n") || exp.professionalMemberships?.join("\n") ||
    [exp.assoc1, exp.assoc2, exp.assoc3].filter(Boolean).join("\n");
  if (teaching) fields.push(["Teaching history", teaching]);
  if (administration) fields.push(["Administration", administration]);
  if (publications) fields.push(["Publications", publications]);
  if (affiliations) fields.push(["Professional affiliations", affiliations]);
  return fields;
}

export function missingReviewItems(app: MembershipApplication) {
  const profile = app.profileData;
  const missing: string[] = [];
  if (!applicantName(app)) missing.push("Applicant name");
  if (!applicantEmail(app)) missing.push("Email address");
  if (!(profile?.phone || profile?.telMobileNo || profile?.telephoneNo)) missing.push("Contact number");
  if (!(profile?.homeAddress || profile?.institutionAddress)) missing.push("Address");
  if (!Number.isFinite(Date.parse(app.submittedAt ?? ""))) missing.push("Submission date");
  const type = app.membershipType.toLowerCase();
  for (const [label, value] of educationFields(app)) {
    if (value == null || !String(value).trim()) missing.push(label);
  }
  if (type === "life" && app.experienceData?.yearsActiveInPAGE == null) missing.push("Years active in PAGE");
  const refs = app.referencesData;
  if (type !== "institutional") {
    const complete = refs?.characterReferences?.filter(ref => ref.name && ref.position && ref.address).length ?? 0;
    if (complete < 2 && !(refs?.ref1Name && refs.ref2Name)) missing.push("Two complete character references");
    if (!refs?.regionalChapterBoardReference?.name || !refs.regionalChapterBoardReference.address) missing.push("Regional Chapter endorsement");
  }
  const required = type === "institutional" ? ["registrar_certification"] : ["photo_1x1"];
  if (type === "life") required.push("active_member_id");
  if (type === "associate") required.push("current_enrollment_proof");
  for (const key of required) {
    if (!app.documents?.some(doc => doc.documentType === key && doc.fileUrl?.trim())) missing.push(documentLabels[key]);
  }
  return missing;
}

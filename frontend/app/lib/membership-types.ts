export interface MembershipCategory {
  id: 'life' | 'institutional' | 'associate' | 'regular';
  name: string;
  description: string;
  annualFee: string;
  requirements: string[];
}

export interface CommonProfileData {
  fullName: string;
  email: string;
  phone: string;
  region: string;
  homeAddress: string;
}

export interface InstitutionalProfileData extends CommonProfileData {
  enrolleeCount: number;
}

export interface CommonEducationJobData {
  institution: string;
  address: string;
  presentPosition: string;
}

export interface AcademicEducationJobData extends CommonEducationJobData {
  degreeObtained: string;
  specialization: string;
  degreeInstitution: string;
  yearObtained: string;
}

export interface AssociateEducationJobData extends CommonEducationJobData {
  currentEnrollmentStatus: string;
  expectedGraduationYear: string;
}

export interface InstitutionalEducationJobData extends CommonEducationJobData {
  accreditationDetails: string;
}

export interface ApplicationFormState {
  fullName: string;
  email: string;
  phone: string;
  telephoneNo?: string;
  institution: string;
  address: string;
  membershipType: 'life' | 'institutional' | 'associate' | 'regular' | null;
  documents: Record<string, { name: string; size?: number; url?: string } | File | null>;
  
  region?: string;
  homeAddress?: string;
  whereEmployed?: string;
  businessAddress?: string;
  presentPosition?: string;
  
  // Institutional
  enrolleeCount?: string;
  accreditationDetails?: string;
  collegeUniversityName?: string;
  institutionAddress?: string;
  presidentName?: string;
  deanHeadGraduateSchool?: string;
  educationCoursesOffered?: string[];
  graduateCoursesOffered?: string[];
  totalGraduateFaculty?: string;
  currentEnrollmentCount?: string;
  enrollmentYearRange?: string;
  professionalAffiliations?: string[];

  // Regular/Life
  degreeObtained?: string;
  specialization?: string;
  degreeInstitution?: string;
  yearObtained?: string;
  
  // Associate
  currentEnrollmentStatus?: string;
  expectedGraduationYear?: string;
  currentGraduateSchool?: string;
  degreeProgram?: string;
  currentAcademicStatus?: string;
  researchInterests?: string;
  
  // Life
  yearsActiveInPAGE?: string;
  teachingExperience?: { role: string; institution: string; fromYear: string; toYear: string }[];
  administrativeExperience?: { role: string; institution: string; fromYear: string; toYear: string }[];
  recentPublications?: string[];
  professionalMemberships?: string[];
  characterReferences?: { name: string; position: string; address: string }[];
  regionalChapterBoardReference?: { name: string; address: string };
  name?: string;
  telMobileNo?: string;
  emailAddress?: string;

  teachingExp?: string;
  teachingInst?: string;
  teachingFrom?: string;
  teachingTo?: string;
  
  adminExp?: string;
  adminInst?: string;
  adminFrom?: string;
  adminTo?: string;
  
  pub1?: string;
  pub2?: string;
  pub3?: string;
  pub4?: string;
  
  assoc1?: string;
  assoc2?: string;
  assoc3?: string;
  
  ref1Name?: string;
  ref1Position?: string;
  ref1Address?: string;
  
  ref2Name?: string;
  ref2Position?: string;
  ref2Address?: string;
}

export interface ApplicationStatus {
  id: string;
  submittedAt: string;
  membershipType: string;
  currentStage: number; // 0 to 3
  stages: {
    label: string;
    description: string;
    timestamp: string | null;
  }[];
}

export interface MembershipApplicationDocument {
  id: string;
  applicationId: string;
  documentType: string;
  fileUrl: string;
  fileName: string;
  uploadedAt: string;
}

type ProfileData = Partial<Pick<ApplicationFormState,
  | 'fullName' | 'name' | 'email' | 'emailAddress' | 'phone' | 'telMobileNo'
  | 'telephoneNo' | 'region' | 'homeAddress' | 'collegeUniversityName'
  | 'institutionAddress' | 'presidentName' | 'deanHeadGraduateSchool'
>> & {
  firstName?: string;
  lastName?: string;
  enrolleeCount?: string | number;
};

type EducationJobData = Partial<Pick<ApplicationFormState,
  | 'institution' | 'address' | 'whereEmployed' | 'businessAddress' | 'presentPosition'
  | 'degreeObtained' | 'specialization' | 'degreeInstitution' | 'yearObtained'
  | 'accreditationDetails' | 'educationCoursesOffered' | 'graduateCoursesOffered'
  | 'enrollmentYearRange' | 'currentEnrollmentStatus' | 'expectedGraduationYear'
  | 'currentGraduateSchool' | 'degreeProgram' | 'currentAcademicStatus' | 'researchInterests'
>> & {
  totalGraduateFaculty?: string | number;
  currentEnrollmentCount?: string | number;
};

type ExperienceData = Pick<ApplicationFormState,
  | 'teachingExperience' | 'administrativeExperience' | 'recentPublications'
  | 'professionalMemberships' | 'professionalAffiliations'
  | 'teachingExp' | 'teachingInst' | 'teachingFrom' | 'teachingTo'
  | 'adminExp' | 'adminInst' | 'adminFrom' | 'adminTo'
  | 'pub1' | 'pub2' | 'pub3' | 'pub4' | 'assoc1' | 'assoc2' | 'assoc3'
> & {
  yearsActiveInPAGE?: string | number;
  relevantActivities?: string;
};

type ReferencesData = Pick<ApplicationFormState,
  | 'characterReferences' | 'regionalChapterBoardReference'
  | 'ref1Name' | 'ref1Position' | 'ref1Address' | 'ref2Name' | 'ref2Position' | 'ref2Address'
> & { privacyPolicyConsent?: boolean };

export interface MembershipApplication {
  id: string;
  membershipType: MembershipCategory['id'] | Uppercase<MembershipCategory['id']>;
  status: 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected';
  currentStep: number;
  profileData: ProfileData | null;
  educationJobData: EducationJobData | null;
  experienceData: ExperienceData | null;
  referencesData: ReferencesData | null;
  feeAmount: number | string;
  applicantId?: number | null;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string | null;
  rejectionReason?: string | null;
  documents: MembershipApplicationDocument[];
}


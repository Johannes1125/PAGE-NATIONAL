-- Reconcile the tracked migrations with the schema. Databases previously
-- updated with db push may already have some of these objects and data.
BEGIN;

DO $$
BEGIN
    IF to_regtype(format('%I.%I', current_schema(), 'MembershipType')) IS NULL THEN
        CREATE TYPE "MembershipType" AS ENUM ('LIFE', 'REGULAR', 'ASSOCIATE', 'INSTITUTIONAL');
    END IF;

    IF to_regtype(format('%I.%I', current_schema(), 'MembershipApplicationStatus')) IS NULL THEN
        CREATE TYPE "MembershipApplicationStatus" AS ENUM ('draft', 'submitted', 'under_review', 'approved', 'rejected');
    END IF;

    IF to_regtype(format('%I.%I', current_schema(), 'MembershipDocumentType')) IS NULL THEN
        CREATE TYPE "MembershipDocumentType" AS ENUM (
            'registrar_certification', 'id_card_photo', 'proof_of_payment', 'transcript',
            'active_member_id', 'degree_proof', 'current_enrollment_proof', 'photo_1x1', 'other'
        );
    END IF;
END
$$;

ALTER TABLE "NationalOfficer"
    ADD COLUMN IF NOT EXISTS "imageUrl" TEXT,
    ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'active';

ALTER TABLE "SecRegistration"
    ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'active',
    ALTER COLUMN "registrationName" DROP NOT NULL,
    ALTER COLUMN "registrationNumber" DROP NOT NULL,
    ALTER COLUMN "dateOfIncorporation" DROP NOT NULL,
    ALTER COLUMN "exemptionCategory" DROP NOT NULL;

ALTER TABLE "about_page_documents"
    ADD COLUMN IF NOT EXISTS "status" VARCHAR(255) NOT NULL DEFAULT 'active';

ALTER TABLE "bir_certifications"
    ADD COLUMN IF NOT EXISTS "receiptUrl" TEXT,
    ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'active',
    ALTER COLUMN "registrationName" DROP NOT NULL,
    ALTER COLUMN "tinNumber" DROP NOT NULL,
    ALTER COLUMN "certificationNumber" DROP NOT NULL,
    ALTER COLUMN "exemptionCategory" DROP NOT NULL,
    ALTER COLUMN "dateOfIssuance" DROP NOT NULL;

ALTER TABLE "cbl_articles"
    ADD COLUMN IF NOT EXISTS "status" VARCHAR(255) NOT NULL DEFAULT 'active';

ALTER TABLE "cbl_governance_documents"
    ADD COLUMN IF NOT EXISTS "status" VARCHAR(255) NOT NULL DEFAULT 'active';

ALTER TABLE "chapter_officers"
    ADD COLUMN IF NOT EXISTS "image_url" VARCHAR(500),
    ADD COLUMN IF NOT EXISTS "year_end" INTEGER;

ALTER TABLE "historical_records"
    ADD COLUMN IF NOT EXISTS "status" VARCHAR(255) NOT NULL DEFAULT 'active';

ALTER TABLE "page_logos"
    ADD COLUMN IF NOT EXISTS "status" VARCHAR(255) NOT NULL DEFAULT 'active';

CREATE TABLE IF NOT EXISTS "membership_applications" (
    "id" UUID NOT NULL,
    "membershipType" "MembershipType" NOT NULL,
    "status" "MembershipApplicationStatus" NOT NULL DEFAULT 'draft',
    "currentStep" INTEGER NOT NULL DEFAULT 1,
    "profileData" JSONB,
    "educationJobData" JSONB,
    "experienceData" JSONB,
    "referencesData" JSONB,
    "feeAmount" DECIMAL(10,2) NOT NULL,
    "applicantId" BIGINT,
    "createdAt" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" TIMESTAMP(0),
    "rejectionReason" TEXT,

    CONSTRAINT "membership_applications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "membership_application_documents" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "documentType" "MembershipDocumentType" NOT NULL,
    "fileUrl" VARCHAR(500) NOT NULL,
    "fileName" VARCHAR(255) NOT NULL,
    "filePublicId" VARCHAR(255),
    "uploadedAt" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "membership_application_documents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "notifications" (
    "id" VARCHAR(255) NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "sourceId" VARCHAR(255) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "notifications_type_sourceId_idx" ON "notifications"("type", "sourceId");
CREATE INDEX IF NOT EXISTS "notifications_isDeleted_isRead_idx" ON "notifications"("isDeleted", "isRead");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'membership_applications'::regclass
          AND conname = 'membership_applications_applicantId_fkey'
    ) THEN
        ALTER TABLE "membership_applications"
            ADD CONSTRAINT "membership_applications_applicantId_fkey"
            FOREIGN KEY ("applicantId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'membership_application_documents'::regclass
          AND conname = 'membership_application_documents_applicationId_fkey'
    ) THEN
        ALTER TABLE "membership_application_documents"
            ADD CONSTRAINT "membership_application_documents_applicationId_fkey"
            FOREIGN KEY ("applicationId") REFERENCES "membership_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END
$$;

COMMIT;

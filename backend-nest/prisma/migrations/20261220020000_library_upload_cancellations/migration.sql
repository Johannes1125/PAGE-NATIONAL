BEGIN;

-- Remember a removal even if the corresponding upload has not committed yet.
CREATE TABLE "library_upload_cancellations" (
    "uploadedBy" BIGINT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "uploadId" UUID NOT NULL,
    "cancelledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("uploadedBy", "uploadId")
);

CREATE INDEX "library_upload_cancellations_cancelledAt_idx"
    ON "library_upload_cancellations"("cancelledAt");

COMMIT;

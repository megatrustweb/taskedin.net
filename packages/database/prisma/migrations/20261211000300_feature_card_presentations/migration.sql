CREATE TABLE "FeatureCardPresentation" (
    "id" TEXT NOT NULL,
    "featureId" TEXT NOT NULL,
    "preset" TEXT NOT NULL CHECK ("preset" IN ('showcaseSlider', 'featuresWheelV2', 'capabilityColumns')),
    "contentAr" JSONB NOT NULL,
    "contentEn" JSONB NOT NULL,
    CONSTRAINT "FeatureCardPresentation_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FeatureCardPresentation_featureId_idx" ON "FeatureCardPresentation"("featureId");

ALTER TABLE "FeatureCardPresentation" ADD CONSTRAINT "FeatureCardPresentation_featureId_fkey"
    FOREIGN KEY ("featureId") REFERENCES "Feature"("id") ON DELETE CASCADE ON UPDATE CASCADE;

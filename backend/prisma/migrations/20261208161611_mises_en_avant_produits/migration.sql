-- CreateEnum
CREATE TYPE "MiseEnAvant" AS ENUM ('NOUVEAUTE', 'COUP_DE_COEUR', 'A_DECOUVRIR');

-- AlterTable
ALTER TABLE "produit" ADD COLUMN     "mise_en_avant" "MiseEnAvant";

-- CreateIndex
CREATE INDEX "produit_organisation_id_mise_en_avant_idx" ON "produit"("organisation_id", "mise_en_avant");

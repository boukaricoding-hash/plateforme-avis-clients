/*
  Warnings:

  - The values [PRETE,LIVREE] on the enum `StatutCommande` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `disponible` on the `produit` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[cle_idempotence]` on the table `commande` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "StatutCommande_new" AS ENUM ('NOUVELLE', 'EN_PREPARATION', 'SERVIE', 'ANNULEE');
ALTER TABLE "public"."commande" ALTER COLUMN "statut" DROP DEFAULT;
ALTER TABLE "commande" ALTER COLUMN "statut" TYPE "StatutCommande_new" USING ("statut"::text::"StatutCommande_new");
ALTER TABLE "commande_suivi" ALTER COLUMN "ancien_statut" TYPE "StatutCommande_new" USING ("ancien_statut"::text::"StatutCommande_new");
ALTER TABLE "commande_suivi" ALTER COLUMN "nouveau_statut" TYPE "StatutCommande_new" USING ("nouveau_statut"::text::"StatutCommande_new");
ALTER TYPE "StatutCommande" RENAME TO "StatutCommande_old";
ALTER TYPE "StatutCommande_new" RENAME TO "StatutCommande";
DROP TYPE "public"."StatutCommande_old";
ALTER TABLE "commande" ALTER COLUMN "statut" SET DEFAULT 'NOUVELLE';
COMMIT;

-- AlterTable
ALTER TABLE "avis" ADD COLUMN     "consentement_publication" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "prenom_affiche" TEXT,
ADD COLUMN     "publie_le" TIMESTAMP(3),
ADD COLUMN     "publie_par_id" UUID;

-- AlterTable
ALTER TABLE "commande" ADD COLUMN     "cle_idempotence" TEXT,
ADD COLUMN     "dernier_rappel_le" TIMESTAMP(3),
ADD COLUMN     "nombre_rappels" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "remarque" TEXT;

-- AlterTable
ALTER TABLE "organisation" ADD COLUMN     "avis_actif" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "catalogue_actif" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "intervalle_rappel_minutes" INTEGER NOT NULL DEFAULT 30;

-- AlterTable
ALTER TABLE "produit" DROP COLUMN "disponible",
ADD COLUMN     "actif" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "en_rupture" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "avis_organisation_id_publie_le_idx" ON "avis"("organisation_id", "publie_le");

-- CreateIndex
CREATE INDEX "avis_publie_par_id_idx" ON "avis"("publie_par_id");

-- CreateIndex
CREATE UNIQUE INDEX "commande_cle_idempotence_key" ON "commande"("cle_idempotence");

-- CreateIndex
CREATE INDEX "commande_statut_dernier_rappel_le_idx" ON "commande"("statut", "dernier_rappel_le");

-- AddForeignKey
ALTER TABLE "avis" ADD CONSTRAINT "avis_publie_par_id_fkey" FOREIGN KEY ("publie_par_id") REFERENCES "utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

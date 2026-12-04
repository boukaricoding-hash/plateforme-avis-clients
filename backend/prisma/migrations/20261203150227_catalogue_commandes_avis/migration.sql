/*
  Warnings:

  - A unique constraint covering the columns `[commande_id,produit_id]` on the table `avis` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "StatutCommande" AS ENUM ('NOUVELLE', 'EN_PREPARATION', 'PRETE', 'LIVREE', 'ANNULEE');

-- AlterTable
ALTER TABLE "avis" ADD COLUMN     "commande_id" UUID,
ADD COLUMN     "produit_id" UUID;

-- AlterTable
ALTER TABLE "organisation" ADD COLUMN     "compteur_commandes" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "categorie_produit" (
    "id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMP(3) NOT NULL,
    "supprime_le" TIMESTAMP(3),

    CONSTRAINT "categorie_produit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "produit" (
    "id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "categorie_id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "prix" INTEGER NOT NULL,
    "disponible" BOOLEAN NOT NULL DEFAULT true,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMP(3) NOT NULL,
    "supprime_le" TIMESTAMP(3),

    CONSTRAINT "produit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "image_produit" (
    "id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "produit_id" UUID NOT NULL,
    "chemin" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "image_produit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commande" (
    "id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "site_id" UUID NOT NULL,
    "point_contact_id" UUID,
    "numero" INTEGER NOT NULL,
    "statut" "StatutCommande" NOT NULL DEFAULT 'NOUVELLE',
    "client_nom" TEXT,
    "client_tel" TEXT,
    "total" INTEGER NOT NULL DEFAULT 0,
    "jeton_suivi_hash" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "commande_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commande_ligne" (
    "id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "commande_id" UUID NOT NULL,
    "produit_id" UUID NOT NULL,
    "nom_produit" TEXT NOT NULL,
    "prix_unitaire" INTEGER NOT NULL,
    "quantite" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "commande_ligne_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commande_suivi" (
    "id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "commande_id" UUID NOT NULL,
    "utilisateur_id" UUID,
    "type" "TypeSuivi" NOT NULL,
    "ancien_statut" "StatutCommande",
    "nouveau_statut" "StatutCommande",
    "commentaire" TEXT,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "commande_suivi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "categorie_produit_organisation_id_ordre_idx" ON "categorie_produit"("organisation_id", "ordre");

-- CreateIndex
CREATE INDEX "produit_organisation_id_categorie_id_idx" ON "produit"("organisation_id", "categorie_id");

-- CreateIndex
CREATE INDEX "produit_categorie_id_idx" ON "produit"("categorie_id");

-- CreateIndex
CREATE INDEX "image_produit_produit_id_ordre_idx" ON "image_produit"("produit_id", "ordre");

-- CreateIndex
CREATE INDEX "image_produit_organisation_id_idx" ON "image_produit"("organisation_id");

-- CreateIndex
CREATE UNIQUE INDEX "commande_jeton_suivi_hash_key" ON "commande"("jeton_suivi_hash");

-- CreateIndex
CREATE INDEX "commande_organisation_id_cree_le_idx" ON "commande"("organisation_id", "cree_le");

-- CreateIndex
CREATE INDEX "commande_organisation_id_statut_idx" ON "commande"("organisation_id", "statut");

-- CreateIndex
CREATE INDEX "commande_site_id_cree_le_idx" ON "commande"("site_id", "cree_le");

-- CreateIndex
CREATE INDEX "commande_point_contact_id_idx" ON "commande"("point_contact_id");

-- CreateIndex
CREATE UNIQUE INDEX "commande_organisation_id_numero_key" ON "commande"("organisation_id", "numero");

-- CreateIndex
CREATE INDEX "commande_ligne_organisation_id_idx" ON "commande_ligne"("organisation_id");

-- CreateIndex
CREATE INDEX "commande_ligne_produit_id_idx" ON "commande_ligne"("produit_id");

-- CreateIndex
CREATE UNIQUE INDEX "commande_ligne_commande_id_produit_id_key" ON "commande_ligne"("commande_id", "produit_id");

-- CreateIndex
CREATE INDEX "commande_suivi_commande_id_cree_le_idx" ON "commande_suivi"("commande_id", "cree_le");

-- CreateIndex
CREATE INDEX "commande_suivi_organisation_id_idx" ON "commande_suivi"("organisation_id");

-- CreateIndex
CREATE INDEX "avis_produit_id_soumis_le_idx" ON "avis"("produit_id", "soumis_le");

-- CreateIndex
CREATE INDEX "avis_commande_id_idx" ON "avis"("commande_id");

-- CreateIndex
CREATE UNIQUE INDEX "avis_commande_id_produit_id_key" ON "avis"("commande_id", "produit_id");

-- AddForeignKey
ALTER TABLE "avis" ADD CONSTRAINT "avis_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "commande"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avis" ADD CONSTRAINT "avis_produit_id_fkey" FOREIGN KEY ("produit_id") REFERENCES "produit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categorie_produit" ADD CONSTRAINT "categorie_produit_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produit" ADD CONSTRAINT "produit_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produit" ADD CONSTRAINT "produit_categorie_id_fkey" FOREIGN KEY ("categorie_id") REFERENCES "categorie_produit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "image_produit" ADD CONSTRAINT "image_produit_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "image_produit" ADD CONSTRAINT "image_produit_produit_id_fkey" FOREIGN KEY ("produit_id") REFERENCES "produit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande" ADD CONSTRAINT "commande_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande" ADD CONSTRAINT "commande_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "site"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande" ADD CONSTRAINT "commande_point_contact_id_fkey" FOREIGN KEY ("point_contact_id") REFERENCES "point_contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_ligne" ADD CONSTRAINT "commande_ligne_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_ligne" ADD CONSTRAINT "commande_ligne_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "commande"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_ligne" ADD CONSTRAINT "commande_ligne_produit_id_fkey" FOREIGN KEY ("produit_id") REFERENCES "produit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_suivi" ADD CONSTRAINT "commande_suivi_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_suivi" ADD CONSTRAINT "commande_suivi_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "commande"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_suivi" ADD CONSTRAINT "commande_suivi_utilisateur_id_fkey" FOREIGN KEY ("utilisateur_id") REFERENCES "utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

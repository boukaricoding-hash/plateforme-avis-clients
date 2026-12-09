-- CreateTable
CREATE TABLE "avis_produit" (
    "id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "avis_id" UUID NOT NULL,
    "commande_id" UUID NOT NULL,
    "produit_id" UUID NOT NULL,
    "note" INTEGER NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "avis_produit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "avis_produit_produit_id_idx" ON "avis_produit"("produit_id");

-- CreateIndex
CREATE INDEX "avis_produit_organisation_id_idx" ON "avis_produit"("organisation_id");

-- CreateIndex
CREATE UNIQUE INDEX "avis_produit_avis_id_produit_id_key" ON "avis_produit"("avis_id", "produit_id");

-- CreateIndex
CREATE UNIQUE INDEX "avis_produit_commande_id_produit_id_key" ON "avis_produit"("commande_id", "produit_id");

-- AddForeignKey
ALTER TABLE "avis_produit" ADD CONSTRAINT "avis_produit_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avis_produit" ADD CONSTRAINT "avis_produit_avis_id_fkey" FOREIGN KEY ("avis_id") REFERENCES "avis"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avis_produit" ADD CONSTRAINT "avis_produit_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "commande"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avis_produit" ADD CONSTRAINT "avis_produit_produit_id_fkey" FOREIGN KEY ("produit_id") REFERENCES "produit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "notification" ADD COLUMN     "commande_id" UUID;

-- CreateIndex
CREATE INDEX "notification_commande_id_idx" ON "notification"("commande_id");

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "commande"("id") ON DELETE SET NULL ON UPDATE CASCADE;

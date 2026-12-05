import { z } from "zod";

// PATCH /api/v1/avis/:id/publication
// Corps : { "publie": true } affiche le commentaire sur la page publique, { "publie": false } le retire.
// Le consentement du client n'est pas controle ici : le service le lit dans la base,
// jamais dans le corps envoye, pour qu'il ne puisse pas etre contourne.
export const schemaPublication = z.object({
  publie: z.boolean({ error: "Le choix de publication doit être vrai ou faux." }),
});

export type DonneesPublication = z.infer<typeof schemaPublication>;
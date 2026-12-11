# Journal de bord

Une entree par jour : ce qui a ete fait, les decisions prises, ce qui reste. Cela permet a DTS de reprendre le projet sans rien deviner.

## Jour 1 - jeudi 22 octobre 2026 : projet propre et base de donnees

**Fait**
- `.env.example` : mot de passe remplace par `TON_MOT_DE_PASSE`. `backend/generated/` ajoute au `.gitignore`.
- Installation des paquets du backend : zod, bcryptjs, cookie-parser, express-rate-limit, vitest, supertest (avec leurs types). Scripts `build`, `start` et `test` ajoutes.
- `dotenv/config` charge dans le serveur. Connexion de Prisma verifiee.
- CORS restreint aux adresses de `ORIGINES_AUTORISEES`. Erreurs et 404 au format JSON `{ code, message, details }`.
- Schema Prisma complet : 22 tables. Migration `tables_initiales` appliquee. Tables verifiees dans Prisma Studio.

**Decisions**
- Le statut de traitement vit sur l'avis seulement (voir `documentation/base-de-donnees/schema-des-tables.md`).
- Les modeles sectoriels sont des questionnaires marques `est_modele`.
- Les textes multilingues sont stockes en JSON.
- `offre` et `action_amelioration` sont reportees en version 2.
- Tables ajoutees par rapport a la liste du planning : `avis_suivi`, `acces_support`, `utilisateur_site`.

**A faire ensuite (jour 2)**
- Script de donnees de depart relancable sans doublon.
- Routes de connexion, deconnexion et profil.
- Mots de passe haches, sessions en base, verrouillage apres 5 echecs.
- Premieres lignes du journal d'audit.

**Point d'attention**
- Le mot de passe de `.env.example` a ete change, mais l'ancien reste dans l'historique de Git. Il doit etre change partout ou il a ete utilise (a verifier au jour 26, securite).



## Jour 3 - dimanche 25 octobre 2026 (rattrapage) : roles, isolation, sites et points de contact

**Fait**
- Controles d'acces dans `src/middleware/` : `exiger-connexion.ts` (cookie de session, 401), `exiger-role.ts` (403), `exiger-organisation.ts` (l'organisation vient toujours de la session). Perimetre par site dans `src/utilitaires/perimetre.ts`.
- API des sites (`/api/v1/sites`) : lister, creer, modifier (PATCH), desactiver (`POST /:id/desactiver`).
- API des points de contact (`/api/v1/points-contact`) : lister (filtre `?site_id=`), creer, creer en masse (`POST /masse`, tables 1 a N sans doublon), modifier, desactiver.
- Le code de l'application est dans `src/app.ts`, `src/serveur.ts` ne fait que la demarrer (necessaire pour les tests).
- Test automatique d'isolation (`tests/integration/isolation.test.ts`) : l'organisation A essaie de lire, modifier, desactiver et remplir les donnees de B, tout est refuse. Test du 403 pour une route reservee a l'administrateur. 16 tests passent.

**Decisions**
- Les schemas de validation sont stricts : un champ inattendu (par exemple `organisation_id` envoye par le navigateur) donne une erreur 400.
- Chercher une donnee d'une autre organisation donne 404, jamais 403 (on ne revele pas qu'elle existe).
- Desactiver ne supprime rien : les avis restent lies au site ou au point de contact.
- Seul le Responsable cree, modifie et desactive. Le Gestionnaire ne peut que lister (limite a ses sites).
- Les tests d'integration utilisent la base de developpement avec des donnees temporaires prefixees `TEST-ISOLATION`, effacees a la fin.

**A faire ensuite**
- Chaque nouvelle route est ajoutee le jour meme a `isolation.test.ts`.
- Les tests de perimetre par site (Gestionnaire) sont prevus au jour 18.
- Les vraies routes reservees a l'administrateur DTS arrivent au jour 22.



## Jour 12 - jeudi 30 octobre 2026 : mise en ligne de l'environnement de test

**Fait**
- `Dockerfile` : fabrique la page d'avis (version finale, legere) puis le serveur, et range la page dans le serveur.
- `docker-compose.yml` : base PostgreSQL et application. L'application applique les migrations au demarrage puis lance le serveur.
- `app.ts` : le serveur sert la page d'avis quand le dossier `page` existe (dans Docker). `trust proxy` est regle par la variable `NOMBRE_PROXYS` (1 avec le tunnel ou Nginx, 0 en local).
- CSP (helmet) : les images en HTTPS sont autorisees. A resserrer au jour 26.
- Mise en ligne de test avec un tunnel Cloudflare temporaire (`cloudflared`), HTTPS fourni par Cloudflare.
- QR code de la table 12 genere avec l'adresse du tunnel, scanne depuis un telephone en 4G : parcours complet reussi, l'avis est dans la base.

**Decisions**
- Le tunnel est temporaire : son adresse change a chaque lancement. Aucun chevalet n'est imprime avant l'adresse definitive (jour 25).
- `PUBLIC_BASE_URL` doit etre l'adresse du tunnel pour que les QR codes pointent au bon endroit.

**A faire ensuite**
- Tester sur iPhone si possible.
- Jour 13 : tableau de bord (cadre, connexion, mot de passe oublie).

**Point d'attention**
- La CSP autorise toutes les images HTTPS. A restreindre quand les logos seront stockes sur le serveur (jour 16).


## Jour 13 - dimanche 1er novembre 2026 : tableau de bord (cadre, connexion, mot de passe oublie)

**Fait**
- `frontend/tableau-de-bord` : Vite, React 19, TypeScript, Tailwind 4, react-router, recharts. Port 5174, proxy `/api` vers le backend.
- Cadre commun : menu lateral, barre du haut (langue FR/EN, nom, role, deconnexion), routes protegees, contexte utilisateur (session verifiee au demarrage avec `GET /auth/me`).
- Ecran E6 (connexion), page « mot de passe oublie » et page de reinitialisation (`/reinitialiser-mot-de-passe?jeton=...`). Textes dans `src/traductions` (fr et en).
- Backend : `POST /api/v1/auth/forgot-password` et `POST /api/v1/auth/reset-password`.
  - Lien a usage unique, valable 30 minutes. Seule l'empreinte sha256 du jeton est gardee en base.
  - Reponse identique que l'adresse existe ou non, avec un temps de reponse minimum de 300 ms. L'e-mail part en arriere-plan.
  - Apres une reinitialisation : autres jetons invalides, toutes les sessions supprimees, verrouillage remis a zero, ligne dans le journal d'audit.
  - Limites par IP : 5 demandes et 10 essais par periode de 15 minutes (429 `TROP_DE_REQUETES`).
- Envoi d'e-mails avec nodemailer. Mailpit (fausse boite mail) dans `docker-compose.yml`, profil `dev`.
- 11 nouveaux tests (`tests/integration/reinitialisation-mdp.test.ts`) : 159 tests passent sur 11 fichiers, le test d'isolation aussi. `tsc` sans erreur dans backend et tableau de bord.
- Verifie a la main : e-mail recu dans Mailpit, lien utilisable une seule fois, jeton expire refuse.

**Decisions**
- Le tableau de bord reprend la palette de la page d'avis (beige rose et terracotta), pas le bleu marine du planning.
- Les deux nouvelles routes sont publiques et ne lisent aucune donnee d'organisation : pas d'ajout au test d'isolation.
- Les tests interceptent l'envoi d'e-mails (pas besoin de Mailpit pour `npm test`).

**A faire ensuite**
- Jour 14 : ecran E7, indicateurs et graphiques (recharts), actualisation toutes les 10 secondes.
- Jour 16 : brancher le vrai service d'e-mails a la place de Mailpit (decision a valider avec DTS).
- Tester la page d'avis sur iPhone si possible.

**Point d'attention**
- Les fichiers `documentation/mise-en-ligne-test.md` et `qr.png` restent non suivis, volontairement.
- `npm audit` est prevu au jour 26 : ne jamais lancer `npm audit fix --force`.


## Jour 14 - dimanche 1er novembre 2026 : tableau de bord (indicateurs et graphiques)

**Fait**
- Ecran E7 (page d'accueil du tableau de bord) : barre de filtres (periode, site, point de contact, questionnaire) qui s'appliquent a tous les blocs en meme temps.
- Six cartes : note moyenne (vert, orange, rouge), CSAT, NPS, nombre d'avis, taux de reponse, alertes ouvertes, avec la variation par rapport a la periode precedente.
- Graphiques : repartition des notes, score par theme, courbe du nombre d'avis, classement des points de contact (triable), avis recents, detail par question.
- Un clic sur une carte, une barre, un jour de la courbe ou une ligne du classement ouvre `/avis?...` avec les bons filtres.
- Actualisation automatique toutes les 10 secondes (en pause si l'onglet est cache, rechargement au retour). Erreur de reseau : les chiffres deja affiches restent a l'ecran avec un avertissement. Un 401 renvoie a la connexion.
- Tout est dans `frontend/tableau-de-bord/src` (types, service, hook `utiliser-donnees-tableau`, utilitaires periodes et couleurs, composants-tableau, `page-accueil`). Textes fr et en dans `src/traductions`.
- Backend non modifie, aucune dependance ajoutee. `tsc -b` sans erreur, `npm test` : 159 tests passent sur 11 fichiers.
- Verifications du soir faites a la main : chiffres compares a l'API, filtres, periode invalide, erreurs, clics, anglais, petite largeur.

**Decisions**
- Les dates du tableau de bord sont en UTC, comme le backend.
- Le lien de la carte « Alertes ouvertes » n'envoie pas de periode (les alertes n'en dependent pas) : `negatifs=true` avec site, point et questionnaire.
- Clic sur une barre de repartition : `note_min = k - 0,5` et `note_max = k + 0,4999`, car le backend range un avis dans la barre `Math.round(note_globale)`.
- Couleur de la note d'un avis recent : par note entiere (4 et 5 vert, 3 orange, 1 et 2 rouge) ; les seuils 4,2 et 3,5 ne servent que pour les moyennes.
- Pas de clic sur le detail par question ni sur les themes : la liste des avis n'a pas de filtre correspondant.

**A faire ensuite**
- Jour 15 : ecrans E8 (liste des avis) et E9 (fiche d'un avis). La liste doit lire les parametres d'adresse `from`, `to`, `site`, `point`, `questionnaire`, `statut`, `q`, `negatifs`, `avec_commentaire`, `note_min`, `note_max`, `tri`, `ordre`, `page`, `limite`, et il faut ajouter la route `/avis/:id`.
- Jour 16 : cloche de notifications, alertes par e-mail, ecran E14.

**Point d'attention**
- Tant que la route `/avis/:id` n'existe pas (jour 15), un clic sur un avis recent renvoie a l'accueil.
- L'actualisation toutes les 10 secondes garde la session active tant que l'onglet est visible : une page laissee ouverte n'expire pas. A decider au jour 26.
- `Cell` de recharts est declare obsolete (retrait prevu en recharts 4) : a revoir si on change de version.

## Hors planning - dimanche 1er novembre 2026 : refonte de l'accueil du tableau de bord

**Fait**
- Disposition reprise du tableau de bord de Gestion Scolaire, avec la palette beige rose et terracotta du jour 13 (pas de noir et or).
- En-tête centré : « Bonjour {nom} », la date du jour, la période affichée en grand, puis « Mis à jour à… », l'actualisation automatique et le bouton Actualiser.
- Six cartes en deux groupes de trois, avec flèches, points et « Groupe 1 sur 2 » : note moyenne, CSAT, NPS, puis nombre d'avis, taux de réponse, alertes ouvertes (pastille rouge). Les chiffres sont ceux de l'API et montent en animation.
- Un clic sur une carte ouvre un panneau dessous : description, variation, aide et « Voir les avis concernés » (mêmes liens qu'avant). Un second clic ou le « × » le referme.
- Sept icônes en coin : Filtres, Répartition, Thèmes, Courbe, Classement, Avis récents, Questions. Un clic ouvre la section dans le panneau (une seule à la fois) avec les composants du jour 14, donc liens, erreurs et actualisation toutes les 10 secondes sont inchangés.
- Petit écran : les icônes passent en rangée au-dessus de l'en-tête.
- Fichiers : `styles/accueil.css`, `composants-tableau/carte-accueil.tsx`, `composants-tableau/panneau-detail.tsx`, `pages/tableau-de-bord/page-accueil.tsx` (réécrit). Textes et icônes étaient déjà dans le commit précédent.
- Backend non modifié, aucune dépendance ajoutée. `tsc -b` et `vite build` sans erreur. Vérifié dans Chrome (ordinateur et 390 px) avec de fausses données : ouverture et fermeture du panneau, passage d'un groupe à l'autre, chiffres animés, filtres, courbe, français et anglais.

**Décisions**
- Les filtres ne sont plus visibles en permanence : ils s'ouvrent avec la première icône. Ils s'appliquent toujours à tous les blocs.
- Le panneau d'une carte se ferme quand on change de groupe (la carte n'est plus à l'écran). Celui d'une section reste ouvert.
- Le chiffre repart de sa valeur précédente à chaque actualisation, pas de zéro. Avec « mouvement réduit » activé dans le système, il saute directement à la valeur.
- Le `overflow: hidden` du `reset.css` de Gestion Scolaire n'est pas repris : il bloquerait le défilement du cadre.
- `carte-indicateur.tsx` n'est plus utilisé par l'accueil, mais son composant `Variation` l'est (dans le panneau). Le fichier reste.

**Point d'attention**
- `npx eslint .` signale 2 erreurs dans `tableau-classement.tsx` (mémoïsation du tri, React Compiler). Elles existaient avant cette branche.
- Jour 15 (écrans E8 et E9) pas encore commencé : à reprendre après la fusion de cette branche.

## Hors planning - dimanche 1er novembre 2026 : palette claire creme et or

**Fait**
- La palette beige rose et terracotta du tableau de bord est remplacee par celle de Gestion Scolaire en theme clair : fond creme, cartes blanches, accent or. Un seul theme, pas de theme sombre.
- Tout est dans `styles/index.css` (bloc `:root`) : les noms de variables ne changent pas, donc l'accueil, la barre laterale, la connexion et les graphiques suivent sans modification de leur code.
- Nouvelle variable `--accent-fond` (#f3e8d3) pour le survol des icones. Dans `styles/accueil.css`, une seule ligne change : `--a-accent-fond`.
- Les couleurs des notes (vert, orange, rouge) et les etats (succes, erreur) sont gardes : ils servent aux seuils 4,2 et 3,5.

**Decisions**
- Boutons en #8f6c31 (contraste 4,8 avec du texte blanc) et non #a8813f (environ 3,6, trop bas). L'or #a8813f reste reserve aux decors : barres et graphiques.
- La page d'avis du client (autre projet) garde sa palette beige rose et terracotta.
- Pas de nouvelle police : Playfair Display et Cormorant Garamond de Gestion Scolaire ne sont pas repris (aucune police a telecharger).

**Point d'attention**
- Le commentaire en tete de `index.css` ne parle plus de la page d'avis du client : les deux palettes sont maintenant differentes.

## Hors planning - dimanche 1er novembre 2026 : refonte de l'accueil, plus de defilement

**Fait**
- Sur grand ecran (au moins 1100 px de large ET 640 px de haut), l'accueil a exactement la hauteur de l'ecran : ni defilement de la page, ni defilement dans le panneau. En dessous (tablette, telephone, fenetre basse), la page reste normale : elle defile et le panneau s'ouvre sous les cartes. Le seuil est ecrit a deux endroits qui doivent rester identiques : la requete CSS en bas de `styles/accueil.css` et la constante `REQUETE_ECRAN_FIXE` de `hooks/utiliser-pages.ts`.
- Deux etats. Repos : en-tete complet (Bonjour, date, periode en grand, mise a jour, actualisation automatique, Actualiser), bouton Filtres, trois cartes, fleches, points et "Groupe 1 sur 2". Ouvert (classe `accueil--ouvert` sur la racine) : l'en-tete tient sur une ligne, les cartes deviennent basses (sans la ligne du bas), les fleches rapetissent, le compteur disparait et le panneau prend toute la hauteur restante, avec une transition.
- Un seul panneau a la fois : detail d'une carte, Filtres, Repartition, Themes, Courbe, Classement, Avis recents ou Questions. Ouvrir autre chose remplace le contenu. Les filtres s'ouvrent dans ce meme panneau ; le bouton Filtres reste au-dessus des cartes, avec son point quand un filtre est modifie.
- Classement, avis recents et questions sont decoupes en pages (fleches, points, "Page 1 sur 3", points jusqu'a 7 pages). Le nombre de lignes par page vient de la hauteur mesuree de la zone (`utiliserPages`, avec ResizeObserver) ; en page normale : 8 lignes (3 lignes de cartes pour les questions). Les graphiques remplissent la hauteur du panneau.
- Fichiers : `styles/accueil.css` (reecrit), `hooks/utiliser-pages.ts`, `composants-tableau/pagination.tsx`, les 3 graphiques, classement, avis recents, questions, textes fr et en (4 cles de pagination), `pages/tableau-de-bord/page-accueil.tsx`. `panneau-detail.tsx` n'a pas change : le CSS vise sa structure actuelle.
- Backend non modifie, aucune dependance ajoutee.

**Decisions**
- Plus de defilement automatique vers le panneau (inutile en ecran fixe).
- Un nouveau tri du classement revient a la page 1 ; le rang # reste la position donnee par l'API.
- Avis recents : 10 maximum, commentaire sur une seule ligne. Questions : cartes de 232 px, deux par ligne, pages de lignes entieres (au moins une ligne).
- Le detail d'une carte se ferme toujours quand on change de groupe de cartes ; celui d'une section reste ouvert.
- Les filtres restent utilisables avant le premier chargement des donnees.

**Point d'attention**
- Les hauteurs de ligne sont des estimations, a ajuster si la derniere ligne est coupee ou s'il reste trop de vide en bas : HAUTEUR_LIGNE = 54 et HAUTEUR_EN_TETE = 46 (`tableau-classement.tsx`), HAUTEUR_AVIS = 94 (`avis-recents.tsx`), HAUTEUR_CARTE = 232 (`detail-questions.tsx`).
- Themes en page normale : la zone du graphique garde 280 px fixes, donc avec beaucoup de themes les barres s'amincissent (`maxBarSize` 18).
- `npx eslint` : les hooks nommes `utiliser...` (utiliserLangue, utiliserDonneesTableau, utiliserPages) declenchent la regle react-hooks/rules-of-hooks. C'est la convention de nommage du projet, pas un probleme bloquant.

## Hors planning - lundi 2 novembre 2026 : titre de la periode sur un seul jour

**Fait**
- Quand la periode affichee tient en un seul jour, le titre de l'accueil n'ecrit plus "Du 2 nov. 2026 au 2 nov. 2026" : il dit "Aujourd'hui, 2 nov. 2026" avec le filtre Aujourd'hui, et "Le 2 nov. 2026" pour tout autre jour unique (periode personnalisee, ou "Ce mois" le 1er du mois). Sur plusieurs jours, "Du ... au ..." comme avant.
- Textes `periodeAujourdhui` et `periodeUnJour` (fr et en) et fonction `cleTitrePeriode` dans `pages/tableau-de-bord/page-accueil.tsx`.
- Verifications finales de la refonte : `npm run build` sans erreur, controle a l'ecran fait sur ordinateur et a 390 px.

**Point d'attention**
- Les periodes sont des jours UTC (Africa/Lome = UTC+0), comme le backend : apres minuit, le titre et les chiffres changent a la prochaine actualisation (10 secondes).

## Jour 15 - lundi 2 novembre 2026 : liste des avis et fiche d'un avis

**Fait**
- Ecran E8 (`/avis`) : la liste des avis avec filtres (periode, site, point de contact, questionnaire, statut, recherche dans les commentaires, negatifs, avec commentaire, notes), tri par date, note ou NPS, et pagination. Tableau sur ordinateur et tablette, cartes sur telephone. Statuts ecrits en texte, notes colorees.
- Ecran E9 (`/avis/:id`) : la fiche d'un avis avec la note, le NPS, le statut, l'alerte eventuelle, le commentaire, toutes les reponses selon le type de question, les details (point de contact, site, questionnaire et version, langue, appareil), les coordonnees (seulement si le client a consenti), les 4 boutons de statut avec un commentaire facultatif, les notes internes et l'historique (qui, quoi, quand).
- Les deux routes remplacent « en construction » dans `App.tsx`. Un clic sur un avis recent de l'accueil ouvre maintenant la fiche.
- Fichiers dans `frontend/tableau-de-bord/src` : `types/avis.ts`, `services/avis.ts`, `utilitaires/statuts-avis.ts`, `hooks/` (`utiliser-filtres-avis`, `utiliser-liste-avis`, `utiliser-fiche-avis`), `composants-avis/` (`pastille-statut`, `barre-filtres-avis`, `tableau-avis`, `reponses-avis`, `historique-avis`, `panneau-suivi`), `pages/liste-avis/page-liste-avis.tsx`, `pages/fiche-avis/page-fiche-avis.tsx` et `App.tsx`. Textes fr et en dans `src/traductions` (bloc `avis`).
- Backend non modifie, aucune route nouvelle (donc rien a ajouter au test d'isolation), aucune dependance ajoutee. `tsc -b` sans erreur.

**Decisions**
- Filtres, tri et page dans l'adresse : un clic de l'accueil arrive deja filtre, et la liste peut etre rechargee ou partagee telle quelle.
- La pagination vient de l'API (`page` et `limite`), pas d'un decoupage cote ecran.
- « Retour a la liste des avis » retrouve les memes filtres, le meme tri et la meme page grace a l'etat de navigation (`listeAdresse`). Depuis un avis recent de l'accueil, il renvoie a `/avis` sans filtre.
- Apres un changement de statut ou l'ajout d'une note, la fiche est mise a jour avec la reponse de l'API, sans rechargement complet. Si le statut a deja change ailleurs (`STATUT_INCHANGE` ou `CONFLIT_STATUT`), la fiche est rechargee.
- Commentaire et note : 2000 caracteres au plus, comme le backend. Une note vide est refusee avant l'appel.
- La couleur ne suffit jamais seule : chaque statut, alerte et note est aussi ecrit en toutes lettres.
- Les coordonnees du client ne sont affichees que si l'API les renvoie, c'est-a-dire s'il a consenti.

**A faire ensuite**
- Verifications du soir, a faire a la main : envoyer un avis de 1/5 depuis le telephone, l'ouvrir, le passer en Traite avec une note interne, puis verifier que l'historique montre qui a fait quoi, et quand.
- Jour 16 : cloche de notifications, alertes par e-mail, ecran E14.

**Point d'attention**
- Le point d'attention du jour 14 sur la route `/avis/:id` est regle : un clic sur un avis recent ouvre la fiche.

## Jour 15 (design) - lundi 2 novembre 2026 : page des avis en une seule page, sans defilement

**Fait**
- La page `/avis` reunit les ecrans E8 et E9 : barre de filtres en pastilles en haut, avis en cartes sur 2 colonnes a gauche (pagination en bulles numerotees), detail de l'avis choisi a droite. Un clic sur une carte affiche l'avis a droite, sans changer de page.
- `/avis/:id` affiche la meme page avec l'avis deja choisi : un clic sur un avis recent de l'accueil fonctionne toujours.
- Les pages `tableau-avis.tsx` et `page-fiche-avis.tsx` sont supprimees (remplacees par `liste-cartes-avis.tsx` et `detail-avis.tsx`).
- Fichiers dans `frontend/tableau-de-bord/src` : `styles/avis.css`, `hooks/utiliser-cartes-par-page.ts`, `composants-avis/` (`barre-filtres-avis`, `liste-cartes-avis`, `reponses-avis`, `historique-avis`, `panneau-suivi`, `detail-avis`, `icones-avis`), `pages/liste-avis/page-liste-avis.tsx`, `App.tsx`, et 7 nouveaux textes (fr et en) pour les filtres de date et de note, le detail et le bouton Enregistrer.
- Backend non modifie, aucune route nouvelle, aucune dependance ajoutee. `tsc -b` sans erreur.

**Decisions**
- Aucun defilement sur grand ecran (au moins 1100 px de large et 640 px de haut, le meme seuil que l'accueil). Le nombre de cartes par page se calcule d'apres la hauteur disponible et part dans `limite` vers l'API. En dessous de ce seuil, la liste puis le detail sont empiles et la page defile.
- Ce qui ne rentre pas est raccourci : commentaire limite a 3 lignes, historique limite aux 3 dernieres lignes avec un petit +N.
- Le filtre Langue de la maquette est remplace par Statut (avec les cases Negatifs et Avec commentaire) : l'API n'a pas de parametre langue, et l'ajouter demanderait du backend et des tests, donc un jour de plus.
- Le vert de la maquette reste limite a cette page (`avis.css`), la palette globale ne change pas.
- Un clic sur un statut change le statut et joint le texte tape comme commentaire. Enregistrer ajoute le texte comme note interne.
- Tant qu'aucune carte n'est cliquee, la zone de droite invite a choisir un avis.

**A faire ensuite**
- Controle a l'ecran, a la main : ordinateur (grand ecran sans defilement), tablette et 390 px (liste puis detail), themes sombre et clair, changement de statut, note interne, filtres venant de l'accueil.
- Jour 16 : cloche de notifications, alertes par e-mail, ecran E14.

**Point d'attention**
- `eslint` lance sur tout `src` signale 56 erreurs dans des fichiers non modifies ce jour (hooks nommes `utiliser...` que la regle des hooks ne reconnait pas, et `tableau-classement.tsx`). A traiter plus tard, pas de lien avec le jour 15.


## Jour 16 - jeudi 5 novembre 2026 : alertes, cloche et parametres de l'organisation

**Fait**
- Cloche de notifications dans la barre du haut : compteur de non lues, liste, marquer comme lue, un clic ouvre l'avis. Routes `GET /notifications`, `POST /notifications/:id/lue`, `GET` et `PATCH /notifications/preferences`.
- Alertes par e-mail (`email-alerte.ts`) : site, point de contact, note, extrait du commentaire et lien direct vers l'avis. Au choix de chaque utilisateur : immediate, ou groupee en un resume par jour (`resume-alertes.ts` et tache `resume-quotidien.ts`).
- Ecran E14 (parametres de l'organisation) : logo, couleur principale, seuils d'alerte (note et NPS), preferences de notification. Routes `GET` et `PATCH /parametres`, `POST` et `DELETE /logo` (Responsable seulement).
- Logo : envoi avec multer, PNG, JPEG ou WebP, 1 Mo au plus, SVG refuse. Dossier `LOGOS_DOSSIER`, servi sur `/api/v1/logos/`, et utilise sur le chevalet PDF.
- Test d'isolation des parametres, des notifications et du logo : `tests/integration/isolation-parametres.test.ts`.
- Correctif Docker (branche du jour 17) : l'application conteneurisee envoie ses e-mails vers Mailpit.

**Decisions**
- Le resume quotidien part a 08h00 UTC (= 08h00 a Lome, pas de changement d'heure).
- Les e-mails sont codes avec Mailpit. Quand DTS aura choisi son service (Brevo, Mailgun ou autre), on changera seulement les variables `SMTP_*`. Aucun abonnement payant sans accord de DTS.
- Seuils d'alerte : note de 1 a 4 et NPS de 0 a 9 (un seuil de 5 ou de 10 alerterait sur tous les avis).
- Le logo est dans un volume Docker (`donnees-logos`) : il survit aux redemarrages.

**A faire ensuite**
- Jour 17 : ecrans E12 (sites et points de contact) et E11 (QR codes).
- Decision de DTS attendue le lundi 9 novembre : service d'e-mails.

**Points d'attention**
- Un e-mail refuse par le serveur d'envoi n'est pas retente.
- Les sauvegardes du jour 28 devront couvrir aussi le dossier des logos.


## Jour 17 - jeudi 5 novembre 2026 : sites, points de contact et QR codes (ecrans E12 et E11)

**Fait**
- Backend : questionnaire associe a chaque point de contact (`questionnaire_id`, avec le titre du questionnaire dans la reponse), reactivation d'un point de contact (`POST /points-contact/:id/activer`) et d'un site (`POST /sites/:id/activer`). Test d'isolation `isolation-sites-points.test.ts` : npm test, 14 fichiers, 202 tests passent.
- Ecran E12 (sites et tables), dans `frontend/tableau-de-bord/src` : `types/sites-points.ts`, `types/questionnaires.ts`, `services/sites.ts`, `services/points-contact.ts`, `services/questionnaires.ts`, `hooks/utiliser-sites-points.ts`, `composants-sites/` (`formulaire-site`, `liste-points`, `creation-masse`) et `pages/sites-points-de-contact/page-sites.tsx`. Le Responsable cree et modifie ses sites, les active ou les desactive, choisit le questionnaire de chaque point, active ou desactive un point, et cree ses tables en masse (prefixe, type, debut, fin, 500 au plus, message "X crees, Y deja existants").
- Ecran E11 (QR codes et chevalets) : `types/qr-codes.ts`, `services/qr-codes.ts`, `hooks/utiliser-qr-codes.ts`, `composants-qr/carte-qr.tsx` et `pages/qr-codes/page-qr-codes.tsx`. Chaque carte montre l'apercu PNG (charge au defilement), les liens PNG, SVG, PDF A6 et PDF A5, les scans, les avis et le taux de conversion, avec Revoquer et Regenerer apres confirmation. La page a un filtre par site, 12 cartes par page, le bouton Planche A4 et la consigne d'impression (3 x 3 cm minimum, bon contraste, support mat).
- `App.tsx` : routes `sites` et `qr-codes` branchees (`qr-codes` retire des ecrans a venir). Textes fr et en : blocs `sites` et `qrCodes`.
- `tsc -b` sans erreur.

**Decisions**
- Types de point de contact : liste fixe table, chambre, service, salle, stand (le vocabulaire par secteur viendra au jour 22).
- Gestionnaire : voit E12 et E11 limites a ses sites, en lecture seule. Les boutons de modification sont caches et le serveur refuse de toute facon (403). Il telecharge les QR codes mais ne les revoque pas.
- Le questionnaire se choisit point par point. On n'utilise pas `PUT /questionnaires/:id/points-contact` depuis E12 : il remplace toute la liste du questionnaire.
- Pas de creation d'un point isole : la creation en masse suffit (debut = fin pour un seul point).
- Un QR code revoque ne se remet en service qu'en le regenerant. Il n'a plus d'apercu ni de lien de telechargement (le serveur repond 409 `QR_REVOQUE`) mais garde ses scans et ses avis.
- Pas de nouveau fichier CSS : Tailwind seulement, comme E14.

**A faire ensuite**
- Verifications du soir, a faire a la main : creer les tables 1 a 40 en un clic (E12) puis telecharger la planche PDF (E11) ; revoquer un QR code et le scanner (page "QR code desactive", historique conserve) ; reactiver un point et un site ; changer le questionnaire d'une table ; verifier qu'un Gestionnaire du site A ne voit rien du site B ; test reel du QR de la Table 12 scanne sur telephone via le tunnel.
- Jour 18 : ecran E13 (utilisateurs, roles et perimetres) et tests de perimetre par site.

**Points d'attention**
- Les telechargements sont de simples liens : si le serveur refusait la planche, le navigateur telechargerait le message d'erreur. Le bouton Planche A4 est donc inactif, avec un message, quand il n'y a aucun chevalet ou plus de 200 (le serveur verifie aussi : 404 ou 400 `TROP_DE_POINTS`).
- Regenerer un QR code rend le chevalet deja imprime inutilisable : la confirmation le dit en toutes lettres.
- Le code public d'un point de contact n'est jamais affiche, seulement le QR.
- `eslint` sur les fichiers du jour : 45 erreurs, toutes `react-hooks/rules-of-hooks` dans les hooks nommes `utiliser...` (26 dans `utiliser-sites-points.ts`, 19 dans `utiliser-qr-codes.ts`), meme cause que les erreurs du jour 15. Aucune autre erreur. A traiter plus tard.
- Decision de DTS attendue le lundi 9 novembre : service d'e-mails.


## Jour 18 - samedi 7 novembre 2026 : utilisateurs, roles et perimetres (ecran E13)

**Fait**
- Backend, module `modules/utilisateurs` : validations, services (`utilisateurs`, `invitations`), controleurs et routes, branches dans `app.ts` sur `/api/v1/utilisateurs` et `/api/v1/invitations`. Routes de gestion reservees au Responsable : `GET /utilisateurs`, `POST /utilisateurs/inviter`, `PATCH /utilisateurs/:id`, `POST /utilisateurs/:id/desactiver` et `/activer`. Routes publiques : `GET /invitations/verifier` et `POST /invitations/accepter`, avec une limite de requetes par adresse IP (`middleware/limite-invitations.ts`).
- Perimetre du Gestionnaire (`sitesAutorises`) applique dans les avis, le suivi des avis, les notifications, les points de contact, les QR codes, les sites, les questionnaires et le tableau de bord (indicateurs et graphiques).
- Correctif : le controleur des questionnaires ne compilait plus depuis le commit `1b38af5` (le service passait a 2 et 3 arguments). C'etait la cause de la liste deroulante des questionnaires vide.
- Tests : `isolation-utilisateurs.test.ts` (24 tests) et `isolation-questionnaires-perimetre.test.ts` (10 tests : un Gestionnaire du site A ne voit, dans un questionnaire, que les points de contact de son site). `npm test` : 16 fichiers, 236 tests passent.
- Ecran E13 (utilisateurs), dans `frontend/tableau-de-bord/src` : `types/utilisateurs-admin.ts`, `services/utilisateurs.ts`, `services/invitations.ts`, `hooks/utiliser-utilisateurs.ts`, `composants-utilisateurs/` (`ligne-utilisateur`, `formulaire-invitation`, `formulaire-modification`) et `pages/utilisateurs/page-utilisateurs.tsx`. Le Responsable liste ses utilisateurs et les invitations en attente, invite par e-mail avec un role et des sites, modifie le role et les sites, desactive et reactive un compte.
- Page publique d'acceptation `pages/invitation/page-accepter-invitation.tsx` (adresse `/invitation?jeton=...`, hors zone connectee) : verification du lien, puis nom et mot de passe avec confirmation. Cas geres : lien invalide ou expire, sites supprimes, mot de passe refuse, trop de tentatives, pas de reseau.
- `App.tsx` : routes `utilisateurs` (retiree des ecrans a venir) et `invitation` (publique). Textes fr et en : blocs `invitation` et `utilisateurs` (90 cles identiques dans les deux langues).
- Page QR codes (E11) refaite : liste, carte, ligne, telechargement, apercu recharge apres regeneration, textes fr et en.
- `tsc -b` sans erreur. Essais a la main : une invitation de bout en bout (e-mail dans Mailpit, lien, mot de passe, connexion) fonctionne, et un utilisateur desactive ne peut plus se connecter.

**Decisions**
- Invitation valable 7 jours, a usage unique. Une invitation en attente pour la meme adresse est remplacee : cela sert aussi de bouton Renvoyer.
- L'API attend l'envoi de l'e-mail. En cas d'echec, l'invitation existe et la reponse contient `email_envoye: false`.
- Apres l'acceptation, l'invite n'est pas connecte : il est renvoye vers la page de connexion.
- Le lien d'invitation est `TABLEAU_DE_BORD_URL/invitation?jeton=...`.
- Un Responsable voit toute l'organisation, y compris les sites crees plus tard : la liste des sites n'est proposee que pour un Gestionnaire, qui doit avoir au moins un site (le serveur ignore les sites envoyes pour un Responsable).
- L'ecran E13 est reserve au Responsable : le Gestionnaire et l'administrateur DTS sont renvoyes a l'accueil, et le serveur refuse aussi (403).
- Pas d'annulation d'invitation pour l'instant. Un utilisateur ne peut ni se desactiver ni se modifier lui-meme (403 `ACTION_SUR_SOI_INTERDITE`).

**A faire ensuite**
- Verification a la main pas encore faite : un Gestionnaire du site A ne voit rien du site B. La base locale n'a qu'un seul site, donc a refaire des qu'un deuxieme site existe (ecran E12). Les tests automatiques couvrent ce cas.
- Jour 19 : ecran E10 (questionnaires, liste et editeur).
- Decision de DTS attendue le lundi 9 novembre : service d'e-mails. D'ici la, tout part dans Mailpit.

**Points d'attention**
- `eslint` sur les fichiers du jour : 39 erreurs, toutes `react-hooks/rules-of-hooks` dans les hooks nommes `utiliser...`, meme cause que les jours 15 et 17. Aucune autre erreur. A traiter plus tard.
- En suspens, hors plan du jour 18 : a l'envoi d'un avis public, le message "L'envoi a echoue" apparait. Cause probable : un ancien brouillon reste dans le navigateur (non confirmee). A tester en vidant les cles `brouillon-avis:` du `localStorage`, et sinon en lisant la reponse de la requete rouge dans l'onglet Reseau.
- La base locale contient deux questionnaires crees par l'API ("Avis restaurant" et "Avis restaurant - Tables"), tous deux actifs. Les modeles du seed n'apparaissent pas dans les listes : il faut les cloner (ecran E10, jour 19).


## Jour 18 (design) - samedi 7 novembre 2026 : page Sites et tables sans tableau ni cadres

**Fait**
- Branche `design-sites-et-tables`, creee apres la fusion du jour 18 (PR #24). 4 commits, une etape par fichier.
- Ecran E12 (Sites et tables) redessine : plus de tableau, plus de cadres, plus d'ombres. Seulement des traits de 1 px tres fins et des textes bien disposes. Les couleurs viennent de `index.css` (theme sombre et theme clair), aucune couleur propre a la page.
- Ordinateur (au moins 1100 px de large et 640 px de haut, le meme seuil que l'accueil et les avis) : la page ne defile pas et le bloc est centre en hauteur et en largeur (46 rem au plus). A gauche le site (choix, actions, coordonnees), a droite les points de contact en lignes separees par un trait fin, avec une ligne de libelles au dessus. Un trait vertical fin separe les deux colonnes.
- Telephone et tablette : tout est l'un sous l'autre et la page defile. Chaque point de contact est une grande carte sans cadre ; les cartes se font glisser de gauche a droite (`scroll-snap`), sans barre de defilement visible.
- Fichiers dans `frontend/tableau-de-bord/src` : `styles/sites.css` (nouveau, 585 lignes), `composants-sites/liste-points.tsx`, `composants-sites/formulaire-site.tsx`, `composants-sites/creation-masse.tsx`, `pages/sites-points-de-contact/page-sites.tsx`.
- Backend non modifie, aucun texte ajoute (fr et en), aucune dependance ajoutee. `tsc -b`, `eslint` sur les 4 fichiers .tsx et `vite build` sans erreur.

**Decisions**
- Ecran fixe : les points sont coupes en pages avec `utiliserPages` (le hook de l'accueil). Une ligne fait 57 px et la ligne de libelles 25 px (constantes `HAUTEUR_LIGNE` et `HAUTEUR_ENTETE` de `liste-points.tsx`, a garder egales a `styles/sites.css`). Le nombre de points par page suit la hauteur de l'ecran, avec des fleches et "Page X sur Y".
- Telephone : une seule page, tous les points sont dans la rangee de cartes (pas de pagination).
- Un seul bloc a la fois dans la colonne de gauche : les coordonnees, ou le formulaire de creation, ou celui de modification, ou la creation en masse. La creation en masse n'est plus un bloc toujours affiche : c'est une action "Creer des points en masse" qui ouvre et ferme le formulaire. Cela evite le defilement sur ordinateur.
- Filet de securite : si un formulaire est trop long pour un petit ecran, seule la colonne de gauche defile (barre fine). Rien d'autre ne defile.
- Champs sans cadre : un trait fin dessous, qui devient vert au clic et rouge en cas d'erreur. Boutons sans cadre, en texte ; le bouton principal garde son fond plein.
- Pas de barre de recherche pour l'instant (a ajouter plus tard si besoin). Pas d'images sur les cartes : les points de contact n'en ont pas dans les donnees, et le QR reste reserve a l'ecran E11.
- Le centrage utilise `:has()` (`.sites-contenu:has(.sites-corps)`) pour que la hauteur fixe ne s'applique qu'a la page avec un site choisi, pas aux messages de chargement ou d'erreur.

**A faire ensuite**
- Controle a l'ecran, a la main : ordinateur (pas de defilement, bloc centre, changement de nombre de points quand on reduit la hauteur de la fenetre), telephone a 390 px (cartes a glisser), themes sombre et clair, formulaires (creation, modification, creation en masse), Gestionnaire (lecture seule, sans boutons).
- Jour 19 : ecran E10 (questionnaires, liste et editeur).

**Point d'attention**
- Meme remarque qu'aux jours 15, 17 et 18 : `eslint` lance sur tout `src` signale des erreurs `react-hooks/rules-of-hooks` dans les hooks nommes `utiliser...`. Aucune dans les fichiers du design.


## Jour 18 (design) - samedi 7 novembre 2026 : page Sites et tables sans tableau ni cadres

**Fait**
- Branche `design-sites-et-tables`, creee apres la fusion du jour 18 (PR #24). 4 commits, une etape par fichier.
- Ecran E12 (Sites et tables) redessine : plus de tableau, plus de cadres, plus d'ombres. Seulement des traits de 1 px tres fins et des textes bien disposes. Les couleurs viennent de `index.css` (theme sombre et theme clair), aucune couleur propre a la page.
- Ordinateur (au moins 1100 px de large et 640 px de haut, le meme seuil que l'accueil et les avis) : la page ne defile pas et le bloc est centre en hauteur et en largeur (46 rem au plus). A gauche le site (choix, actions, coordonnees), a droite les points de contact en lignes separees par un trait fin, avec une ligne de libelles au dessus. Un trait vertical fin separe les deux colonnes.
- Telephone et tablette : tout est l'un sous l'autre et la page defile. Chaque point de contact est une grande carte sans cadre ; les cartes se font glisser de gauche a droite (`scroll-snap`), sans barre de defilement visible.
- Fichiers dans `frontend/tableau-de-bord/src` : `styles/sites.css` (nouveau, 585 lignes), `composants-sites/liste-points.tsx`, `composants-sites/formulaire-site.tsx`, `composants-sites/creation-masse.tsx`, `pages/sites-points-de-contact/page-sites.tsx`.
- Backend non modifie, aucun texte ajoute (fr et en), aucune dependance ajoutee. `tsc -b`, `eslint` sur les 4 fichiers .tsx et `vite build` sans erreur.

**Decisions**
- Ecran fixe : les points sont coupes en pages avec `utiliserPages` (le hook de l'accueil). Une ligne fait 57 px et la ligne de libelles 25 px (constantes `HAUTEUR_LIGNE` et `HAUTEUR_ENTETE` de `liste-points.tsx`, a garder egales a `styles/sites.css`). Le nombre de points par page suit la hauteur de l'ecran, avec des fleches et "Page X sur Y".
- Telephone : une seule page, tous les points sont dans la rangee de cartes (pas de pagination).
- Un seul bloc a la fois dans la colonne de gauche : les coordonnees, ou le formulaire de creation, ou celui de modification, ou la creation en masse. La creation en masse n'est plus un bloc toujours affiche : c'est une action "Creer des points en masse" qui ouvre et ferme le formulaire. Cela evite le defilement sur ordinateur.
- Filet de securite : si un formulaire est trop long pour un petit ecran, seule la colonne de gauche defile (barre fine). Rien d'autre ne defile.
- Champs sans cadre : un trait fin dessous, qui devient vert au clic et rouge en cas d'erreur. Boutons sans cadre, en texte ; le bouton principal garde son fond plein.
- Pas de barre de recherche pour l'instant (a ajouter plus tard si besoin). Pas d'images sur les cartes : les points de contact n'en ont pas dans les donnees, et le QR reste reserve a l'ecran E11.
- Le centrage utilise `:has()` (`.sites-contenu:has(.sites-corps)`) pour que la hauteur fixe ne s'applique qu'a la page avec un site choisi, pas aux messages de chargement ou d'erreur.

**A faire ensuite**
- Controle a l'ecran, a la main : ordinateur (pas de defilement, bloc centre, changement de nombre de points quand on reduit la hauteur de la fenetre), telephone a 390 px (cartes a glisser), themes sombre et clair, formulaires (creation, modification, creation en masse), Gestionnaire (lecture seule, sans boutons).
- Jour 19 : ecran E10 (questionnaires, liste et editeur).

**Point d'attention**
- Meme remarque qu'aux jours 15, 17 et 18 : `eslint` lance sur tout `src` signale des erreurs `react-hooks/rules-of-hooks` dans les hooks nommes `utiliser...`. Aucune dans les fichiers du design.


## Jour 18 (design Premium) - samedi 7 novembre 2026 : page Sites et tables en cartes a faire glisser

**Fait**
- Meme branche `design-sites-et-tables`. Cette entree remplace le design de l'entree precedente (colonnes, lignes a traits fins, pages avec fleches) par la maquette Premium.
- Ecran E12 redessine : en haut le choix du site et ses boutons, puis le titre et les coordonnees, la recherche, et une rangee de grandes cartes (une par point de contact) qu'on fait glisser de gauche a droite. Chaque carte montre le statut, un grand numero, le nom et le questionnaire.
- Fichiers dans `frontend/tableau-de-bord/src` : `styles/sites.css` (661 lignes, reecrit), `composants-sites/liste-points.tsx` (413 lignes), `composants-sites/creation-masse.tsx` (329 lignes), `pages/sites-points-de-contact/page-sites.tsx` (375 lignes), puis 11 textes ajoutes dans `traductions/fr/textes.ts` et `traductions/en/textes.ts` (+12 lignes chacun).
- Backend, hooks et `utiliserSitesPoints` non modifies, aucune dependance ajoutee. `tsc -b`, `eslint` sur les 4 fichiers .tsx et les 2 fichiers de textes, et `vite build` sans erreur. Plus aucune cle de texte manquante en francais comme en anglais.

**Decisions**
- Rond crayon d'une carte (Responsable seulement) : la carte passe en edition sur place (nom, questionnaire, activer ou desactiver, enregistrer ou annuler). Le Gestionnaire lit seulement, sans aucun bouton.
- Un seul panneau ouvert a la fois sous la barre d'actions : nouveau site, gerer le site (modifier, activer ou desactiver), creer en masse, ajouter une table.
- Ajouter une table ouvre la creation en masse avec le premier et le dernier numero deja remplis au prochain numero libre. Il n'y a pas de creation d'un point isole dans le backend, donc rien n'a change cote serveur.
- Recherche : elle filtre les cartes sur l'ecran, par nom ou par zone, sans appel a l'API.
- Points de pagination : calcules d'apres la largeur visible, ils suivent le defilement et un clic fait defiler. `utiliserPages` n'est plus utilise ici, il reste intact pour l'accueil.
- La page defile normalement si l'ecran est trop bas (le `<main>` s'en charge). Plus d'ecran fixe pour cette page.
- Couleurs : uniquement les variables de `index.css`. En theme clair, les cartes et les pastilles prennent le gris doux, car la surface est blanche comme la page.

**A faire ensuite**
- Controle a l'ecran, a la main : ordinateur et telephone a 390 px, themes sombre et clair, avec 2 puis 40 points (defilement, points de pagination, recherche, message "aucun point ne correspond"), edition sur place d'une carte, panneaux (nouveau site, gerer le site, creer en masse, ajouter une table), Gestionnaire en lecture seule.
- Jour 19 : ecran E10 (questionnaires, liste et editeur).

**Points d'attention**
- Le texte `sites.liste.videResponsable` dit encore "le bloc Creer des points en masse ci-dessous" ; avec ce design le bouton est en haut de la page. A corriger plus tard.
- L'entree "Jour 18 (design)" est presente deux fois dans ce journal, a l'identique. A nettoyer plus tard.


## Jour 20 - dimanche 8 novembre 2026 : questionnaires (2), apercu, versions et suppression (ecran E10)

**Fait**
- Backend, module `modules/questionnaires` : `services/versions.ts` (historique d'un questionnaire : numero, publiee ou non, dates, nombre de questions et d'avis par version) et `services/suppression.ts` (suppression douce). Deux routes reservees au Responsable dans `questionnaires.routes.ts` : `GET /questionnaires/:id/versions` et `DELETE /questionnaires/:id` (controleurs `listerLesVersions` et `supprimerUnQuestionnaire`).
- Suppression : un questionnaire sans avis est supprime (`supprime_le` rempli) et ses points de contact sont detaches (la reponse donne `points_contact_detaches`). Avec au moins un avis : 409 `QUESTIONNAIRE_AVEC_AVIS` (avec `nombre_avis`), rien ne change, il faut le desactiver. Questionnaire d'une autre organisation : 404. Gestionnaire : 403.
- Test `backend/tests/integration/questionnaires-versions-suppression.test.ts` (10 tests) : scenario 9 (modifier un questionnaire qui a des avis cree la version 2, l'ancien avis et sa reponse restent sur la version 1), historique des versions, suppression refusee avec avis et acceptee sans avis, acces refuse au Gestionnaire (403) et isolation entre organisations (404).
- Page d'avis (`frontend/application-avis-public/src`) : page `/apercu` (`pages/6-apercu/page-apercu.tsx`, route ajoutee dans `App.tsx`). Elle rejoue le parcours avec les vrais ecrans (accueil, questions, commentaire, remerciement), sans appel a l'API, sans scan, sans avis envoye et sans brouillon garde.
- Tableau de bord (`frontend/tableau-de-bord/src`) : `utilitaires/vers-apercu-public.ts` (brouillon de l'editeur vers le format de la page d'avis), `composants-questionnaires/apercu-telephone.tsx` (cadre de telephone), `hooks/utiliser-gestion-questionnaire.ts`, `composants-questionnaires/panneau-publication.tsx` (publier, activer ou desactiver, dates de debut et de fin, choix de plusieurs points de contact), `hooks/utiliser-versions-questionnaire.ts`, `composants-questionnaires/historique-versions.tsx` et `styles/publication-questionnaire.css`. Types et services (`types/questionnaires.ts`, `services/questionnaires.ts`) : versions, dates, points de contact, publier, activer, desactiver, supprimer.
- Editeur (`pages/questionnaires/page-editeur-questionnaire.tsx`) : apercu en direct a droite, sections Publication, Dates, Points de contact et Versions sous le formulaire, bouton Supprimer. Liste (`page-questionnaires.tsx`, `utiliser-liste-questionnaires.ts`, `detail-questionnaire.tsx`) : Supprimer dans le menu ... du panneau de detail, avec confirmation.
- Textes fr et en : blocs `suppression` (dans `editeur`), `apercu`, `publication` et `versions`, plus `supprimer` dans le detail (78 textes, memes cles dans les deux langues).
- `tsc -b` sans erreur dans le tableau de bord et dans la page d'avis.

**Decisions**
- Apercu : les vrais ecrans de la page d'avis, affiches dans un cadre de telephone (iframe) et alimentes par le brouillon de l'editeur a chaque modification (postMessage). Le tableau de bord et la page d'avis sont deux applications separees : on ne copie aucun composant, et le client voit exactement la meme chose. Rien n'est envoye au serveur.
- Suppression : douce, reservee au Responsable, refusee des qu'un avis existe (on desactive alors le questionnaire, ce qui garde les avis et les statistiques). La confirmation du navigateur indique combien de points de contact seront detaches.
- Versions : modifier un questionnaire qui a des avis cree la version suivante (comportement deja en place). Si la version precedente etait publiee, la nouvelle l'est aussi des l'enregistrement, pour que les clients ne voient pas une page d'erreur pendant la modification.
- Publier utilise la derniere version enregistree : le bouton Publier est bloque tant que le brouillon n'est pas enregistre.
- Les sections Publication, Dates, Points de contact et Versions n'apparaissent qu'une fois le questionnaire cree (pas en mode nouveau), pour le Responsable.
- Dates de debut et de fin saisies et affichees a l'heure de Lome (UTC+0), sans conversion de fuseau.
- Points de contact : la liste complete est enregistree d'un coup.

**A faire ensuite**
- Verifications du soir, a faire a la main : modifier un questionnaire qui a deja des reponses (version 2 creee, anciens avis intacts, historique des versions correct) ; mettre des dates de debut et de fin dans le passe puis scanner le QR code (bonne page cote client) ; associer un questionnaire a plusieurs points de contact ; supprimer un questionnaire sans avis (points detaches) et essayer d'en supprimer un qui a des avis (message, il reste dans la liste) ; ouvrir l'apercu en francais puis en anglais.
- Lancer `npm test` dans backend et noter le resultat.
- Jour 21 : exports et rapports (`POST /exports` en csv, xlsx et pdf, ecran E16).

**Points d'attention**
- `eslint` sur les fichiers du jour : 38 erreurs, toutes `react-hooks/rules-of-hooks` dans les hooks nommes `utiliser...` (18 dans `utiliser-gestion-questionnaire.ts`, 16 dans `utiliser-liste-questionnaires.ts`, 4 dans `utiliser-versions-questionnaire.ts`), meme cause que les jours 15, 17 et 18. Aucune autre erreur. A traiter plus tard.
- En developpement, l'apercu a besoin que la page d'avis tourne (port 5173 du meme ordinateur) : sinon le cadre reste vide. En production il utilise la meme adresse que le tableau de bord : a verifier a la mise en ligne.
- Onze textes `sites.*` manquent encore en anglais (hors jour 20).


## Jour 21 - mardi 10 novembre 2026 : exports et rapports, robot et ecran E16

**Fait**
- Backend, module `modules/rapports` : `validations/exports.ts` (corps de `POST /exports` et `POST /exports/analyse` : format csv, xlsx ou pdf, langue, filtres identiques a ceux de `GET /avis`), `services/collecte-avis.ts` (lecture des avis filtres par paquets, une ligne par avis, une colonne par question), `services/export-csv.ts`, `services/export-xlsx.ts`, `services/analyse.ts` (points forts, points faibles et pistes d'action), `services/rapport-pdf.ts`, `controleurs/exports.controleur.ts` et `routes/exports.routes.ts` (branchee dans `app.ts` par 2 lignes). Dependance ajoutee dans backend : `exceljs`.
- Tests : `backend/tests/integration/exports.test.ts` (30 tests : accents et BOM du CSV, colonnes Excel, PDF valide, 1 000 avis en moins de 10 s pour le scenario 10, gestionnaire limite a son perimetre) et `isolation-exports.test.ts` (7 tests : les routes d'exports ajoutees au test d'isolation entre organisations).
- Tableau de bord (`frontend/tableau-de-bord/src`) : `types/exports.ts`, `services/exports.ts`, `services/telechargement.ts` (envoi POST accepte), `utilitaires/comprendre-recherche.ts` (le texte tape devient format, periode et filtres), `hooks/utiliser-export.ts` (etat de l'ecran, analyse, creation et telechargement du fichier).
- Ecran E16 : `composants-exports/robot.tsx` (robot SVG, 5 humeurs, yeux qui suivent le curseur, ressorts), `barre-recherche-export.tsx`, `etapes-export.tsx` (indications 1 a 4), `choix-format.tsx`, `panneau-analyse.tsx`, `pages/rapports-exports/page-exports.tsx`, `styles/exports.css`, route `/exports` dans `App.tsx` (elle remplace le message "en construction").
- Textes fr et en : bloc `exports` (64 textes, memes cles dans les deux langues).
- Frontend : `tsc -b` et `eslint` sans erreur sur les fichiers du jour, et `vite build` sans erreur (testes sur une copie du depot).

**Decisions**
- Analyse du robot calculee par des regles (seuils, comparaisons, classements) sur les memes chiffres que le tableau de bord. Ce n'est pas une IA externe : rien ne quitte le serveur, et c'est gratuit. Un vrai modele pourra etre branche plus tard, avec l'accord de DTS (cout et confidentialite des avis).
- L'analyse ne tient compte que de la periode, du site, du point de contact et du questionnaire. Les autres filtres de l'export (statut, negatifs, note, recherche) ne s'y appliquent pas. Sans dates : les 30 derniers jours.
- Sans dates, csv et xlsx exportent tous les avis ; le rapport pdf prend les 30 derniers jours. Periode limitee a 366 jours pour le pdf et l'analyse, comme le tableau de bord.
- Limite de 50 000 avis par export : au dela, rien n'est lu (erreur `EXPORT_TROP_VOLUMINEUX`) et l'utilisateur doit reduire la periode ou ajouter un filtre.
- CSV : UTF-8 avec BOM (accents corrects dans Excel). Separateur point-virgule et virgule decimale en francais, virgule et point en anglais. Un texte qui commence par `=`, `+`, `-` ou `@` est precede d'une apostrophe, pour qu'Excel ne le lise pas comme une formule.
- Excel : feuille "Avis" (notes en nombres, vraie date) et feuille "Analyse" avec les conclusions du robot. Deux questions de versions differentes, avec le meme texte et le meme type, partagent la meme colonne.
- Les coordonnees du client ne sortent que s'il a coche la case de consentement.
- L'organisation et le perimetre du gestionnaire viennent de la session, jamais du corps de la requete. Chaque fichier genere ecrit une ligne `EXPORT_GENERE` dans le journal d'audit. Noms des fichiers : `avis-AAAA-MM-JJ.xlsx` et `rapport-avis-AAAA-MM-JJ.pdf`.
- Rapport PDF sur 2 pages (Helvetica) : page 1 avec logo, periode, resume, six indicateurs et trois graphiques dessines en vecteur ; page 2 avec trois points forts, trois points faibles et les pistes d'action.
- Ecran : le Responsable et le Gestionnaire l'utilisent ; l'administrateur DTS (sans organisation) est renvoye a l'accueil. Le robot comprend le francais et l'anglais, quelle que soit la langue de l'ecran. Presque tout en classes Tailwind ; `exports.css` ne contient que le halo de la barre et l'apparition des pastilles, importe par `barre-recherche-export.tsx` (comme `sites.css` par `liste-points.tsx`).
- La liste `ECRANS_A_VENIR` de `App.tsx` est maintenant vide (typee), le mecanisme reste pour les prochains ecrans.

**A faire ensuite**
- Fichier 26 : entree dans `apres-un-pull.md` (`npm install` dans backend pour `exceljs`).
- Verifications du soir, a faire a la main : exporter 1 000 avis en Excel en moins de 10 secondes avec les accents corrects (scenario 10) ; ouvrir le CSV dans Excel (accents) ; PDF propre (logo, periode, graphiques) ; un gestionnaire n'exporte que son perimetre ; l'analyse du robot correspond aux chiffres du tableau de bord ; l'ecran sur ordinateur, tablette et telephone, themes sombre et clair.
- Lancer `npx tsc --noEmit` et `npm test` dans backend et noter le resultat.
- Cloture : pull request vers main, fusion, `git checkout main` puis `git pull`. Ensuite jour 22 (back-office DTS : organisations et modeles sectoriels).

**Points d'attention**
- `npx eslint src` sur tout le dossier signale environ 230 erreurs `react-hooks/rules-of-hooks` dans les anciens hooks nommes `utiliser...`, y compris `utiliser-langue.ts` qui date d'avant le jour 21. Aucune dans les fichiers du jour 21.
- Si le planning prend du retard, le rapport PDF est la premiere chose a couper (on garde les exports CSV et Excel).


## Jour 22 - jeudi 12 novembre 2026 : back-office DTS, organisations et modeles sectoriels

**Fait**
- Backend, module `modules/administration` : `validations/organisations.ts`, `services/organisations.ts` (creer avec clonage du modele du secteur, lister, lire, modifier, suspendre, reactiver), `services/premier-responsable.ts` (invitation avec `creerInvitation` du jour 18), `controleurs/organisations.controleur.ts` et `routes/organisations.routes.ts`, branchee dans `app.ts` sur `/api/v1/admin/organisations`.
- Suspension : `middleware/exiger-connexion.ts` refuse la session en cours d'une organisation suspendue (401 `ORGANISATION_SUSPENDUE`), `auth.controleur.ts` refuse la connexion (403 `ORGANISATION_SUSPENDUE`, apres la verification du mot de passe) et `/auth/moi` renvoie 401. Le QR code utilisait deja la page claire du serveur.
- Backend, module `modules/secteurs` : `validations/secteurs.ts`, `services/secteurs.ts` (lister, lire, creer, modifier, themes, questionnaires types), `controleurs/secteurs.controleur.ts` et `routes/secteurs.routes.ts`, branchee dans `app.ts` sur `/api/v1/admin/secteurs`.
- Donnees de depart : `prisma/donnees-initiales/secteurs/modeles-sectoriels.ts` (themes et questions des 6 modeles, annexe A1 a A5 et general, en francais et en anglais) et `prisma/seed.ts` reecrit : il installe les themes et les modeles manquants et peut etre relance sans doublon.
- Tests : `admin-organisations.test.ts` (13 tests : creation, suspension avec connexion et QR bloques, reactivation, invitation), `admin-secteurs.test.ts` (12 tests) et `isolation-admin.test.ts` (4 tests : 401 pour un visiteur sur les 14 routes admin, 403 pour un Responsable et un Gestionnaire avec la base inchangee, controle positif de l'administrateur). `isolation-admin.test.ts` : 1 fichier, 4 tests passes.
- Aucun fichier frontend aujourd'hui (la page de suspension et ses textes existaient deja).

**Decisions**
- Routes reservees a l'administrateur DTS : `exigerConnexion` puis `exigerRole("ADMINISTRATEUR")`, sans `exigerOrganisation` (le compte DTS n'a pas d'organisation). Les offres (`/admin/offres`) ne font pas partie du jour.
- Pas de logo a la creation : le premier responsable l'ajoute dans l'ecran E14.
- Statut a la creation : ESSAI (par defaut) ou ACTIF. Le secteur et le statut ne se modifient pas par `PATCH` : la suspension et la reactivation ont leurs routes. La reactivation remet toujours ACTIF.
- Premier responsable : invite par `POST /admin/organisations/{id}/inviter-responsable` avec seulement l'e-mail (role Responsable, sans site). Une invitation qui echoue ne bloque pas la creation et on peut la renvoyer. Refus 409 si l'organisation a deja un responsable actif.
- A la creation, le modele du secteur est copie automatiquement dans l'organisation, en brouillon (scenario 13 : organisation sante operationnelle en moins de 15 minutes).
- Modele general : l'annexe A ne le decrit pas, il reprend les 4 themes du seed (accueil, service, proprete, prix) en etoiles, plus le NPS.
- Avertissement sante : dans le message d'accueil du modele, en francais et en anglais, donc affiche sur l'ecran E1.
- Le code d'un secteur et celui d'un theme ne changent jamais (le seed et le clonage s'appuient dessus). Un secteur desactive n'est plus propose a la creation d'une organisation.

**A faire ensuite**
- Fichier 17 : entree dans `apres-un-pull.md` (relancer le seed apres un pull pour installer les modeles).
- Verifications du soir, a faire a la main : creer une organisation sante par l'API (modele present, avec l'avertissement) ; inviter son premier responsable (e-mail dans Mailpit) ; organisation suspendue bloquee (connexion refusee, QR code avec la page claire) puis reactivee ; un Responsable recoit 403 sur les routes admin ; seed lance deux fois sans doublon.
- Lancer `npm test` dans `backend` (Docker Desktop ouvert, base demarree) et noter le resultat.
- Cloture : pull request vers main, fusion, `git checkout main` puis `git pull`. Ensuite jour 23 (back-office DTS : ecrans E17 et E18).

**Points d'attention**
- `npx tsc --noEmit` dans `backend` ne verifie pas le dossier `tests` (le `tsconfig` n'inclut que `src`) : les fichiers de test ne sont controles que par `vitest`.
- La connexion est limitee a 10 essais par minute : chaque fichier de test en garde le compte dans son en-tete (6 pour `admin-organisations.test.ts`, 4 pour `isolation-admin.test.ts`).
- Le service d'e-mails de DTS n'est pas encore choisi : on garde Mailpit.


## Jour 23 - samedi 14 novembre 2026 : back-office DTS, ecrans E17 (organisations) et E18 (modeles sectoriels)

**Fait**
- Tableau de bord (`frontend/tableau-de-bord/src`), donnees et appels : `types/admin.ts` et `services/admin.ts` (appels `/admin/organisations` et `/admin/secteurs`).
- Hooks : `hooks/utiliser-organisations-admin.ts` (liste, creation, suspension, invitation) et `hooks/utiliser-secteurs-admin.ts` (liste, fiche, themes, modeles types).
- Ecran E17 : `pages/administration/organisations/page-organisations.tsx`, avec `composants-admin/pastille-statut-organisation.tsx`, `formulaire-organisation.tsx` (creation et modification), `formulaire-invitation-responsable.tsx` (premier responsable) et `confirmation-suspension.tsx` (confirmation sur place de la suspension et de la reactivation).
- Ecran E18 : `pages/administration/modeles-sectoriels/page-modeles-sectoriels.tsx`, avec `composants-admin/formulaire-secteur.tsx` (creation et modification), `liste-themes-secteur.tsx` (ajout et modification des themes) et `modeles-secteur.tsx` (questionnaires types en lecture seule).
- Branchement : routes `admin/organisations` et `admin/secteurs` dans `App.tsx` (4 lignes), groupe "Administration DTS" dans `mise-en-page/menu-lateral.tsx` (visible seulement pour l'administrateur) et deux icones dans `mise-en-page/icones-menu.tsx`.
- Textes : `traductions/fr/admin.ts` et `traductions/en/admin.ts` (231 textes, memes cles et memes accolades dans les deux langues), enregistres sous la cle `admin` dans `fr/textes.ts` et `en/textes.ts` (3 lignes chacun).
- Aucun fichier backend aujourd'hui : les 14 routes admin du jour 22 suffisaient.
- Frontend : `tsc -b` sans erreur et `vite build` sans erreur ; `eslint` sur les 20 fichiers modifies : 49 erreurs `react-hooks/rules-of-hooks`, aucune autre (testes sur une copie du depot).

**Decisions**
- Acces : le menu et les deux pages sont reserves a l'administrateur DTS. Les autres roles sont renvoyes a l'accueil et les hooks n'appellent pas l'API pour eux ; le serveur reste la vraie barriere (403).
- Apres la creation d'une organisation, le formulaire d'invitation du premier responsable s'affiche tout de suite. Une invitation ratee ne bloque rien : on peut la renvoyer avec "Inviter le responsable" depuis la liste.
- Suspension et reactivation : toujours avec une confirmation qui nomme l'organisation.
- Pas de logo a la creation : le premier responsable l'ajoute dans les parametres de l'organisation. Ses tables sont creees par lui-meme dans l'ecran E12.
- E18 : on cree et on modifie les secteurs et leurs themes. Les questionnaires types sont en lecture seule. Le code d'un secteur et celui d'un theme ne changent plus apres la creation.
- Un secteur sans questionnaire type affiche un message clair et permet quand meme de creer une organisation. Apres la creation d'un secteur, l'ecran propose d'en creer une.

**A faire ensuite**
- Fichier 19 : entree dans `apres-un-pull.md` (rien a relancer cote seed ; noter les nouvelles pages admin).
- Verifications du soir, a faire a la main : menu E17 et E18 visible pour l'administrateur DTS, absent pour un responsable ou un gestionnaire (adresse tapee a la main renvoyee a l'accueil) ; scenario 13 (organisation sante creee depuis E17, invitation lue dans Mailpit, acceptee, tables creees dans E12, en moins de 15 minutes, temps note) ; modele sante copie en brouillon avec l'avertissement ; organisation suspendue (connexion refusee, QR code avec la page claire) puis reactivee ; nouveau secteur cree dans E18 puis organisation de ce secteur creee dans E17 ; tout lisible en francais et en anglais sur ordinateur, tablette et telephone.
- Lancer `npm test` dans `backend` : toujours 23 fichiers et 320 tests attendus (aucun changement backend), noter le resultat.
- Cloture : `git status --short`, pull request vers main (titre : "Jour 23 : back-office DTS (ecrans E17 et E18)"), fusion, `git checkout main` puis `git pull`. Ensuite jour 24 (journal d'audit, vue globale E19 et support).

**Points d'attention**
- Les 49 erreurs `react-hooks/rules-of-hooks` viennent des hooks nommes `utiliser...`, que la regle ne reconnait pas (comme les anciens fichiers) ; la configuration de la regle viendra un autre jour.
- Le jour 23 est fait en avance sur le planning (prevu le mardi 17 novembre).
- Le service d'e-mails de DTS n'est pas encore choisi : on garde Mailpit.


## Jour 24 - samedi 14 novembre 2026 : journal d'audit, vue globale E19 et support en lecture seule

**Fait**
- Backend, journal d'audit (`modules/journal-audit`) : `validations/journal.ts` (filtres page, limite, utilisateur, action, organisation, du, au), `services/consultation-journal.ts` (lecture filtree, e-mail de l'auteur, nom de l'organisation, details nettoyes), `controleurs/journal.controleur.ts` et `routes/journal.routes.ts` (GET `/api/v1/admin/journal-audit`, administrateur seulement).
- Backend, vue globale E19 (`modules/administration`) : `services/vue-globale.ts`, `controleurs/vue-globale.controleur.ts` et `routes/vue-globale.routes.ts` (GET `/api/v1/admin/vue-globale`).
- Petites insertions : `journal-audit/services/journal.ts` (`entite` et `entiteId` facultatifs, les anciens appels ne changent pas) et `avis/controleurs/suivi.controleur.ts` (action `AVIS_STATUT_MODIFIE` avec ancien et nouveau statut).
- Backend, accord de support (`modules/organisations`) : `validations/acces-support.ts`, `services/acces-support.ts`, `controleurs/acces-support.controleur.ts` et `routes/acces-support.routes.ts` (GET, POST et DELETE `/api/v1/organisation/acces-support`, Responsable seul).
- Backend, consultation de support : `middleware/exiger-acces-support.ts` (accord verifie a chaque requete, ecrit `SUPPORT_CONSULTATION`), `administration/services/consultation-support.ts`, `controleurs/support.controleur.ts` et `routes/support.routes.ts` (7 routes GET sous `/api/v1/admin/support/organisations/:id/...` : fiche, indicateurs, avis, un avis, sites, points de contact, utilisateurs).
- Branchement : 4 groupes de routes dans `app.ts`.
- Tests : `admin-journal-vue-globale.test.ts` et `support-lecture-seule.test.ts` (nouveaux) ; `isolation-admin.test.ts` : les 9 nouvelles routes admin (401 visiteur, 403 Responsable et Gestionnaire).
- Tableau de bord (`frontend/tableau-de-bord/src`), donnees : `types/suivi-dts.ts` et `services/suivi-dts.ts`.
- Journal : `hooks/utiliser-journal-audit.ts`, `composants-admin/filtres-journal-audit.tsx` et `liste-journal-audit.tsx`, `pages/administration/journal-audit-vue-globale/page-journal-audit.tsx`.
- Ecran E19 : `hooks/utiliser-vue-globale.ts`, `composants-admin/cartes-vue-globale.tsx`, `courbe-avis-par-jour.tsx` et `liste-erreurs-recentes.tsx`, `page-vue-globale.tsx` (meme dossier que le journal).
- Support : `hooks/utiliser-accord-support.ts` et `composants-parametres/accord-support.tsx` (bloc dans l'ecran E14, insere dans `page-parametres.tsx`), `hooks/utiliser-support.ts`, `composants-admin/consultation-support.tsx`, `pages/administration/support/page-support-organisation.tsx`, bouton "Support" dans `page-organisations.tsx` (E17).
- Branchement : 3 routes dans `App.tsx` (`admin/journal-audit`, `admin/vue-globale`, `admin/organisations/:id/support`), 2 entrees dans `menu-lateral.tsx` et 2 icones dans `icones-menu.tsx`.
- Textes : `traductions/fr/suivi-dts.ts` et `en/suivi-dts.ts` (148 textes, memes cles et memes accolades dans les deux langues), enregistres sous la cle `suiviDts` dans `fr/textes.ts` et `en/textes.ts` (2 lignes chacun).
- Frontend : `tsc -b` sans erreur ; `eslint` sur les 25 fichiers du jour : 37 erreurs `react-hooks/rules-of-hooks`, aucune autre (testes sur une copie du depot).

**Decisions**
- Acces : journal, vue globale et consultation de support reserves a l'administrateur DTS (menu, redirection vers l'accueil, 403 du serveur).
- Le journal n'affiche jamais de secret : toute cle de details qui ressemble a un mot de passe, un jeton ou un secret est retiree avant l'envoi.
- E19 : organisations par statut, utilisateurs par role, avis par jour sur 30 jours (somme des agregats quotidiens). "Erreurs recentes" = actions d'echec du journal des 7 derniers jours, car il n'y a pas de table d'erreurs du serveur (Sentry est prevu au jour 28).
- Accord de support : donne par le Responsable seul, dans l'ecran E14, pour 1 heure, 24 heures ou 7 jours. Un seul accord actif par organisation : un nouvel accord remplace le precedent. L'organisation vient toujours de la session.
- Consultation : lecture seule, accord verifie a CHAQUE requete (sans accord, expire ou retire : 403). Aucune route d'ecriture sous `/admin/support` (une telle requete donne 404). Aucune route existante n'a ete ouverte a DTS.
- Les coordonnees des clients (nom, telephone, e-mail) sont masquees dans la consultation de support.
- Chaque accord donne, retire et chaque consultation ecrit une ligne dans le journal (`SUPPORT_ACCES_ACCORDE`, `SUPPORT_ACCES_RETIRE`, `SUPPORT_CONSULTATION`).

**A faire ensuite**
- Fichier 46 : entree dans `apres-un-pull.md` (rien a relancer cote seed ni migration, la table `acces_support` existe deja ; noter les nouvelles routes admin, l'interrupteur de l'ecran E14 et les nouvelles pages).
- Lancer `npx tsc --noEmit` dans `backend`, puis `npm test` (Docker Desktop ouvert, base demarree) : les 23 fichiers et 320 tests du depart, plus les nouveaux, doivent tous passer ; noter le resultat.
- Verifications du soir, a faire a la main : journal (chaque action retrouvee avec auteur et date, filtres, aucun secret), acces par role, chiffres de E19 egaux a un comptage dans Prisma Studio, support (sans accord, avec accord, apres retrait, coordonnees masquees), FR et EN, ordinateur, tablette et telephone.
- Cloture : `git branch --show-current`, `git status --short`, pull request vers main (titre : "Jour 24 : journal d'audit, vue globale E19 et support en lecture seule"), fusion, `git checkout main` puis `git pull`. Fin de la semaine 4.

**Points d'attention**
- Les 37 erreurs `react-hooks/rules-of-hooks` viennent des hooks nommes `utiliser...`, que la regle ne reconnait pas (comme les anciens fichiers) ; la configuration de la regle viendra un autre jour.
- La liste des consultations de support cote organisation n'est pas dans ce jour.
- Le jour 24 est fait en avance sur le planning (prevu le mercredi 18 novembre).
- Le service d'e-mails de DTS n'est pas encore choisi : on garde Mailpit.

## Reglages de la recette du jour 24 - samedi 14 novembre 2026 : role de chaque carte du tableau de bord

**Fait**
- Branche `reglagedetail`. Le panneau qui s'ouvre au clic sur une carte de l'accueil affiche maintenant, sous la phrase existante, deux petits blocs : "A quoi ca sert" et "Comment le lire" (NPS, CSAT, note moyenne, nombre d'avis, taux de reponse, alertes ouvertes).
- Petites insertions, sans reecriture : `composants-tableau/panneau-detail.tsx` (`DetailCarte` recoit `role` et `lecture`, facultatifs), `pages/tableau-de-bord/page-accueil.tsx` (les six cartes les envoient), `styles/accueil.css` (style des deux blocs), `traductions/fr/textes.ts` et `traductions/en/textes.ts` (`tableau.accueil.blocs`, `roles` et `lectures`).

**Constats de la recette, a regler plus tard sur cette branche**
- La couleur principale de l'organisation (E14) est bien enregistree, mais elle ne change rien dans le tableau de bord ni sur la page d'avis : elle sert seulement aux chevalets PDF. A decider avec DTS.
- Le telephone d'un site accepte n'importe quel texte (30 caracteres maximum). La regle du telephone client (`+`, chiffres, espaces, parentheses, tirets, 6 a 30 caracteres) pourrait etre reprise.
- La page QR codes ne se rafraichit pas toute seule : seuls le tableau de bord (10 secondes) et la cloche (30 secondes) le font.
- Le scan reste compte a l'ouverture de la page d'avis : le taux de reponse et la conversion d'un QR code en dependent.

## Jour 28 (partie 1) - lundi 16 novembre 2026 : sauvegarde et restauration

**Fait**
- Branche `jour-28-sauvegarde-restauration`. Scripts bash dans `backend/scripts/sauvegarde/`.
- `sauvegarder.sh` : sauvegarde la base (`pg_dump -Fc`) et les logos (archive `tar.gz` du volume `donnees-logos`) dans `sauvegardes/`, fichiers dates, lisibles par leur proprietaire seulement ; verifie que chaque fichier est lisible avant de le garder ; supprime les sauvegardes de plus de 30 jours (`RETENTION_JOURS`).
- `restaurer.sh` : restaure une sauvegarde de la base (et des logos avec `--logos`). Une base vide ou nouvelle (`BASE_CIBLE`) se restaure directement ; une base qui contient deja des tables demande `--ecraser` et la saisie de son nom (`--oui` pour ne pas demander). Restauration en une seule transaction.
- `verifier-restauration.sh` (scenario 12) : sauvegarde, restaure dans une base temporaire vide, puis compare table par table le nombre de lignes et une empreinte du contenu. La vraie base n'est jamais touchee. Codes de sortie : 0 identique, 1 echec, 2 test non concluant (la base a change pendant le test).
- `.gitignore` : `/sauvegardes/` (vraies donnees, jamais dans Git).
- `documentation/guides/sauvegarde-restauration.md` : procedure, ligne cron pour la sauvegarde quotidienne sur le serveur, tableau des resultats de test.

**Decisions**
- La sauvegarde couvre la base et les logos. Le fichier `.env` n'y est pas : il se garde a part, hors de Git.
- Restaurer la base de la plateforme exige que l'application soit arretee (`docker compose stop application`), puis `docker compose up -d application`.
- `--logos` ne s'utilise que pour la base de la plateforme, pas avec `BASE_CIBLE`.

**A faire ensuite**
- Lancer `bash backend/scripts/sauvegarde/verifier-restauration.sh` sur le PC (Docker Desktop ouvert, base demarree) et noter la date et le resultat dans le tableau du guide : pas encore fait au moment de cette entree.
- Entree du jour dans `apres-un-pull.md`.
- Reste du jour 28 au planning : journaux structures et page de sante de l'API, documentation OpenAPI (Swagger), Sentry si le temps le permet.
- Sur le serveur : installer la ligne cron du guide et prevoir une copie des sauvegardes sur une autre machine.
- Cloture : `git branch --show-current`, `git status --short`, pull request vers main (titre : "Jour 28 : sauvegarde et restauration de la base et des logos"), fusion, `git checkout main` puis `git pull`.

**Points d'attention**
- Les scripts sont en bash : sous Windows, les lancer avec Git Bash ou `bash` dans le terminal VS Code. Leur syntaxe est verifiee (`bash -n`), mais ils n'ont pas encore ete executes contre ton Docker : c'est le role du test de verification.
- Le jour 28 est fait en avance sur le planning (prevu le lundi 23 novembre).

## Jour 26 - lundi 16 novembre 2026 : securite avant l'hebergement

**Fait**
- Branche `jour-26-securite`, une seule pull request a la fin.
- `backend/package-lock.json` : `body-parser` passe de 2.3.0 a 2.4.0 et `fast-uri` de 3.1.8 a 3.1.9. `npm audit` passe de 4 a 2 vulnerabilites, dont 0 haute (restent `exceljs` et `uuid`, laisses pour l'instant). `package.json` ne change pas.
- `backend/src/middleware/verifier-origine.ts` : protection CSRF. Une requete qui modifie des donnees (POST, PUT, PATCH, DELETE) et qui porte le cookie de session ne passe que si son en-tete `Origin` est connu : dans `ORIGINES_AUTORISEES`, ou meme hote que la requete. Sinon : 403, code `ORIGINE_REFUSEE`.
- `backend/src/app.ts` : 3 lignes pour brancher ce controle juste apres `cookieParser`, avant les routes.
- `backend/src/modules/avis-public/routes/avis-public.routes.ts` : limite de scans de QR (`GET /api/v1/public/q/:code`) : 60 par minute et par adresse IP, reglable avec `LIMITE_SCAN_PAR_MINUTE` (valeur lue a chaque requete). Au-dela : 429, code `TROP_DE_REQUETES`. La limite d'envoi d'avis ne change pas.
- `backend/tests/integration/securite.test.ts` : 7 tests (6 pour le controle de l'origine, 1 pour la limite de scans). Le fichier cree son organisation et son utilisateur de test et les supprime a la fin.
- `.github/workflows/tests.yml` : GitHub Actions. A chaque push, une base PostgreSQL 17 jetable est creee, puis `npm ci`, generation du client Prisma, `npx tsc --noEmit`, migrations, seed et `npm test -- --no-file-parallelism`.

**Decisions**
- Le controle de l'origine ne regarde que les requetes qui portent le cookie de session : l'avis public et la connexion (sans cookie) ne sont pas touches. Les requetes sans en-tete `Origin` (curl, Thunder Client, tests) et les lectures (GET, HEAD, OPTIONS) passent toujours.
- Un site dont l'adresse differe de celle de l'API doit etre dans `ORIGINES_AUTORISEES` (adresses separees par des virgules). Derriere Nginx ou un tunnel, le meme hote passe tout seul. `docker-compose.yml` fixe deja `ORIGINES_AUTORISEES` a `PUBLIC_BASE_URL`.
- La limite de scans est large (60 par minute) : un restaurant entier peut partager le meme Wi-Fi. Elle freine surtout un robot qui essaie des codes au hasard.
- Dans GitHub Actions, les fichiers de test passent l'un apres l'autre (`--no-file-parallelism`) : `isolation-admin.test.ts` compte tous les secteurs de la base et echouait au hasard quand `admin-secteurs.test.ts` en creait en meme temps. En local, `npm test` reste parallele : si ce test echoue seul avec "secteurs : 6 contre 8", relancer une fois.
- Le mot de passe de la base dans `tests.yml` est une valeur de test (la base disparait a la fin du test) : ce n'est pas un secret.

**A faire ensuite**
- Entree du jour dans `apres-un-pull.md`.
- Cloture : `git branch --show-current`, `git status --short`, pull request vers main (titre : "Jour 26 : securite avant l'hebergement"), fusion, `git checkout main` puis `git pull`.
- Ensuite : l'hebergement.
- Plus tard, au choix : corriger le test des secteurs pour qu'il ne compte que les secteurs de depart, et traiter les 2 vulnerabilites restantes (`exceljs`, `uuid`).

**Points d'attention**
- Avant la fusion : verifier dans l'onglet Actions de GitHub que le test "Tests" de la branche a une coche verte.
- `npm audit fix --force` ne se lance jamais.
- Le client Prisma (`backend/generated/`) reste ignore par Git : GitHub Actions le genere a chaque lancement.

## Catalogue jour 1 - jeudi 3 decembre 2026 : base de donnees et API du catalogue

**Fait**
- Branche `catalogue-jour-1-base-et-api`, une seule pull request a la fin. C'est le jour 1 du planning en 4 jours (catalogue, commandes, avis publics).
- `backend/package.json` et `package-lock.json` : ajout de `sharp` (reduction et conversion des images en WebP).
- `backend/prisma/schema.prisma` et migration `catalogue_commandes_avis` : 6 nouvelles tables (`categorie_produit`, `produit`, `image_produit`, `commande`, `commande_ligne`, `commande_suivi`), le champ `compteur_commandes` sur `organisation`, les champs `commande_id` et `produit_id` sur `avis`. La base passe de 22 a 28 tables.
- `modeles-sectoriels.ts` : themes et questionnaire modele du secteur Commerce (le seed s'arrete si un secteur n'en a pas).
- `catalogue-demo.ts` et `seed.ts` : secteur Commerce et catalogue du restaurant de demonstration (4 categories, 12 produits).
- `backend/src/modules/catalogue/` : validations, services (categories, produits, images), controleurs et routes sous `/api/v1/catalogue`. Categories et produits : lister, creer, modifier, supprimer (plus lire un produit). Images : ajouter, retirer, changer l'ordre.
- `backend/src/app.ts` : 10 lignes pour brancher les routes et le dossier public des images (`/api/v1/images-produits`).
- `backend/tests/integration/isolation-catalogue.test.ts` : 9 tests (visiteur non connecte, Gestionnaire en lecture seule, isolation entre organisations pour les listes, les elements, les categories et les images, organisation refusee dans la requete, image WebP de 1200 pixels au plus). Les 9 passent sur le PC.

**Decisions**
- Le Responsable fait tout. Le Gestionnaire peut seulement lister et lire le catalogue.
- Prix en FCFA : entiers, de 1 a 10 000 000. Nom de categorie : 60 caracteres au plus, nom de produit : 120, description : 1000.
- Images : JPEG, PNG ou WebP reconnus d'apres leur contenu (le SVG est refuse), 5 Mo au plus, 10 images au plus par produit, reduites a 1200 pixels sur le plus grand cote et converties en WebP (qualite 80). Le fichier prend un nom genere au hasard ; la base garde seulement ce nom.
- Les images sont rangees dans `televersements/produits` a cote du serveur (ou dans `IMAGES_PRODUITS_DOSSIER` si renseigne). Le volume Docker et la sauvegarde des images sont prevus au jour 4.
- Les categories et les produits se suppriment avec `supprime_le` (suppression logique).
- Numero de commande court : compteur sur l'organisation. Jeton de suivi du client : stocke hache (`jeton_suivi_hash`).
- Table `commande_suivi` ajoutee par rapport au planning : historique des statuts avec auteur et date, comme `avis_suivi`.

**A faire ensuite**
- Entree du jour dans `apres-un-pull.md`.
- Verifier le soir du planning : tables visibles dans Prisma Studio, produit avec 3 images dans Thunder Client (images servies, legeres, en WebP). Pas encore confirme au moment de cette entree.
- Avant le jour 2, une migration est a prevoir pour des champs du planning qui ne sont pas dans le schema : `catalogue actif`, `avis actif` et intervalle de rappel sur `organisation` ; consentement de publication, `publie par` et prenom affiche sur `avis` ; remarque, cle unique anti-doublon, dernier rappel et nombre de rappels sur `commande`.
- Cloture : `git branch --show-current`, `git status --short`, pull request vers main (titre : "Catalogue jour 1 : base de donnees et API du catalogue"), fusion, `git checkout main` puis `git pull`.

**Points d'attention**
- Statuts d'une commande dans le schema : NOUVELLE, EN_PREPARATION, PRETE, LIVREE, ANNULEE. Le planning proposait Nouvelle, En preparation, Servie, Annulee : a trancher avant le jour 2 (les rappels s'arretent a un statut final).
- Le produit n'a qu'un champ `disponible` (le planning prevoyait `actif` et `en rupture` separes).
- Verifier dans l'onglet Actions de GitHub que le test "Tests" de la branche a une coche verte avant la fusion.

## Catalogue jour 1 (suite) - vendredi 4 decembre 2026 : champs du planning

**Fait**
- Meme branche `catalogue-jour-1-base-et-api`. Le planning du 1er decembre (PDF) demandait des champs absents du schema du 3 decembre : on les ajoute avant le jour 2, pour ne pas revenir dessus.
- `backend/prisma/schema.prisma` et migration `champs_planning_catalogue` : sur `organisation`, `catalogue_actif` (faux par defaut), `avis_actif` (vrai) et `intervalle_rappel_minutes` (30) ; sur `avis`, `consentement_publication`, `publie_par_id`, `publie_le` et `prenom_affiche` ; sur `commande`, `remarque`, `cle_idempotence` (unique), `dernier_rappel_le` et `nombre_rappels` ; sur `produit`, `actif` et `en_rupture` a la place de `disponible`.
- Statuts de commande alignes sur le PDF : NOUVELLE, EN_PREPARATION, SERVIE, ANNULEE (PRETE et LIVREE retires).
- `catalogue-demo.ts` et `seed.ts` : `actif` et `en_rupture` ; le produit de demonstration en rupture reste pour tester le refus de commande ; `catalogue_actif` et `avis_actif` actives pour le restaurant de demonstration.
- `validations/catalogue.ts`, `services/produits.ts` et `produits.controleur.ts` : `actif` et `en_rupture` a la place de `disponible`. `PATCH /produits/:id` sert a activer, desactiver et marquer en rupture.
- `schema-des-tables.md` : tables et statuts mis a jour. Sans changement : `catalogue.routes.ts` (pas de nouvelle route) et `isolation-catalogue.test.ts`.

**Decisions**
- Un produit inactif est cache du catalogue public ; un produit en rupture reste visible mais ne peut pas etre commande.
- Les rappels continuent tant que la commande est NOUVELLE ou EN_PREPARATION et s'arretent a SERVIE ou ANNULEE.
- Les deux points d'attention de l'entree du 3 decembre (statuts, champ `disponible`) sont regles.

**A faire ensuite**
- Entree du jour dans `apres-un-pull.md` (migration `champs_planning_catalogue` a appliquer).
- Relancer `npm test` dans `backend` : pas encore fait au moment de cette entree.
- Verifier le soir du planning : tables dans Prisma Studio, produit avec 3 images dans Thunder Client (images servies, legeres, en WebP).
- Cloture : pull request vers main, fusion, `git checkout main` puis `git pull`.

**Points d'attention**
- La migration retire `disponible` sans le convertir en `actif` et `en_rupture` : toutes les lignes existantes de `produit` deviennent actif = vrai et en rupture = faux. Le seed ne modifie pas un produit deja present : sur une base qui avait deja le catalogue de demonstration, remettre le produit de demonstration en rupture (Prisma Studio ou PATCH) avant le test de refus du jour 2.

## Catalogue jour 2 - vendredi 4 et samedi 5 decembre 2026 : API publique, commandes, rappels et avis publics

**Fait**
- Branche `catalogue-jour-2-api-publique-commandes`. Migration `notification_commande` : `commande_id` sur `notification`.
- Catalogue public : `GET /public/q/:code/catalogue` (recherche sans accents ni majuscules, categorie, pagination) et fiche d'un produit. `GET /public/q/:code` renvoie aussi les modules actifs (avis, catalogue).
- Commandes : `POST /public/q/:code/commandes` (prix recalcules par le serveur, cle unique, limite de debit) ; cote responsable, liste filtree, detail et changement de statut avec auteur et date.
- Notification "Nouvelle commande" dans la cloche et rappels des commandes en attente (passage chaque minute, intervalle de l'organisation, rattrapage au redemarrage).
- Avis publics : `GET /public/q/:code/avis-publics` et `PATCH /avis/:id/publication` (responsable seul, refuse sans consentement).
- Tests : `commandes-public`, `commandes-rappels`, `avis-publics` et `isolation-commandes`.
- `schema-des-tables.md` : champ `commande_id` des notifications.

**Reste a faire**
- E-mail de nouvelle commande, prevu au planning : pas encore fait (seule la cloche previent).
- Entree du jour dans `apres-un-pull.md`.
- `npx tsc --noEmit` puis `npm test` dans `backend` : resultat complet pas encore confirme au moment de cette entree.
- Verifications du soir avec Thunder Client : commande valide (201), faux prix recalcule, meme envoi deux fois, rappel avec un intervalle de 1 minute puis arret une fois Servie, commentaire sans consentement, note moyenne egale a celle du tableau de bord.
- Cloture : pull request vers main, fusion, `git checkout main` puis `git pull`.

## Catalogue jour 2 (suite) - samedi 5 decembre 2026 : e-mail de nouvelle commande

**Fait**
- E-mail envoye a la nouvelle commande, aux memes personnes que la cloche (responsables et gestionnaires du site), meme avec les alertes groupees. Fichier `commandes/services/email-commande.ts`, appele par `creer-commande.ts`.
- Test `commandes-email.test.ts` : destinataires, contenu, pas de second e-mail au renvoi, commande gardee si l'envoi echoue.
- Le point "E-mail de nouvelle commande" de l'entree precedente est regle.

**Limites**
- Un e-mail refuse n'est pas renvoye automatiquement. Les rappels restent dans la cloche seulement.
- Pas de lien vers la commande dans l'e-mail : la page Commandes arrive au jour 3.
- En production, il faut un vrai service d'e-mails.

## Catalogue jour 3 - samedi 5 et dimanche 6 decembre 2026 : ecrans du responsable (catalogue, commandes, avis publies, parametres)

**Fait**
- Branche `catalogue-jour-3-ecrans-responsable`. Aucune migration ce jour.
- Backend (petites insertions) : parametres de l'organisation avec `catalogue_actif`, `avis_actif` et `intervalle_rappel_minutes` (1 a 240) ; couper les deux modules en meme temps est refuse (409 `AUCUN_MODULE_ACTIF`). Avis : filtre `publie`, et `consentement_publication`, `publie_le`, `prenom_affiche` dans la liste et la fiche (`publie_par` dans la fiche). Notifications : `commande_id` dans la reponse, avec le meme perimetre par site pour le Gestionnaire. E-mail de nouvelle commande : lien "Voir la commande" vers `/commandes/:id` (base `TABLEAU_DE_BORD_URL`).
- Test `isolation-parametres.test.ts` : 9 nouveaux tests (valeurs de depart, modules, intervalle et ses limites 1 et 240, refus 409, valeurs hors limites 400, Gestionnaire 403, organisation B intacte).
- Page `/catalogue` : categories (creer, modifier, cacher, supprimer), produits par categorie (activer, rupture, supprimer), formulaire de produit, images (envoi, monter, descendre, retirer) et apercu. Le Gestionnaire lit seulement.
- Pages `/commandes` et `/commandes/:id` : liste actualisee toutes les 10 secondes (en pause si l'onglet est cache), filtres (statut, site, point de contact, periode), pastilles de statut, fiche (produits, prix en FCFA, point de contact, rappels, historique) et boutons de statut avec commentaire facultatif. Transitions : Nouvelle vers En preparation, Servie ou Annulee ; En preparation vers Servie ou Annulee ; Servie et Annulee ne changent plus (meme liste que le serveur). Responsable et Gestionnaire, dans leur perimetre.
- Cloche : une notification de nouvelle commande ou de rappel ouvre la commande.
- Avis : bloc "Affichage public" dans la fiche d'un avis, avec le bouton "Afficher publiquement" actif seulement si le client a consenti et ecrit un commentaire (retrait toujours possible, Responsable seul) ; page `/avis-publies`.
- Parametres : sections "Modules" (avis, catalogue, ce que propose le QR code) et "Rappels des commandes", Responsable seul.
- Menu : groupe "Commerce" (Catalogue, Commandes) et entree "Avis publies".
- Textes francais et anglais avec les memes cles (catalogue 134, commandes 73, publication d'un avis 17, avis publies 17, modules 16, rappels 11).
- `npx tsc -b` dans `frontend/tableau-de-bord` : sans erreur sur la branche, textes compris.

**Reste a faire**
- Entree du jour dans `apres-un-pull.md`.
- `npx tsc --noEmit` puis `npm test` dans `backend` : pas encore confirmes au moment de cette entree.
- Verifications du soir : creer un produit avec images depuis l'ecran et le retrouver par l'API publique ; commande par Thunder Client (elle apparait en moins de 10 secondes, le statut change, l'historique est juste) ; cloche (nouvelle commande et rappel ouvrent la bonne commande) ; avis sans consentement (bouton inactif) ; modules et intervalle enregistres ; secteur Commerce visible dans le back-office.
- Cloture : pull request vers main, fusion, `git checkout main` puis `git pull`.

**Limites**
- Le secteur Commerce vient des donnees de depart du jour 1 : aucun ecran du back-office n'a ete modifie ce jour pour lui, a confirmer le soir.

## Catalogue jour 4 - dimanche 6 et lundi 7 decembre 2026 : page publique (choix, catalogue, panier, commande, avis publics), textes legaux et documentation

**Fait**
- Branche `catalogue-jour-4-page-publique`, creee depuis main apres la fusion du jour 3. Aucune migration ce jour. 46 commits.
- Docker et sauvegarde : volume `donnees-images-produits` sur `/app/televersements/produits` avec `IMAGES_PRODUITS_DOSSIER` ; les scripts `sauvegarder.sh`, `restaurer.sh` et `verifier-restauration.sh` prennent aussi les images (`images-produits-*.tar.gz`) ; guide `sauvegarde-restauration.md` mis a jour.
- Page d'avis publique (`frontend/application-avis-public`) : types (`commerce-public.ts`) et appels (catalogue, produit, commande, avis publics) ; affichage des prix en FCFA ; panier et commande en attente gardes sur le telephone, avec cle unique.
- Hooks : panier, catalogue (recherche, categorie, pages de 12 produits), produit, envoi de la commande (nouvel essai automatique toutes les 10 secondes si le reseau coupe, avec la meme cle unique), avis publics.
- Composants `composants/commerce/` : entete, barre de recherche, pastilles de categories, carte produit (photo en chargement differe), selecteur de quantite, barre du panier, ligne du panier, pagination, bloc des avis publics.
- Ecrans : choix (« Donner mon avis » ou « Voir le catalogue », note moyenne), catalogue, fiche produit, panier (nom ou table, remarque, envoi), commande envoyee (numero, recapitulatif, paiement sur place).
- Branchements : case de consentement de publication et prenom affiche a l'ecran de commentaire (E3) ; retour vers l'ecran de choix depuis l'accueil du questionnaire ; page d'erreur du catalogue inactif ; le chargement du QR lit aussi les modules (avis, catalogue) ; routes `catalogue`, `catalogue/:produitId`, `panier` et `commande-envoyee` dans `App.tsx`, avec les quatre ecrans du commerce charges a part (lazy).
- Textes francais et anglais du catalogue, du panier, de la commande, du retour au choix, de la publication du commentaire et du catalogue inactif.
- Textes legaux du tableau de bord, en francais et en anglais : politique de confidentialite (commandes, publication des avis) et mentions legales (responsabilite du catalogue et des commandes).
- Documentation : `guide-du-responsable.md` (nouveau) ; tests 7 a 13 ajoutes a `tests-appareils.md` (choix, catalogue, panier, reseau coupe, produit retire, avis publics, legerete).
- Tache de rappels : `rappels-commandes.ts` figure dans la branche (commit intitule « Jour 24 : tache de rappels des commandes »).
- Mesure du build de la page publique (`npm run build`) : fichier principal de 360 Ko bruts et 108 Ko compresses (335 Ko et 101 Ko sur main) ; les ecrans catalogue, produit, panier et commande sont dans des fichiers separes.

**Reste a faire**
- Entree du jour dans `apres-un-pull.md`.
- `npx tsc -b` dans les deux frontends, `npx tsc --noEmit` puis `npm test` dans `backend` : pas encore confirmes au moment de cette entree.
- Verifications du soir : telephone en 4G (scanner, choisir le catalogue, chercher un produit, commander ; la commande arrive chez le responsable avec la bonne table) ; reseau coupe avant l'envoi puis retabli : une seule commande ; prix modifie a la main dans la requete : recalcule ; QR avec un seul module : ouverture directe ; avis publie visible sur l'ecran de choix, jamais sans la case de consentement ; `docker compose down` puis `up` : images des produits toujours la, et sauvegarde qui les contient ; les 13 scenarios de recette.
- A la main : catalogue du restaurant fictif avec de vraies photos, mise en ligne Docker avec le volume des images, test 4G sur Android et iPhone, impression de 3 ou 4 chevalets.
- Cloture : pull request vers main, fusion, `git checkout main` puis `git pull`.

**Limites**
- La politique de confidentialite cite un telephone facultatif pour les commandes ; l'ecran de commande de la page publique ne le demande pas (l'API l'accepte, champ `client_tel`) : a corriger si besoin.
- Seuil de 300 Ko du fichier principal : tenu en compresse (108 Ko), pas en brut (360 Ko, deja 335 Ko avant ce jour).
- Le paiement se fait sur place : pas de paiement en ligne.

## Mises en avant - mardi 8 decembre 2026 : carrousel et rubriques du catalogue public, choix par le commercant

**Fait**
- Branche `catalogue-mises-en-avant`, creee depuis main apres la fusion du jour 4. Une migration (`mises_en_avant_produits`).
- Base : enum `MiseEnAvant` (`NOUVEAUTE`, `COUP_DE_COEUR`, `A_DECOUVRIR`), colonne facultative `mise_en_avant` sur `produit` et index `(organisation_id, mise_en_avant)`. Un produit n'a qu'une rubrique ; vide = produit non mis en avant.
- Serveur : `mise_en_avant` accepte a la creation et a la modification d'un produit (`null` la retire, absent ne change rien) ; le catalogue public renvoie la rubrique de chaque produit, la liste `mises_en_avant` (8 produits par rubrique au plus, produits visibles seulement, sans tenir compte de la recherche, de la categorie ni de la page) et accepte le filtre `?mise_en_avant=NOUVEAUTE` (rubrique inconnue : 400).
- Tests : `mises-en-avant.test.ts` (5 tests : liste des produits visibles de l'organisation, filtre sans changer le carrousel, rubrique inconnue refusee, ajout puis retrait par le Responsable, rubrique inconnue refusee sur un produit).
- Tableau de bord : types, choix de la rubrique dans le formulaire produit (champ facultatif) et petit badge de la rubrique sur la carte produit.
- Page publique : types, appel et hook du catalogue (rubrique choisie, retour a la page 1), carrousel `carrousel-mises-en-avant.tsx` (photo en fond, nom et prix, accroche au doigt, points de position, defilement automatique qui s'arrete au toucher), rubriques `onglets-mises-en-avant.tsx` (un second clic retire la rubrique) et `ecran-catalogue.tsx` : carrousel sous la barre de recherche, puis les rubriques, les categories et la liste.
- Textes francais et anglais : rubriques et carrousel (page publique), rubriques et champ du formulaire produit (tableau de bord).

**Reste a faire**
- `npx tsc --noEmit` puis `npm test` dans `backend` : pas encore confirmes au moment de cette entree.
- Verifications du soir : choisir une rubrique pour 2 ou 3 produits depuis le formulaire, puis ouvrir le QR code sur telephone (le carrousel defile, un clic sur une rubrique filtre la liste, un second clic la retire) ; retirer toutes les mises en avant : la page redevient comme avant.
- Cloture : pull request vers main, fusion, `git checkout main` puis `git pull`.

**Limites**
- Aucun produit existant n'a de rubrique : le carrousel et les rubriques n'apparaissent qu'apres le premier choix du commercant.
- Le carrousel se cache pendant une recherche ; les rubriques restent visibles.
- Le commercant ne choisit pas l'ordre des produits dans le carrousel : il suit l'ordre de la categorie et du produit.

## Avis par produit - du mercredi 9 au vendredi 11 decembre 2026 : notes par produit, fiche produit et etape du questionnaire

**Fait**
- Meme branche `catalogue-mises-en-avant`. Une migration (`avis_par_produit`).
- Regle : un client ne note que les produits qu'il a vraiment commandes avec l'appli. Le telephone garde le jeton de suivi de la commande ; a l'envoi de l'avis, le serveur retrouve la commande par l'empreinte du jeton et ne garde que ses produits. Commande annulee, de plus de 7 jours, d'une autre organisation ou jeton faux : rien n'est note, avec le meme message dans tous les cas.
- Base : table `avis_produit` (avis, commande, produit, note de 1 a 5), un produit une seule fois par avis et une seule fois par commande. Table separee : le CSAT, le NPS et le tableau de bord ne changent pas.
- Serveur : `avis.ts` (validations) accepte `produits` (5 au plus, note de 1 a 5, sans doublon) et `jeton_commande` ; `verifier-notes-produits.ts` verifie le jeton et renvoie les lignes a enregistrer ; `creer-avis.ts` les ecrit dans la meme operation que l'avis. Un seul produit refuse et rien n'est enregistre, pas meme l'avis. Un avis sans produits reste comme avant.
- Catalogue public : `notes-produits.ts` (note moyenne a 2 decimales et nombre d'avis, avis supprimes ignores). La liste, les rayons et la fiche renvoient `note_moyenne` (`null` sans note, jamais un faux 0) et `nb_avis`. Nouvelle route `GET /public/q/:code/catalogue/produits/:id/avis` : note, nombre d'avis et 20 commentaires au plus, sans cache. Un commentaire n'apparait que si le client a consenti ET que le responsable l'a publie, sans coordonnees.
- Tests : `avis-par-produit.test.ts` (16 tests : 10 refus, 3 enregistrements, la note du catalogue, la fiche et ses commentaires).
- Page publique, affichage : `etoiles-note.tsx` (etoiles en lecture seule et resume "★ 4,6 (23)"), `bloc-avis-produit.tsx` et `utiliser-avis-produit.ts` sous la fiche produit, note sous le nom sur la carte produit. Rien ne s'affiche tant qu'un produit n'a aucun avis.
- Page publique, questionnaire : `derniere-commande.ts` garde le jeton et les produits de la derniere commande sur le telephone (7 jours au plus, une commande par QR code) ; `utiliser-produits-a-noter.ts` (produits commandes d'abord, puis 12 produits du catalogue, petite recherche) ; `choix-produit.tsx` et `ecran-produits.tsx` pour l'etape facultative "Que souhaitez-vous noter ?" (5 produits au plus) ; `brouillon.ts` garde les notes ; `App.tsx` enregistre la commande confirmee et place l'etape apres les questions. Sans commande recente, ou catalogue coupe, l'etape n'apparait pas et le questionnaire reste comme avant.
- Si le serveur refuse les notes par produit, l'avis repart tout de suite sans elles, avec la meme cle. La derniere commande est oubliee apres un envoi reussi : l'etape ne revient pas au prochain avis.
- Textes francais et anglais dans `commerce.ts`.

**Reste a faire**
- `npx tsc --noEmit` puis `npm test` dans `backend` (Docker Desktop ouvert, base demarree) : pas encore confirmes au moment de cette entree, dont les 16 tests de `avis-par-produit.test.ts` et les 5 de `mises-en-avant.test.ts`.
- Verifications du soir : commander depuis le QR code sur telephone, puis donner l'avis : l'etape "Que souhaitez-vous noter ?" apparait avec les produits commandes marques "Commande" ; noter 1 ou 2 produits et envoyer ; la carte du produit montre ensuite la note et la fiche le bloc des avis. Sans commande recente, l'etape n'apparait pas.
- Entree de `apres-un-pull.md`, puis cloture : pull request vers main, fusion, `git checkout main` puis `git pull`.

**Limites**
- Un produit ne se note qu'une fois par commande, 5 produits au plus par avis, et seulement pendant les 7 jours qui suivent la commande.
- Les notes par produit ne comptent pas dans le CSAT, le NPS ni le tableau de bord.
- La commande n'est gardee que sur le telephone qui l'a passee : un autre appareil ne propose pas l'etape.
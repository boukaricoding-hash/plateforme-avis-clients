# Tests sur appareils : page de connexion

Cette liste sert à vérifier à la main la page de connexion (et les pages publiques liées) sur de vrais écrans. Elle correspond au point 3 des six améliorations de la page. Pour me renvoyer tes résultats, écris le numéro du test, l'appareil et ce que tu vois, par exemple : `2 - iPhone Safari - le pied de page est caché derrière la barre du bas`.

## Avant de commencer

- Adresse à ouvrir : `<adresse publique>/tableau-de-bord/connexion`. L'aperçu de partage (test 4) ne marche pas avec `npm run dev` (port 5174) : il faut la version servie par le backend, avec `PUBLIC_BASE_URL` réglée sur l'adresse publique (tunnel Cloudflare).
- Ouvre la page en navigation privée, pour ne pas voir une ancienne version en cache.
- Les coordonnées sont dans `frontend/tableau-de-bord/src/utilitaires/coordonnees.ts`. Tant que `whatsapp` et `email` sont vides, le bouton « Demander une démo » et le lien « Contact » n'apparaissent pas : c'est normal.

## 1. Portable 1366 × 768 (Chrome)

Fenêtre réelle, ou F12 puis mode appareil, en « Responsive » à 1366 × 768.

- [ ] Aucun défilement : la barre du haut, le message, la scène, la bande des secteurs et le pied de page sont tous visibles.
- [ ] La scène n'est pas coupée en bas.
- [ ] « Demander une démo » apparaît dans la barre du haut, à côté du bouton de thème.
- [ ] « Espace client » remplace la scène par le formulaire ; « Retour » ramène la scène ; le pied de page reste visible.
- [ ] Avec le zoom du navigateur à 125 %, rien ne se chevauche.

## 2. Téléphone (Chrome Android, puis Safari sur iPhone)

Tailles de repère : 360 × 640 (Android) et 390 × 844 (iPhone). Le mode appareil de F12 aide, mais un vrai téléphone vaut mieux, surtout Safari.

- [ ] L'accueil montre, en faisant défiler : le badge, le titre, le texte, « Accéder à mon espace », « Demander une démo », les trois points forts, les secteurs, les garanties et le pied de page.
- [ ] Le formulaire n'apparaît pas avant l'appui sur « Accéder à mon espace ».
- [ ] Après l'appui : le formulaire seul. Note si le clavier s'ouvre tout de suite et si cela gêne.
- [ ] « Retour » ramène à l'accueil.
- [ ] La barre du haut (logo, nom, thème, FR/EN) ne déborde pas ; le nom peut passer sur deux lignes.
- [ ] Aucun défilement horizontal.
- [ ] iPhone : l'encoche et la barre du bas ne cachent rien ; en touchant un champ, la page ne zoome pas toute seule.
- [ ] Téléphone en paysage : tout reste accessible en défilant.
- [ ] Les boutons et les liens se touchent facilement du pouce.
- [ ] Thème clair et thème sombre, en français puis en anglais.
- [ ] « Demander une démo » ouvre WhatsApp avec le message déjà écrit ; « ou par e-mail » ouvre la messagerie avec un sujet.

## 3. Téléphone d'entrée de gamme et connexion lente

F12, onglet Performance : ralentissement du processeur « 6x slowdown ». Onglet Réseau : « Slow 4G ». Ou prête-toi un vieux téléphone.

- [ ] Le texte et les boutons de l'accueil s'affichent vite (repère : moins de 3 secondes en Slow 4G).
- [ ] Le défilement est fluide, sans saccades.
- [ ] Onglet Réseau : seul `data-logo.webp` (environ 7 Ko) est chargé comme logo. Les anciennes images `data.png` (740 Ko) et `connexion.png` (1,7 Mo) ne doivent pas apparaître.
- [ ] Note le total transféré affiché en bas de l'onglet Réseau (en Ko ou en Mo).

## 4. Aperçu du lien dans WhatsApp

- [ ] Ouvre `<adresse publique>/tableau-de-bord/apercu-partage.png` dans le navigateur : l'image de 1200 × 630 s'affiche.
- [ ] Dans la page de connexion, Ctrl+U puis cherche `__URL_SITE__` : aucun résultat (le serveur l'a remplacé par l'adresse publique).
- [ ] Colle `<adresse publique>/tableau-de-bord/` dans une discussion WhatsApp (avec toi-même) : le titre, la description et l'image apparaissent.
- [ ] Si l'aperçu reste vide ou ancien, WhatsApp l'a gardé en mémoire : ajoute `?v=2` à la fin de l'adresse et recommence.
- [ ] Facultatif : Facebook Sharing Debugger et LinkedIn Post Inspector.

La page garde `noindex` : les moteurs de recherche ne la listent pas, mais l'aperçu WhatsApp fonctionne quand même.

## 5. Confiance : pied de page et pages légales

- [ ] Sur la connexion et sur « Mot de passe oublié », le pied de page montre le copyright, « Mentions légales », « Confidentialité » et (si les coordonnées sont remplies) « Contact ».
- [ ] `/tableau-de-bord/mentions-legales` et `/tableau-de-bord/confidentialite` s'ouvrent sans être connecté, se lisent bien sur téléphone, et « Retour à la connexion » fonctionne.
- [ ] Dans les mentions légales, les lignes vides (responsable, adresse, hébergeur) ne s'affichent pas.
- [ ] Avant la Foire : remplir `coordonnees.ts` (whatsapp, email, responsable, adresse, hébergeur) et faire relire les deux textes légaux par DTS.
- [ ] Aucun chiffre inventé sur la page : des chiffres réels seulement, quand ils existeront.

## 6. Finitions : clavier, lisibilité, animations

- [ ] Touche Tab : un cadre visible suit chaque bouton et chaque lien ; dans un champ, un trait d'accent épais apparaît sous le champ.
- [ ] Le texte gris reste lisible au soleil, avec la luminosité du téléphone au maximum.
- [ ] Avec « réduire les animations » activé dans le système (Windows : effets d'animation désactivés ; iPhone : réduire les animations), la scène et les messages ne bougent plus.

## À noter

- Le tableau de bord part en un seul fichier JavaScript d'environ 400 Ko compressés. C'est lui, plus que les images, qui pèse sur une connexion lente : à surveiller si le test 3 est mauvais.
- Les images `data.png` et `connexion.png` ne sont plus utilisées par la page ; elles sont encore dans `public/` et peuvent être retirées plus tard.

# Tests sur appareils : catalogue et commande (page publique)

Cette liste vérifie à la main le parcours d'un client sur de vrais téléphones : scan, choix, catalogue, panier, commande, et les avis publics. Elle correspond au jour 4 du catalogue. Pour me renvoyer tes résultats, utilise la même forme que plus haut, par exemple : `9 - Android Chrome - la barre du panier cache le bouton Envoyer`. Les numéros continuent ceux de la liste de la page de connexion.

## Avant de commencer

- Prépare une organisation avec le catalogue activé et les deux modules (avis et catalogue). Il faut au moins 13 produits pour voir le feuilletage (12 produits par page), dont un produit en rupture, un produit caché et un produit avec 3 images.
- Ouvre le tableau de bord du responsable sur un autre appareil, à l'écran Commandes, pour voir les commandes arriver.
- Teste en 4G (pas en Wi-Fi), sur Chrome Android puis sur Safari iPhone, en navigation privée. Scanne le chevalet imprimé, ou ouvre l'adresse du QR code (de la forme `.../q/<code>`).
- Pour les tests réseau, prévois le mode avion du téléphone.

## 7. Scan et écran de choix

- [ ] Le chevalet imprimé se scanne facilement, à environ 30 cm.
- [ ] L'écran « Que souhaitez-vous faire ? » montre « Donner mon avis » et « Voir le catalogue », avec la note moyenne et le nombre d'avis.
- [ ] Les deux gros boutons se touchent facilement du pouce.
- [ ] Un QR code d'une autre table affiche le même choix.
- [ ] Dans Paramètres, ne laisse que « Catalogue et commandes » : le scan ouvre directement le catalogue. Ne laisse que « Avis clients » : le scan ouvre directement le questionnaire. Remets ensuite les deux modules.

## 8. Catalogue

- [ ] Les cartes montrent la photo, le nom et le prix en FCFA. Le produit en rupture affiche « En rupture » ; le produit caché n'apparaît pas.
- [ ] Onglet Réseau (téléphone relié à Chrome, ou F12 en mode appareil) : les photos des produits du bas de la liste ne se chargent qu'en défilant (chargement différé).
- [ ] La recherche trouve un produit sans tenir compte des accents ni des majuscules (taper `cafe` trouve « Café »). Le résultat arrive après un court instant.
- [ ] « Effacer la recherche » remet toute la liste. Une recherche sans résultat affiche « Aucun produit ne correspond à votre recherche. » et « Effacer les filtres ».
- [ ] Les boutons de catégories (« Tout » et les autres) filtrent bien la liste.
- [ ] Avec plus de 12 produits : « Page 1 sur 2 », « Suivant » et « Précédent » fonctionnent.
- [ ] La fiche d'un produit montre les photos (« Photo 1 sur 3 »), la description et « Ajouter au panier ». « Retour au catalogue » revient à la bonne page de la liste.

## 9. Panier et commande

- [ ] Ajoute deux produits et change les quantités avec les boutons plus et moins. La barre « Voir le panier » affiche le nombre d'articles.
- [ ] Ferme l'onglet puis rescanne le QR code : le panier est toujours là (il est gardé sur le téléphone).
- [ ] L'écran « Votre panier » montre le total et « Le paiement se fait sur place. ». Remplis « Votre nom ou numéro de table » (par exemple `Table 5`) et une remarque.
- [ ] iPhone : en touchant un champ, la page ne zoome pas toute seule ; le clavier ne cache pas le bouton « Envoyer la commande ».
- [ ] Après l'envoi : l'écran « Commande envoyée » montre le numéro de commande, « Paiement sur place » et le récapitulatif.
- [ ] Chez le responsable, en moins de 10 secondes : la commande apparaît avec le même numéro, le nom ou la table, le bon point de contact, la remarque et le même total. La cloche affiche la notification, et un clic l'ouvre.
- [ ] Le responsable passe la commande en préparation puis servie : l'historique est juste.
- [ ] Modifie à la main le prix dans la requête (Thunder Client) : le total enregistré reste celui du catalogue.

## 10. Réseau coupé

- [ ] Mets le téléphone en mode avion, puis touche « Envoyer la commande » : le message « Pas de connexion. Votre commande est gardée sur votre téléphone… » apparaît.
- [ ] Rétablis le réseau sans rien toucher : la commande part toute seule (nouvel essai toutes les 10 secondes) et l'écran « Commande envoyée » apparaît.
- [ ] Chez le responsable : une seule commande, jamais deux.
- [ ] Recommence en coupant le réseau juste après avoir touché « Envoyer la commande » : toujours une seule commande.

## 11. Produit retiré avant l'envoi

- [ ] Avec un produit dans le panier, le responsable le met en rupture. Touche « Envoyer la commande » : le message « Certains produits ne peuvent plus être commandés. » apparaît et le produit est signalé dans le panier.
- [ ] Retire ce produit du panier et renvoie : la commande passe.

## 12. Avis publics et consentement

- [ ] À l'écran de commentaire : la case « J'accepte que mon commentaire soit publié sur la page de l'établissement, sans mes coordonnées. » et le champ « Prénom affiché (facultatif) » sont visibles et se touchent bien.
- [ ] Donne un avis avec commentaire sans cocher la case : chez le responsable, le bouton « Afficher publiquement » est inactif.
- [ ] Donne un avis avec commentaire en cochant la case, avec un prénom : le responsable peut l'afficher.
- [ ] Le commentaire apparaît sur l'écran de choix (« Avis des clients ») avec le prénom, ou « Un client » si aucun prénom. Jamais de téléphone ni d'e-mail.
- [ ] La note moyenne et le nombre d'avis sont les mêmes que sur le tableau de bord.
- [ ] Le responsable retire le commentaire : il disparaît de l'écran de choix.

## 13. Légèreté

- [ ] Onglet Réseau en « Slow 4G » : l'écran de choix s'affiche vite (repère : moins de 3 secondes), et les fichiers du catalogue (`ecran-catalogue-...`) ne sont chargés qu'après « Voir le catalogue ».
- [ ] `npm run build` dans `frontend\application-avis-public` : le fichier principal `index-....js` ne grossit pas fortement. Repère du 7 décembre 2026 : environ 360 Ko bruts, 108 Ko compressés. Le catalogue, le panier et la commande sont dans des fichiers séparés, chargés à la demande.

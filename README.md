# Dave Muscu

Ce projet a été codé avec une intelligence artificielle, à partir de mes choix et de mes tests en salle.
Ce README a également été rédigé avec l'aide d'une intelligence artificielle.

Carnet de muscu entre amis. On note ses séances à la salle, même sans réseau, et on compare ses charges avec ses amis, machine par machine.

Appli en ligne : https://dave-muscu.dave-muscu.workers.dev

## Sommaire

1. [Installer l'appli sur son téléphone](#installer-lappli-sur-son-téléphone)
2. [Utiliser l'appli](#utiliser-lappli)
3. [Comptes, groupes et classement](#comptes-groupes-et-classement)
4. [Hors ligne et synchronisation](#hors-ligne-et-synchronisation)
5. [Pour les développeurs](#pour-les-développeurs)
6. [Architecture](#architecture)
7. [Sécurité et vie privée](#sécurité-et-vie-privée)
8. [Feuille de route](#feuille-de-route)

## Installer l'appli sur son téléphone

Dave Muscu est une web app installable (PWA). Pas de store, pas d'APK : on ouvre l'adresse et on l'ajoute à l'écran d'accueil.

- **Android, Nothing OS** : ouvrir l'adresse dans Chrome, menu ⋮, puis « Ajouter à l'écran d'accueil » ou « Installer l'application ».
- **iPhone** : ouvrir l'adresse dans Safari, bouton Partager, puis « Sur l'écran d'accueil ».
- **PC** : même adresse dans n'importe quel navigateur. On se connecte avec son pseudo et son code pour voir ses scores en grand.

Une fois installée, l'appli s'ouvre sans barre de navigateur et marche hors ligne.

## Utiliser l'appli

### Premier lancement

On crée un compte avec un **pseudo** et sa **salle** (Basic-Fit ou Fitness Park). L'appli donne un **code de connexion** de 10 caractères. Il faut le garder : c'est lui qui permet de se reconnecter sur un autre téléphone ou sur PC. Il reste visible dans Profil.

### Les écrans

| Écran | Ce qu'on y fait |
| --- | --- |
| **Accueil** | Total de séances, séances par semaine, aperçu du classement, ses modèles de séance, la dernière séance. Bouton pour commencer ou reprendre une séance. |
| **Séance** | On ajoute ses séries avec les boutons + et − (charge et répétitions), l'effort (facile, moyen, dur) et des notes. La dernière perf s'affiche avec un conseil de charge. |
| **Bilan** | Résumé de fin de séance : durée, séries, volume, records battus. |
| **Modèles** | On crée ses séances nommées (ex. « Push »), avec ses exercices dans son ordre. Aucune séance toute faite : chacun crée les siennes ou copie celle d'un ami. |
| **Machines** | Catalogue d'une cinquantaine d'exercices avec photos des machines de sa chaîne (Matrix pour Basic-Fit, Technogym pour Fitness Park). On peut ajouter ses propres exercices. |
| **Scores** | Charge max, volume, assiduité et poids de corps, avec graphiques. |
| **Classement** | Classement des charges dans ses groupes, machine par machine. Toucher un ami pour voir ses records et copier ses séances. |
| **Profil** | Pseudo, salle, poids de corps, code de connexion, sauvegarde et suppression du compte. |

### Séance libre ou modèle

- **Modèle** : la séance démarre avec sa liste d'exercices.
- **Séance libre** : on ajoute les exercices au fil de la séance.

Une seule séance peut être en cours. Si on oublie de la terminer, elle se ferme toute seule après 6 heures sans activité.

### Le conseil de charge

L'appli suit une double progression : quand on fait toutes ses répétitions cibles sans que ce soit dur, elle propose de monter la charge d'un cran (le cran dépend de la machine ou de l'haltère). Sinon elle propose de garder la charge et de viser une répétition de plus.

## Comptes, groupes et classement

- **Compte** : pseudo et code de connexion. Pas d'e-mail, pas de mot de passe à inventer.
- **Groupes** : on crée un groupe et on partage son code à ses amis, ou on rejoint un groupe avec un code. On peut être dans plusieurs groupes et en quitter un à tout moment.
- **Classement** : pour l'instant, seulement le **classement des charges, machine par machine**, remis à zéro chaque mois. Les exercices perso ne comptent pas (impossible de comparer).
- **Ce que voient les amis** : classement, records et modèles de séance. **Jamais le poids de corps.**
- **Copier une séance** : dans Classement, toucher le nom d'un ami, puis « Copier » sur une de ses séances. Elle arrive dans ses Modèles.

## Hors ligne et synchronisation

Tout est d'abord enregistré **sur le téléphone** (IndexedDB). L'appli marche donc à la salle sans réseau.

Dès que le réseau revient, l'appli envoie les changements au serveur et récupère ceux faits sur un autre appareil. En cas de conflit, la modification la plus récente gagne. L'historique complet est sauvegardé en ligne.

Dans Profil, on peut aussi exporter une sauvegarde en fichier et la réimporter.

## Pour les développeurs

### Prérequis

- Node.js 22 ou plus récent
- Un compte Cloudflare (offre gratuite) seulement pour mettre en ligne

### Installation

```bash
git clone https://github.com/PetitJump/Dave-Muscu.git
cd Dave-Muscu
npm install
```

### Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Lance l'appli et l'API en local sur http://127.0.0.1:5173 (applique d'abord les migrations de la base locale). |
| `npm test` | Lance les tests (Vitest), côté appli et côté serveur. |
| `npm run typecheck` | Vérifie les types de l'appli et du serveur. |
| `npm run build` | Vérifie les types puis construit l'appli dans `dist/`. |
| `npm run preview` | Sert la version construite en local. |
| `npm run icons` | Régénère les icônes de l'appli depuis `public/favicon.svg`. |
| `npm run deploy` | Construit, applique les migrations sur la base en ligne, puis met en ligne. |

### Mettre en ligne

```bash
npx wrangler login
npm run deploy
```

La base D1 `dave-muscu` est déclarée dans `wrangler.jsonc`. Pour repartir sur un autre compte Cloudflare, créer une base avec `npx wrangler d1 create dave-muscu` et remplacer `database_id` dans `wrangler.jsonc`.

### Arborescence

```
src/
  App.tsx            routage par hash (#accueil, #seance...), contextes profil et exercices
  main.tsx           point d'entrée, service worker, garde-fou d'erreurs
  ui.tsx             composants communs : Stepper, Sheet, graphiques, photos
  screens/           un fichier par écran (Home, Session, Summary, Templates...)
  components/        morceaux réutilisés (sélecteur d'exercice, carte de compte...)
  styles/            CSS par écran, styles.css pour le thème verre Relief
  data/              base locale Dexie, catalogue d'exercices, lecture et écriture
  domain/            calculs purs : dates, conseil de charge, statistiques
  sync/              compte, appels API, moteur de synchronisation
worker/
  index.ts           routeur de l'API
  auth.ts            inscription, connexion, jetons
  sync.ts            envoi et réception des changements
  groups.ts          groupes, classement, profil d'un ami
  validate.ts        contrôle des données reçues
  crypto.ts          hachage des codes et des jetons
  migrations/        schéma SQL de la base D1
public/
  _headers           en-têtes de sécurité (CSP)
  icons/             icônes de l'appli
scripts/
  gen-icons.mjs      génération des icônes
```

## Architecture

```
Téléphone / PC                               Cloudflare (gratuit)
┌──────────────────────────┐                ┌──────────────────────────┐
│ React + Vite (PWA)       │   HTTPS /api   │ Worker (worker/)         │
│ Service worker (offline) │ ─────────────► │  auth, sync, groupes     │
│ Dexie / IndexedDB        │ ◄───────────── │ Base D1 (SQLite)         │
│ File d'envoi (outbox)    │                │ Fichiers statiques       │
└──────────────────────────┘                └──────────────────────────┘
```

- **Appli** : React 19, TypeScript, Vite, vite-plugin-pwa, Dexie, lucide-react.
- **Serveur** : un seul Cloudflare Worker sert les fichiers de l'appli et l'API `/api/*`. Données dans Cloudflare D1.
- **Tests** : Vitest, fake-indexeddb pour la base locale, base D1 locale pour l'API.

### Synchronisation

- Chaque écriture locale passe par une file d'envoi (outbox). Les suppressions sont « douces » (date de suppression) pour se propager aux autres appareils.
- Le serveur numérote chaque changement d'un compte (`sync_seq`). L'appli garde le dernier numéro reçu et ne redemande que la suite.
- Envoi par paquets de 400 lignes au plus, réception par pages de 1000 lignes par table.
- Conflit : la ligne avec le `updatedAt` le plus récent gagne.

### API

Toutes les routes sauf inscription et connexion demandent l'en-tête `Authorization: Bearer <jeton>`.

| Méthode | Route | Rôle |
| --- | --- | --- |
| POST | `/api/register` | Créer un compte, renvoie le code et un jeton |
| POST | `/api/login` | Se connecter avec pseudo et code |
| GET, PATCH, DELETE | `/api/me` | Lire, modifier ou supprimer son compte |
| POST | `/api/logout` | Révoquer le jeton |
| POST | `/api/sync` | Envoyer ses changements, recevoir les nouveaux |
| GET, POST | `/api/groups` | Lister ses groupes, en créer un |
| POST | `/api/groups/join` | Rejoindre un groupe avec son code |
| GET | `/api/groups/:id/board?month=AAAA-MM` | Classement des charges du mois |
| POST | `/api/groups/:id/leave` | Quitter le groupe |
| GET | `/api/groups/:id/members/:userId` | Records et séances d'un ami |

### Photos des machines

Les photos viennent des sites des fabricants (Matrix et Technogym). Elles sont affichées depuis leur site et mises en cache par le téléphone, jamais copiées dans le dépôt.

## Sécurité et vie privée

- Code de connexion de 10 caractères, stocké salé et haché (SHA-256), jamais en clair.
- Jeton de session aléatoire de 256 bits, stocké haché côté serveur.
- Après 10 échecs de connexion en 15 minutes sur un pseudo, les essais sont bloqués un moment.
- En-têtes de sécurité stricts (Content Security Policy) dans `public/_headers`.
- Le poids de corps n'est jamais envoyé aux amis.
- Supprimer son compte dans Profil efface ses données du serveur.

## Feuille de route

- [x] Carnet hors ligne, modèles, conseil de charge, scores
- [x] Comptes, synchronisation, groupes
- [x] Classement des charges machine par machine, copie de séance d'un ami
- [ ] Classement de régularité (à partir de décembre 2026)
- [ ] Défis entre amis, progression en %

## Licence

Code dans le domaine public, sous [The Unlicense](LICENSE) : tout le monde peut l'utiliser, le copier, le modifier et le vendre, sans condition ni obligation de citer l'auteur.

Les photos des machines n'en font pas partie : elles restent la propriété de Matrix et Technogym et ne sont pas incluses dans le dépôt.

# FixNow – Trouver rapidement un professionnel

Marketplace locale de services à domicile : recherche de professionnels (plombier,
électricien, menuisier, ménage…), demande de devis, suivi des prestations,
messagerie, avis et modération.

> **Stack actuelle** : React Native / Expo (`mobile/`) + API Node.js / Express /
> MongoDB (`server/`). L'ancienne application Flutter + Firebase a été retirée du
> dépôt ; elle reste consultable dans l'historique Git.

---

## 🧱 Stack technique

| Couche | Technologie |
|---|---|
| Application mobile | React Native 0.88 · Expo SDK 58 · expo-router · TypeScript |
| API | Node.js 20+ · Express 5 (ESM) · JWT + bcrypt |
| Base de données | MongoDB · Mongoose 9 (index `2dsphere`, recherche paginée) |
| Temps réel | Socket.IO (messages, notifications) |
| Images | Upload multipart sur l'API (`POST /api/uploads`, 5 Mo max, JPG/PNG/WEBP/GIF) |
| Sécurité | JWT Bearer, bcrypt 12 rounds, helmet, CORS, rate-limit auth, rôles + machine à états côté serveur |
| CI | GitHub Actions : test de fumée API sur MongoDB + typecheck/bundle Expo |

## 📁 Architecture

```
FixNow/
├── mobile/                  # Client Expo (React Native)
│   ├── app/                 # Routes expo-router — l'arborescence = les URLs
│   │   ├── (auth)/          # Connexion / inscription (layout sans onglets)
│   │   ├── (tabs)/          # Accueil, recherche, commandes, messages, profil
│   │   ├── admin/           # Modération (admins)
│   │   ├── booking/         # Création d'une demande
│   │   ├── chat/            # Conversation
│   │   ├── notifications/
│   │   ├── orders/          # Détail d'une demande
│   │   ├── pro/             # Fiche pro + édition du profil pro
│   │   ├── profile/         # Édition du profil utilisateur
│   │   └── review/          # Dépôt d'un avis
│   ├── components/          # UI partagée : ui.tsx (design system), cartes, AuthGate
│   └── lib/                 # api, auth, socket, dialogs, navigation, format, theme, types
│
├── server/                  # API REST + Socket.IO
│   ├── src/
│   │   ├── config/          # env (variables validées), db (connexion Mongoose)
│   │   ├── middleware/      # auth (JWT + rôles), gestion centralisée des erreurs
│   │   ├── models/          # Schémas Mongoose (index, validations, hooks)
│   │   ├── routes/          # 1 fichier = 1 domaine, validation Zod incluse
│   │   ├── services/        # notifications, serializers (formes de réponse)
│   │   ├── realtime/        # Socket.IO (rooms par utilisateur)
│   │   ├── state/           # Machine à états des demandes
│   │   ├── utils/           # erreurs HTTP, helpers, jetons
│   │   ├── app.js           # Middlewares + montage des routes
│   │   ├── server.js        # HTTP + Socket.IO + arrêt gracieux
│   │   └── seed.js          # Données de démonstration
│   ├── scripts/smoke.mjs    # Test de fumée des parcours API
│   └── uploads/             # Images servies statiquement (non versionnées)
└── .github/workflows/ci.yml # CI : API (MongoDB) + mobile (types + bundle)
```

### Conventions

- **API** : une route valide ses entrées avec Zod, utilise le middleware
  `auth`, puis renvoie via les serializers ; les erreurs passent par
  `middleware/error.js`.
- **Rôles et statuts** : les transitions de demande sont centralisées dans
  `state/requestStateMachine.js`, jamais dupliquées dans une route.
- **Mobile** : les écrans ne contiennent que l'UI et les appels `api` ; l'état
  d'authentification et le socket vivent dans `lib/auth.tsx`.
- **Fichiers générés** (`.expo/`, `server/uploads/*`, `node_modules/`) ne sont
  jamais versionnés.

## ⚡ Démarrage rapide

### 1. MongoDB

```bash
# Option A — Docker
docker run -d -p 27017:27017 --name fixnow-mongo mongo:7

# Option B — installation locale
mongod --dbpath ./data
```

### 2. API

```bash
cd server
cp .env.example .env
npm install
npm run seed          # jeu de démo (efface la base "fixnow")
npm run dev           # http://localhost:4000
```

### 3. Application mobile

```bash
cd mobile
cp .env.example .env  # EXPO_PUBLIC_API_URL
npm install
npx expo start        # « a » Android, « i » iOS, « w » Web
```

Sur un appareil physique, utilisez l'IP de votre machine dans
`EXPO_PUBLIC_API_URL` (`http://192.168.x.x:4000/api`) et renseignez la même
adresse dans `PUBLIC_URL` côté serveur pour les images uploadées.

### Comptes de démonstration

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Admin | `admin@fixnow.app` | `Admin123!` |
| Client | `client@fixnow.app` | `Client123!` |
| Professionnel | `pro@fixnow.app` | `Pro12345!` |

D'autres pros sont fournis (`sophie@`, `moussa@`, `lucas@fixnow.app`, mot de
passe `Pro12345!`) ainsi qu'un profil en attente de validation
(`nadia@fixnow.app`).

## 🔧 Scripts

| Où | Commande | Effet |
|---|---|---|
| `server/` | `npm run dev` | API en mode watch |
| `server/` | `npm start` | API en production |
| `server/` | `npm run seed` | Réinitialise et remplit la base de démo |
| `server/` | `npm run test:smoke` | Parcours API réels (API + base seedées requises) |
| `mobile/` | `npm run typecheck` | `tsc --noEmit` |
| `mobile/` | `npm start` | Serveur de développement Expo |

## 🔐 Variables d'environnement

**`server/.env`** (voir `server/.env.example`) : `PORT`, `MONGODB_URI`,
`JWT_SECRET` (obligatoire en production), `JWT_EXPIRES_IN`, `CORS_ORIGIN`,
`PUBLIC_URL`.

**`mobile/.env`** (voir `mobile/.env.example`) : `EXPO_PUBLIC_API_URL`
uniquement — aucune clé secrète dans l'application.

## 🔌 API (préfixe `/api`)

| Domaine | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET/PATCH /auth/me`, `POST /auth/password` |
| Catégories | `GET /categories` (écriture réservée aux admins) |
| Professionnels | `GET /professionals` (texte, catégorie, ville, note, prix, dispo, géolocalisation, tri, pagination), `GET /professionals/:id`, `GET /professionals/:id/reviews`, `GET/PUT /professionals/me` |
| Demandes | `POST /requests`, `GET /requests`, `GET /requests/:id`, `PATCH /requests/:id/status`, `POST /requests/:id/quote`, `POST /requests/:id/accept-quote` |
| Chat | `GET/POST /chats`, `GET/POST /chats/:id/messages`, `POST /chats/:id/read` |
| Avis | `POST /reviews`, `GET /reviews/mine` |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` |
| Admin | `GET /admin/stats`, `GET /admin/professionals`, `PATCH /admin/professionals/:id/status`, `GET /admin/users`, `PATCH /admin/users/:id/active`, `GET /admin/reports`, `PATCH /admin/reports/:id` |
| Divers | `POST /reports`, `POST /uploads`, `GET /health` |

### Cycle de vie d'une demande

```
pending ──► accepted ──► inProgress ──► completed
   │  └────► declined
   ├───────► quoted ──► accepted / declined
   └───────► cancelled
```

Ces transitions sont vérifiées par le serveur (`src/state/requestStateMachine.js`)
selon le rôle de l'appelant : un client ne peut pas accepter sa propre demande,
un pro ne peut pas terminer une prestation non démarrée, etc.

## 🐳 Docker (API + MongoDB)

```bash
cd server
docker compose up --build
# puis, une seule fois :
docker compose exec api npm run seed
```

## ✅ Tests & CI

```bash
# Parcours API complets (seed + API démarrés)
cd server && npm run test:smoke

# Vérification TypeScript du mobile
cd mobile && npm run typecheck
```

La CI (`.github/workflows/ci.yml`) exécute :
- job **server** : MongoDB 7 en service, `npm ci`, seed, démarrage de l'API,
  puis test de fumée ;
- job **mobile** : `npm ci`, `tsc --noEmit`, export du bundle web Expo.

## 📌 Périmètre actuel

- Pas de notifications push (FCM) : notifications in-app persistées + temps réel
  Socket.IO.
- Images stockées sur le disque de l'API (`server/uploads`) : remplacer par un
  stockage objet (S3, Cloudinary…) avant un déploiement multi-instances.
- Aucun paiement en ligne : le règlement se fait directement entre client et
  professionnel.
- L'application n'est pas encore publiée sur les stores (identifiants
  `com.fixnow.app` définis dans `mobile/app.json`).

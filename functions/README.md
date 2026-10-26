# Cloud Functions (OPTIONNEL)

⚠️ **Ce dossier n'est PAS requis pour faire fonctionner FixNow.**

FixNow tourne à 100 % sur le **plan Firebase Spark (gratuit)**. Or le
déploiement de Cloud Functions exige le plan **Blaze** (carte bancaire) —
il est donc **interdit de déployer** ce dossier dans la configuration
gratuite du projet.

## Vérification par e-mail (OTP transactionnel)

Fonctions ajoutées (`index.js`) :

| Callable | Rôle |
|---|---|
| `requestEmailOtp({email, userName?, purpose})` | Génère un code à 6 chiffres (`crypto.randomInt`), stocke son SHA-256 dans `otpCodes/{otpId}` (jamais en clair) et envoie l'e-mail via SendGrid |
| `verifyEmailOtp({code, otpId?})` | Compare le hash côté serveur ; 5 tentatives max, code expiré après 10 min |

Template e-mail « FixNow Artisan Pulse » : `otp_email_template.js`
(variables `{{ user_name }}`, `{{ otp_code }}`, `{{ verify_link }}`,
`{{ current_year }}` ; multipart HTML + plain text conforme à la spéc).
Envoi : `otp_email_sender.js` (API REST SendGrid v3, `fetch` natif —
aucune dépendance npm ajoutée ; expéditeur « FixNow Sécurité
<securite@fixnow.fr> », Reply-To `support@fixnow.fr`).

Tests du template (sans émulateur) :

```bash
cd functions && node test_otp_template.js
```

### Activation (plan Blaze requis)

1. Console SendGrid → envoyer le code via un compte dédié → créer une
   clé API *Mail Send only*.
2. `firebase functions:secrets:set SENDGRID_API_KEY`
3. Authentifiable du domaine (Sender Authentication) : vérifier
   `securite@fixnow.fr` + SPF/DKIM/DMARC de `fixnow.fr`.
4. `firebase deploy --only functions`
5. Côté app, rien à changer : l'appelle `requestEmailOtp` / `verifyEmailOtp`
   via `lib/services/email_otp_service.dart` (deep link natif déjà
   déclaré Android `AndroidManifest.xml` + iOS `Info.plist`).

> Sans secret SendGrid, `requestEmailOtp` PASSE EN SIMULATION (log local)
> et lève `unavailable` côté app : utile pour les tests émulateur.


## Pourquoi ce dossier existe-t-il ?

Il documente une **migration future** (voir `firestore.rules`, section
`notifications`) : déplacer la création des notifications Firestore vers des
Cloud Functions (déclencheurs `onCreate`), ce qui :

- empêcherait le client d'« inventer » un événement (anti-falsification) ;
- vérifierait le lien acteur ↔ destinataire côté serveur, sans `get()` coûteux.

## État actuel (plan Spark)

Les notifications sont créées **côté client** dans Firestore
(`lib/features/notifications/notification_helpers.dart`) et respectent les
règles `firestore.rules` (liste blanche de types, lien réel prouvé par
`get()`). Les notifications locales (app ouverte) sont gérées par
`lib/services/local_notification_service.dart`.

## Si un jour vous passez au plan Blaze

```bash
cd functions
npm install
cd ..
firebase deploy --only functions
```

Ne committez jamais de clé de service account (`serviceAccountKey.json`,
variables d'environnement secrètes) : le dépôt doit rester exempt de secrets.

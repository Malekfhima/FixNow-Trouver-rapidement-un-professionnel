/**
 * FixNow — Cloud Functions (Node.js).
 *
 * Envoie des notifications push (FCM) aux utilisateurs via le champ
 * `fcmToken` stocké dans `users/{uid}`.
 *
 * Triggers :
 *  - serviceRequests/{requestId} onCreate  → notifie le professionnel (proId)
 *  - chats/{chatId}/messages/{messageId} onCreate → notifie l'autre participant
 *
 * Déploiement (plan Blaze requis pour les Functions) :
 *   firebase deploy --only functions
 */

const {setGlobalOptions} = require("firebase-functions");
const {defineSecret} = require("firebase-functions/params");
const {onDocumentCreated} = require("firebase-functions/v2/firestore");
const {onCall, HttpsError} = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
const {
  generateOtpCode,
  hashOtpCode,
  buildOtpSubject,
  buildVerifyLinks,
  renderOtpHtml,
  renderOtpPlainText,
} = require("./otp_email_template");
const {sendOtpEmail} = require("./otp_email_sender");

admin.initializeApp();

const db = admin.firestore();
const messaging = admin.messaging();

// Limite le nombre de conteneurs simultanés (maîtrise des coûts).
setGlobalOptions({maxInstances: 10});

/**
 * Tronque un texte pour un corps de notification lisible.
 *
 * @param {string} text Texte brut à tronquer.
 * @param {number} max Longueur maximale souhaitée.
 * @return {string} Le texte nettoyé et tronqué.
 */
function preview(text, max = 120) {
  const clean = (text || "").trim().replace(/\s+/g, " ");
  if (!clean) return "";
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

/** Codes d'erreur FCM signalant un jeton définitivement invalide. */
const INVALID_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument",
]);

/**
 * Envoie une notification push à un utilisateur.
 *
 * Lit `users/{uid}.fcmToken` ; si le jeton est absent, ne fait rien.
 * Un jeton rejeté par FCM est supprimé du profil (best-effort).
 *
 * @param {string} uid Identifiant du destinataire.
 * @param {!Object} options Titre, corps et données de la notification.
 * @return {!Promise<void>} Résolue une fois l'envoi tenté.
 */
async function sendToUser(uid, options) {
  if (!uid) return;

  const {title, body, data = {}} = options;

  let token;
  try {
    const snap = await db.collection("users").doc(uid).get();
    token = snap.get("fcmToken");
  } catch (err) {
    logger.error("Lecture du fcmToken impossible", {uid, err: String(err)});
    return;
  }

  if (!token) {
    logger.info("Aucun fcmToken pour l'utilisateur — notification ignorée", {
      uid,
    });
    return;
  }

  try {
    await messaging.send({
      token,
      notification: {title, body},
      data,
      android: {
        priority: "high",
        notification: {channelId: "fixnow_default"},
      },
      apns: {
        payload: {aps: {sound: "default", badge: 1}},
      },
    });
    logger.info("Notification envoyée", {uid, type: data.type || null});
  } catch (err) {
    logger.error("Échec d'envoi FCM", {uid, err: String(err)});
    if (INVALID_TOKEN_CODES.has(err && err.code)) {
      await db
          .collection("users")
          .doc(uid)
          .update({fcmToken: admin.firestore.FieldValue.delete()})
          .catch(() => {});
    }
  }
}

/**
 * ── Vérification OTP par EMAIL ────────────────────────────────────────
 *
 * Flow sécurisé : le code OTP n'est jamais renvoyé au client :
 *   1. l'app appelle `requestEmailOtp(email)` (callable) ;
 *   2. la fonction crée `otpCodes/{otpId}` : email,userName,purpose,
 *      codeHash (SHA-256 code+sel), expiresAt (+10 min), attempts:0 ;
 *      le code en clair n'est JAMAIS persisté ;
 *   3. elle envoie l'email (SendGrid, multipart html/text) avec deux
 *      liens : deep link fixnow:// et secours https ;
 *   4. l'app appelle `verifyEmailOtp({email, code})` — vérification
 *      serveur du hash avec limite de tentatives (5) et de renvois
 *      (1 e-mail / 60 s par adresse).
 *
 * Déploiement (plan Blaze requis pour les Functions) :
 *   firebase functions:secrets:set SENDGRID_API_KEY
 *   firebase deploy --only functions
 */

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_ATTEMPT_MAX = 5;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 1 envoi / 60 s

const sendgridKey = defineSecret("SENDGRID_API_KEY");

/**
 * Normalise une adresse e-mail (trim + minuscules).
 * @param {string} raw Valeur brute.
 * @return {string} Adresse normalisée.
 */
function normalizeEmail(raw) {
  return String(raw || "").trim().toLowerCase();
}

/**
 * Validation serveur : e-mail bien formé (sans astuce Unicode).
 * @param {string} email Adresse normalisée.
 * @return {boolean} true si format plausible.
 */
function isPlausibleEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email) && email.length <= 254;
}

/**
 * Callable : demande un code OTP par e-mail (génération + envoi).
 *
 * Throttling serveur : maximum 1 envoi toutes les 60 secondes par
 * adresse — les demandes throttlées sont rejetées en failed-precondition.
 * @param {!Object} request Contexte onCall (auth + data).
 * @return {!Promise<!Object>} otpId + liens de vérification.
 */
exports.requestEmailOtp = onCall({secrets: [sendgridKey]}, async (request) => {
  const email =
      normalizeEmail(request.auth?.token?.email || request.data?.email);
  if (!isPlausibleEmail(email)) {
    throw new HttpsError("invalid-argument", "Adresse e-mail invalide.");
  }
  const purpose =
      request.data?.purpose === "recovery" ? "recovery" : "verify";
  const userName = String(request.data?.userName || "").slice(0, 80);

  const lastQ = await db
      .collection("otpCodes")
      .where("email", "==", email)
      .where("purpose", "==", purpose)
      .orderBy("createdAt", "desc")
      .limit(1)
      .get();
  const last = lastQ.docs[0];
  if (last) {
    const lastAt = last.get("createdAt")?.toMillis?.() ?? 0;
    if (Date.now() - lastAt < OTP_RESEND_COOLDOWN_MS) {
      const waitS = Math.ceil(
          (OTP_RESEND_COOLDOWN_MS - (Date.now() - lastAt)) / 1000,
      );
      throw new HttpsError(
          "failed-precondition",
          `Un code vient d'être envoyé. Attendez ${waitS} s ` +
          "avant de redemander.",
      );
    }
  }

  const code = generateOtpCode();
  const docRef = db.collection("otpCodes").doc();
  const {appLink, webLink} = buildVerifyLinks(docRef.id, code);

  await docRef.set({
    email,
    purpose,
    userName,
    codeHash: hashOtpCode(code, docRef.id),
    attempts: 0,
    verified: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    expiresAt: admin.firestore.Timestamp.fromMillis(Date.now() + OTP_TTL_MS),
  });

  try {
    await sendOtpEmail({
      to: email,
      subject: buildOtpSubject(code),
      html: renderOtpHtml({userName, otpCode: code, appLink, webLink}),
      text: renderOtpPlainText({userName, otpCode: code}),
    });
  } catch (err) {
    // La demande reste en place (le code reste rejouable) mais l'échec
    // d'acheminement doit être visible côté client.
    logger.error("Envoi de l'email OTP impossible", {email, err: String(err)});
    throw new HttpsError(
        "unavailable",
        "L'email n'a pas pu être envoyé. Réessayez.",
    );
  }

  logger.info("Email OTP envoyé", {email, purpose, otpId: docRef.id});
  return {
    otpId: docRef.id,
    // L'URL fournie est toujours le deep link Flutter (ouverture auto).
    verifyLink: appLink,
    webLink,
  };
});

/**
 * Callable : vérifie le code saisi côté client.
 *
 * Comparaison du hash avec hashOtpCode(code, otpId) ; expiration 10 min ;
 * à 5 tentatives échouées le code est bloqué (re-demander un nouveau).
 * @param {!Object} request Contexte onCall (auth + data).
 * @return {!Promise<!Object>} verified + purpose.
 */
exports.verifyEmailOtp = onCall({}, async (request) => {
  const email =
      normalizeEmail(request.auth?.token?.email || request.data?.email);
  const code = String(request.data?.code || "").replace(/\D/g, "");
  const otpId = String(request.data?.otpId || "");

  if (!/^[0-9]{6}$/.test(code)) {
    throw new HttpsError(
        "invalid-argument",
        "Entrez le code à 6 chiffres reçu par e-mail.",
    );
  }

  const snap = otpId ?
      await db.collection("otpCodes").doc(otpId).get() :
      (await db
          .collection("otpCodes")
          .where("email", "==", email)
          .orderBy("createdAt", "desc")
          .limit(1)
          .get()).docs[0];

  if (!snap || !snap.exists) {
    throw new HttpsError(
        "not-found",
        "Aucune demande de code active. Demandez un nouveau code.",
    );
  }

  const data = snap.data() || {};
  if (data.verified) return {verified: true, alreadyUsed: true};
  if ((data.expiresAt?.toMillis?.() ?? 0) < Date.now()) {
    throw new HttpsError(
        "deadline-exceeded",
        "Ce code a expiré. Demandez un nouveau code.",
    );
  }
  if ((data.attempts ?? 0) >= OTP_ATTEMPT_MAX) {
    throw new HttpsError(
        "resource-exhausted",
        "Trop de tentatives. Demandez un nouveau code.",
    );
  }

  const ok = data.codeHash === hashOtpCode(code, snap.id);
  if (ok) {
    await snap.ref.update({
      verified: true,
      verifiedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return {verified: true, purpose: data.purpose || "verify"};
  }

  await snap.ref.update({attempts: admin.firestore.FieldValue.increment(1)});
  throw new HttpsError(
      "invalid-argument",
      "Code incorrect. Vérifiez l'email puis réessayez.",
  );
});

/**
 * Nouvelle demande de service → notifie le professionnel assigné.
 */
exports.onServiceRequestCreated = onDocumentCreated(
    "serviceRequests/{requestId}",
    async (event) => {
      const data = event.data ? event.data.data() : null;
      if (!data) return;

      const proId = data.proId;
      const clientId = data.clientId;
      // Sans proId (demande ouverte) il n'y a pas de destinataire unique.
      if (!proId || proId === clientId) {
        logger.info("Demande sans professionnel assigné — pas de push", {
          requestId: event.params.requestId,
        });
        return;
      }

      const body =
        preview(data.description) ||
        "Un client vous a envoyé une demande de service.";

      await sendToUser(proId, {
        title: "Nouvelle demande de service",
        body,
        data: {
          type: "newRequest",
          requestId: event.params.requestId,
          categoryId: data.categoryId || "",
        },
      });
    },
);

/**
 * Nouveau message de chat → notifie l'autre participant.
 *
 * Le chat stocke `clientId` / `proId` (pas de tableau `participants`) :
 * le destinataire est celui qui n'est PAS l'expéditeur.
 */
exports.onChatMessageCreated = onDocumentCreated(
    "chats/{chatId}/messages/{messageId}",
    async (event) => {
      const message = event.data ? event.data.data() : null;
      if (!message) return;

      const chatId = event.params.chatId;
      const senderId = message.senderId;

      const chatSnap = await db.collection("chats").doc(chatId).get();
      if (!chatSnap.exists) return;

      const chat = chatSnap.data() || {};
      const recipientId =
        chat.clientId === senderId ? chat.proId : chat.clientId;

      if (!recipientId || recipientId === senderId) {
        logger.info("Destinataire introuvable — pas de push", {chatId});
        return;
      }

      const body =
        preview(message.text) ||
        (message.imageUrl ? "📷 Photo" : "Nouveau message");

      await sendToUser(recipientId, {
        title: "Nouveau message",
        body,
        data: {
          type: "newMessage",
          chatId,
          senderId: senderId || "",
        },
      });
    },
);

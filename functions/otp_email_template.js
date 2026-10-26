/**
 * FixNow — Template d'email de vérification OTP « Artisan Pulse ».
 *
 * Module pur (aucune dépendance Firebase) : rendu HTML + plain text,
 * génération et hachage du code OTP. Testable sans émulateur :
 *   node functions/test_otp_template.js
 *
 * Variables supportées par le template :
 *   - {{ user_name }}   : prénom/nom (défaut « Client FixNow »)
 *   - {{ otp_code }}    : code à 6 chiffres cryptographiquement sécurisé
 *   - {{ verify_link }} : deep link (fixnow://) OU URL web de validation
 *   - {{ current_year }}: année courante (pied de page)
 */

const crypto = require("node:crypto");

/** Couleurs officielles du thème « FixNow Artisan Pulse ». */
const TOKENS = {
  primary: "#0248BE",
  primarySoft: "#0248BE1A", // ~10% d'alpha
  accent: "#FF6B3D",
  dark: "#0F172A",
  darkSoft: "#1E293B",
  success: "#16A34A",
  error: "#DC2626",
  text: "#0F172A",
  muted: "#64748B",
  bg: "#F8FAFC",
};

/** Barrage anti-fraude affiché au-dessus de chaque email. */
const POLICY_STRIP =
  "Pas de paiement par carte en ligne • Règlement à l'artisan " +
  "après devis accepté et travaux terminés";

/**
 * Génère un code OTP à 6 chiffres cryptographiquement sécurisé
 * (`crypto.randomInt`, uniformément réparti, zéro-paddé).
 *
 * @return {string} Le code « 012345 »–« 999999 ».
 */
function generateOtpCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

/**
 * Hache un code OTP pour stockage Firestore (jamais le code en clair).
 * Le sel (par ex. l'uid de l'utilisateur ou l'id du document) est lié
 * pour neutraliser les tables de codes pré-calculées.
 *
 * @param {string} code Le code OTP à 6 chiffres.
 * @param {string} salt Un sel stable (otpId, uid…).
 * @return {string} SHA-256 hexadécimal.
 */
function hashOtpCode(code, salt) {
  return crypto
      .createHash("sha256")
      .update(`${salt}:${code}`)
      .digest("hex");
}

/**
 * Échappe une chaîne pour un contexte HTML (anti-injection de markup
 * via le nom de l'utilisateur ou l'adresse e-mail).
 *
 * @param {string} value Valeur à échapper.
 * @return {string} Valeur sûre pour le HTML.
 */
function escapeHtml(value) {
  return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("\"", "&quot;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
}

/**
 * Sujet de l'email conforme à la spécification.
 *
 * @param {string} otpCode Code à 6 chiffres.
 * @return {string} « FixNow — Votre code de sécurité : 123456 ».
 */
function buildOtpSubject(otpCode) {
  return `FixNow — Votre code de sécurité : ${otpCode}`;
}

/**
 * Construit les deux liens d'ouverture automatique du code :
 *  - deep link app (`fixnow://fixnow.app/verify-otp?code=…`) — l'autorité
 *    « fixnow.app » est obligatoire : Flutter/go_router matche les routes
 *    sur le PATH de l'URI, or dans `fixnow://verify-otp` (« verify-otp »)
 *    est l'hôte et le chemin est vide ;
 *  - secours web https (navigateur, si FixNow n'est pas installé).
 *
 * @param {string} otpId Identifiant Firestore du document otpCodes.
 * @param {string} otpCode Code OTP en clair (uniquement pour le lien).
 * @return {{appLink: string, webLink: string}} Les deux liens.
 */
function buildVerifyLinks(otpId, otpCode) {
  const appAuthority = process.env.OTP_APP_AUTHORITY || "fixnow.app";
  const webBase = process.env.OTP_WEB_VERIFY_URL || "https://fixnow.app/verify-otp";
  const query = `id=${encodeURIComponent(otpId)}&code=${otpCode}`;
  return {
    appLink: `fixnow://${appAuthority}/verify-otp?${query}`,
    webLink: `${webBase}?${query}`,
  };
}

/**
 * Rend le corps du mail au format texte brut (fallback des clients mail
 * html / anti-images) — texte fixé par la spécification.
 *
 * @param {!Object} p user_name, otp_code.
 * @return {string} Le plain text complet.
 */
function renderOtpPlainText({userName, otpCode}) {
  const name = userName && String(userName).trim() ? String(userName).trim() : "Client FixNow";
  return (
    `Bonjour ${name},\n` +
    `Votre code de vérification FixNow est : ${otpCode}\n` +
    `Ce code expire dans 10 minutes.\n` +
    `Rappel : Aucun paiement par carte bancaire n'est requis en ligne. ` +
    `Le règlement s'effectue directement auprès de l'artisan après devis signé.\n` +
    `Assistance 24/7 : 0800 00 00 00`
  );
}

/**
 * Rend le mail au format HTML — thème « FixNow Artisan Pulse ».
 * Layout <table> 600 px + styles inline (compatibilité Gmail/Outlook),
 * aucune image distante (aucun tracking pixel non sollicité).
 *
 * @param {!Object} p userName, otpCode, appLink, webLink.
 * @return {string} Le document HTML complet.
 */
function renderOtpHtml({userName, otpCode, appLink, webLink}) {
  const nameBg = userName && String(userName).trim();
  const name = escapeHtml(nameBg ? String(userName).trim() : "Client FixNow");
  const year = new Date().getFullYear();

  const digits = String(otpCode)
      .split("")
      .map((d) => `<td style="padding:0 6px;">
<div style="width:44px;height:56px;line-height:56px;border:1px solid #E2E8F0;border-radius:12px;background:#FFFFFF;color:${TOKENS.text};font-size:24px;font-weight:800;text-align:center;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${d}</div>
</td>`)
      .join("");

  return `<!DOCTYPE html>
<html lang="fr" xmlns:v="urn:schemas-microsoft-com:vml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>FixNow — Vérification de sécurité</title>
</head>
<body style="margin:0;padding:0;background:${TOKENS.darkSoft};">
<div style="background:${TOKENS.primary};padding:12px 16px;text-align:center;">
  <span style="color:#FFFFFF;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;">
    &#128737;&#65039; ${escapeHtml(POLICY_STRIP)}
  </span>
</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${TOKENS.darkSoft};padding:24px 12px;">
  <tr><td align="center">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:20px;overflow:hidden;">
      <!-- En-tête de marque -->
      <tr><td align="center" style="padding:32px 24px 8px 24px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
        <div style="font-size:22px;font-weight:800;color:${TOKENS.primary};">
          &#128295; FixNow
        </div>
        <div style="font-size:12px;font-weight:700;letter-spacing:1.5px;color:${TOKENS.muted};padding-top:4px;">
          FIXNOW ARTISAN PULSE
        </div>
      </td></tr>
      <!-- Titre -->
      <tr><td align="center" style="padding:8px 24px 0 24px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
        <h1 style="margin:0;font-size:24px;font-weight:800;color:${TOKENS.text};">
          Vérification de sécurité
        </h1>
        <p style="margin:12px 0 0 0;font-size:15px;color:${TOKENS.muted};line-height:1.5;">
          Bonjour ${name},<br>
          Saisissez ce code dans l'application pour confirmer votre identité.
        </p>
      </td></tr>
      <!-- Le code -->
      <tr><td align="center" style="padding:28px 24px 4px 24px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${digits}</tr></table>
      </td></tr>
      <tr><td align="center" style="padding:0 24px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
        <p style="margin:10px 0 0 0;font-size:13px;color:${TOKENS.muted};">
          Code à usage unique valable 10 minutes
        </p>
      </td></tr>
      <!-- CTA validation automatique (deep link) -->
      <tr><td align="center" style="padding:24px 24px 0 24px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td align="center" bgcolor="${TOKENS.accent}" style="border-radius:999px;">
            <a href="${escapeHtml(appLink)}" style="display:inline-block;padding:14px 34px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;">
              Vérifier mon code automatiquement →
            </a>
          </td>
        </tr></table>
      </td></tr>
      <tr><td align="center" style="padding:12px 24px 0 24px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
        <p style="margin:0;font-size:12px;color:${TOKENS.muted};">
          FixNow n'est pas installé ? Ouvrez plutôt
          <a href="${escapeHtml(webLink)}" style="color:${TOKENS.primary};font-weight:700;text-decoration:none;">la page de vérification web</a>.
        </p>
      </td></tr>
      <!-- Sécurité -->
      <tr><td style="padding:28px 24px 0 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${TOKENS.primarySoft};border-radius:12px;">
          <tr><td style="padding:14px 18px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;color:${TOKENS.text};line-height:1.6;">
            &#128274; <strong>Aucun membre FixNow ne vous demandera ce code</strong> par téléphone ou par chat.
            Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.
          </td></tr>
        </table>
      </td></tr>
      <!-- Paiement -->
      <tr><td style="padding:12px 24px 0 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${TOKENS.bg};border-radius:12px;">
          <tr><td style="padding:14px 18px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;color:${TOKENS.muted};line-height:1.6;">
            &#128179; <strong style="color:${TOKENS.text};">Aucun paiement par carte bancaire n'est requis en ligne.</strong>
            Le règlement s'effectue directement auprès de l'artisan après devis signé.
          </td></tr>
        </table>
      </td></tr>
      <!-- Pied de page -->
      <tr><td align="center" style="padding:28px 24px 24px 24px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;color:${TOKENS.muted};line-height:1.6;">
        Assistance 24/7 : <strong>0800 00 00 00</strong><br>
        Cet email vous a été envoyé pour sécuriser votre compte FixNow.<br>
        &copy; ${year} FixNow — Tous droits réservés
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

module.exports = {
  TOKENS,
  POLICY_STRIP,
  generateOtpCode,
  hashOtpCode,
  escapeHtml,
  buildOtpSubject,
  buildVerifyLinks,
  renderOtpHtml,
  renderOtpPlainText,
};

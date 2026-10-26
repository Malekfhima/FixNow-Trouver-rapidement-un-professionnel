/**
 * FixNow — Envoi transactionnel via l'API SendGrid v3 (REST, fetch natif).
 *
 * Aucune dépendance npm ajoutée : Node 18+ embarque `fetch`.
 * La clé SENDGRID_API_KEY doit être enregistrée sous forme de secret :
 *   firebase functions:secrets:set SENDGRID_API_KEY
 * Sans clé configurée, l'envoi est PASSÉ EN SIMULATION (log local) pour
 * permettre les tests émulateur / le plan Spark sans échec.
 *
 * CONFIGURATION DU DOMAINE (console SendGrid → Sender Authentication) :
 *   - Expéditeur vérifié : securite@fixnow.fr
 *   - Reply-To : support@fixnow.fr
 *   - Domain Authentication : fixnow.fr (SPF + DKIM + DMARC)
 */

const FROM = {
  email: process.env.OTP_FROM_EMAIL || "securite@fixnow.fr",
  name: "FixNow Sécurité",
};
const REPLY_TO = {email: process.env.OTP_REPLY_TO || "support@fixnow.fr"};

/**
 * Envoie l'email OTP via SendGrid v3 /mail/send (POST https).
 *
 * @param {!Object} p to, subject, html, text.
 * @return {Promise<boolean>} true si envoyé ; false si passé en simulation.
 */
async function sendOtpEmail({to, subject, html, text}) {
  const apiKey = process.env.SENDGRID_API_KEY;

  // Sans clé : simulation locale (émulateur, dev, plan Spark).
  if (!apiKey) {
    const logger = require("firebase-functions/logger");
    logger.info(
        "[otp-email] SENDGRID_API_KEY absente — envoi simulé",
        {to, subject},
    );
    return false;
  }

  const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      personalizations: [{to: [{email: to}]}],
      from: FROM,
      reply_to: REPLY_TO,
      subject,
      content: [
        {type: "text/plain", value: text},
        {type: "text/html", value: html},
      ],
      // Anti-usurpation : mail_settings minimaux, tracking désactivé
      // (contenu réglementaire — ne pas réécrire les liens).
      tracking_settings: {
        click_tracking: {enable: false, enable_text: false},
        open_tracking: {enable: false},
        subscription_tracking: {enable: false},
        ganalytics: {enable: false},
      },
      mail_settings: {
        bypass_list_management: {enable: false},
        footer: {enable: false},
      },
    }),
  });

  if (!response.ok) {
    const logger = require("firebase-functions/logger");
    const body = await response.text().catch(() => "");
    logger.error("[otp-email] SendGrid a refusé l'envoi", {
      status: response.status,
      body: body.slice(0, 500),
      to,
    });
    throw new Error(`sendgrid-mail-error:${response.status}`);
  }
  return true;
}

module.exports = {
  FROM,
  REPLY_TO,
  sendOtpEmail,
};

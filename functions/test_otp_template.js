/**
 * FixNow — Tests du template d'email OTP (sans émulateur ni dépendance).
 *   node functions/test_otp_template.js
 */

const assert = require("node:assert");
const {
  generateOtpCode,
  hashOtpCode,
  escapeHtml,
  buildOtpSubject,
  buildVerifyLinks,
  renderOtpHtml,
  renderOtpPlainText,
  POLICY_STRIP,
} = require("./otp_email_template");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`ok - ${name}`);
}

test("le code OTP fait 6 chiffres et est numérique", () => {
  for (let i = 0; i < 200; i++) {
    const code = generateOtpCode();
    assert.match(code, /^[0-9]{6}$/, code);
  }
});

test("le hash SHA-256 est stable et sensible au sel", () => {
  const a = hashOtpCode("123456", "otp-1");
  assert.equal(a, hashOtpCode("123456", "otp-1"));
  assert.notEqual(a, hashOtpCode("123456", "otp-2"));
  assert.match(a, /^[a-f0-9]{64}$/);
});

test("le sujet respecte la spécification", () => {
  assert.equal(buildOtpSubject("123456"), "FixNow — Votre code de sécurité : 123456");
});

test("escapeHtml neutralise l'injection de markup", () => {
  assert.equal(escapeHtml("<img src=x onerror=alert(1)>\"&"), "&lt;img src=x onerror=alert(1)&gt;&quot;&amp;");
});

test("readVerifyLinks : deep link avec autorité + secours https", () => {
  const links = buildVerifyLinks("otp789", "123456");
  assert.match(links.appLink, /^fixnow:\/\/fixnow\.app\/verify-otp\?id=otp789&code=123456$/);
  assert.match(links.webLink, /^https:\/\/fixnow\.app\/verify-otp\?id=otp789&code=123456$/);
});

test("le plain text est conforme à la spécification", () => {
  const text = renderOtpPlainText({userName: "Malek", otpCode: "654321"});
  assert.equal(
      text,
      "Bonjour Malek,\n" +
      "Votre code de vérification FixNow est : 654321\n" +
      "Ce code expire dans 10 minutes.\n" +
      "Rappel : Aucun paiement par carte bancaire n'est requis en ligne. " +
      "Le règlement s'effectue directement auprès de l'artisan après devis signé.\n" +
      "Assistance 24/7 : 0800 00 00 00",
  );
});

test("user_name vide → défaut « Client FixNow »", () => {
  const text = renderOtpPlainText({userName: "", otpCode: "111111"});
  assert.ok(text.startsWith("Bonjour Client FixNow,"));
});

test("le HTML embarque les variables et le thème Artisan Pulse", () => {
  const currentYear = String(new Date().getFullYear());
  const html = renderOtpHtml({
    userName: "Malek",
    otpCode: "784210",
    appLink: "fixnow://fixnow.app/verify-otp?id=x&code=784210",
    webLink: "https://fixnow.app/verify-otp?id=x&code=784210",
  });
  assert.ok(html.includes("Malek"), "user_name interpolé");
  assert.ok(html.includes("784210"), "otp_code présent");
  assert.ok(html.includes(currentYear), "current_year dans le pied de page");
  assert.ok(html.includes("fixnow://fixnow.app/verify-otp"), "deep link d'ouverture");
  assert.ok(html.includes("0248BE"), "couleur primaire de la charte");
  assert.ok(html.includes("FF6B3D"), "accent Artisan Pulse");
  assert.ok(html.includes(POLICY_STRIP), "bandeau anti-paiement en ligne");
});

test("le HTML échappe un nom d'utilisateur malveillant", () => {
  const html = renderOtpHtml({
    userName: "<script>alert(1)</script>",
    otpCode: "000000",
    appLink: "fixnow://fixnow.app/verify-otp",
    webLink: "https://fixnow.app",
  });
  assert.ok(!html.includes("<script>alert(1)"), "aucun script injecté");
  assert.ok(html.includes("&lt;script&gt;"));
});

test("chiffres du code rendus individuellement", () => {
  const html = renderOtpHtml({
    userName: "A",
    otpCode: "120405",
    appLink: "x",
    webLink: "y",
  });
  assert.ok(html.includes(">1</div>") && html.includes(">2</div>"));
});

console.log(`\n${passed} test(s) réussi(s)`);

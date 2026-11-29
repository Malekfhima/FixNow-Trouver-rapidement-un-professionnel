/**
 * Test de fumée de l'API FixNow (parcours réels contre une base de démo).
 *
 * Prérequis :
 *   npm run seed
 *   npm run dev          # ou npm start
 *   npm run test:smoke
 *
 * Variables : BASE_URL (défaut http://localhost:4000/api).
 * Le script échoue (exit 1) dès qu'un contrôle ne passe pas.
 */
const BASE = (process.env.BASE_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');
let failures = 0;

async function call(path, { method = 'GET', token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: form ?? (body ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, json };
}

function check(label, cond, extra) {
  if (cond) {
    console.log(`✅ ${label}`);
  } else {
    failures++;
    console.log(`❌ ${label}`, extra ? JSON.stringify(extra).slice(0, 400) : '');
  }
}

const client = await call('/auth/login', {
  method: 'POST',
  body: { email: 'client@fixnow.app', password: 'Client123!' },
});
check('connexion client', client.status === 200 && client.json.token, client.json);
const cToken = client.json.token;

const pro = await call('/auth/login', {
  method: 'POST',
  body: { email: 'sophie@fixnow.app', password: 'Pro12345!' },
});
check('connexion pro', pro.status === 200 && pro.json.token, pro.json);
const pToken = pro.json.token;

const admin = await call('/auth/login', {
  method: 'POST',
  body: { email: 'admin@fixnow.app', password: 'Admin123!' },
});
check('connexion admin', admin.status === 200, admin.json);
const aToken = admin.json.token;

const me = await call('/auth/me', { token: cToken });
check('GET /auth/me', me.status === 200 && me.json.user.email === 'client@fixnow.app', me.json);

const badLogin = await call('/auth/login', {
  method: 'POST',
  body: { email: 'client@fixnow.app', password: 'wrong' },
});
check('mauvais mot de passe refusé', badLogin.status === 401, badLogin.json);

const cats = await call('/categories');
check('10 catégories', cats.status === 200 && cats.json.items.length === 10, cats.json);

const search = await call('/professionals?q=Karim&city=Lyon');
check(
  'recherche texte + ville',
  search.status === 200 && search.json.items.some((p) => p.name === 'Karim Bensaïd'),
  search.json,
);

const geo = await call('/professionals?lat=45.76&lng=4.83&radius=20&sort=distance');
check(
  'recherche géo + distance',
  geo.status === 200 && geo.json.items.length >= 1 && geo.json.items[0].distanceKm !== null,
  geo.json,
);

const catSearch = await call('/professionals?category=electricite');
check('filtre catégorie', catSearch.status === 200, catSearch.json);
const sophie = catSearch.json.items.find((p) => p.name === 'Sophie Martin');
check('pro trouvé par catégorie', Boolean(sophie), catSearch.json);

const karim = search.json.items[0];
const detail = await call(`/professionals/${karim.id}`);
check('fiche pro', detail.status === 200, detail.json);
const reviewsPro = await call(`/professionals/${karim.id}/reviews`);
check('avis du pro', reviewsPro.status === 200 && reviewsPro.json.items.length >= 1, reviewsPro.json);

const created = await call('/requests', {
  method: 'POST',
  token: cToken,
  body: {
    proId: sophie.id,
    description: 'Test de fumée : disjoncteur qui saute le soir.',
    address: '1 rue du Test, 75011 Paris',
    budget: 150,
  },
});
check('création demande', created.status === 201 && created.json.request.status === 'pending', created.json);
const reqId = created.json.request?.id;

const forbidden = await call(`/requests/${reqId}/quote`, {
  method: 'POST',
  token: cToken,
  body: { quotePrice: 10 },
});
check('client ne peut pas envoyer de devis (403)', forbidden.status === 403, forbidden.json);

const quote = await call(`/requests/${reqId}/quote`, {
  method: 'POST',
  token: pToken,
  body: { quotePrice: 140, quoteNote: 'Diagnostic + disjoncteur' },
});
check('devis pro', quote.status === 200 && quote.json.request.status === 'quoted', quote.json);

const invalid = await call(`/requests/${reqId}/status`, {
  method: 'PATCH',
  token: pToken,
  body: { status: 'completed' },
});
check('transition invalide refusée (400)', invalid.status === 400, invalid.json);

const accepted = await call(`/requests/${reqId}/accept-quote`, { method: 'POST', token: cToken });
check('acceptation du devis', accepted.status === 200 && accepted.json.request.status === 'accepted', accepted.json);

const started = await call(`/requests/${reqId}/status`, {
  method: 'PATCH',
  token: pToken,
  body: { status: 'inProgress' },
});
check('démarrage prestation', started.status === 200, started.json);

const done = await call(`/requests/${reqId}/status`, {
  method: 'PATCH',
  token: pToken,
  body: { status: 'completed' },
});
check('fin de prestation', done.status === 200 && done.json.request.status === 'completed', done.json);

const review = await call('/reviews', {
  method: 'POST',
  token: cToken,
  body: { requestId: reqId, rating: 4, comment: 'Bon travail.' },
});
check('avis client', review.status === 201, review.json);
const dupReview = await call('/reviews', {
  method: 'POST',
  token: cToken,
  body: { requestId: reqId, rating: 5 },
});
check('avis unique', dupReview.status === 409, dupReview.json);

const chat = await call('/chats', { method: 'POST', token: cToken, body: { proId: sophie.id } });
check('ouverture conversation', chat.status === 201, chat.json);
const chatId = chat.json.chat?.id;

const msg = await call(`/chats/${chatId}/messages`, {
  method: 'POST',
  token: cToken,
  body: { text: 'Bonjour, êtes-vous disponible demain ?' },
});
check('envoi message', msg.status === 201 && msg.json.message.text.startsWith('Bonjour'), msg.json);

const proChats = await call('/chats', { token: pToken });
check('liste conversations pro', proChats.status === 200 && proChats.json.items.some((c) => c.id === chatId), proChats.json);

const msgs = await call(`/chats/${chatId}/messages`, { token: pToken });
check('lecture messages', msgs.status === 200 && msgs.json.items.length >= 1, msgs.json);

const read = await call(`/chats/${chatId}/read`, { method: 'POST', token: pToken });
check('conversation marquée lue', read.status === 200, read.json);

const notifs = await call('/notifications', { token: pToken });
check('notifications pro', notifs.status === 200 && notifs.json.unreadCount >= 1, notifs.json);
if (notifs.json.items?.[0]) {
  const mark = await call(`/notifications/${notifs.json.items[0].id}/read`, {
    method: 'PATCH',
    token: pToken,
  });
  check('notification marquée lue', mark.status === 200, mark.json);
}

const pendingPros = await call('/admin/professionals?status=pending', { token: aToken });
check('admin : pros en attente', pendingPros.status === 200, pendingPros.json);

const stats = await call('/admin/stats', { token: aToken });
check('admin : statistiques', stats.status === 200 && stats.json.stats.requestsByStatus, stats.json);

const nonAdmin = await call('/admin/stats', { token: cToken });
check('admin interdit aux clients (403)', nonAdmin.status === 403, nonAdmin.json);

const report = await call('/reports', {
  method: 'POST',
  token: cToken,
  body: { targetType: 'professional', targetId: sophie.id, reason: 'Test de signalement automatisé' },
});
check('signalement', report.status === 201, report.json);

const reports = await call('/admin/reports?status=open', { token: aToken });
check('admin : signalements', reports.status === 200 && reports.json.items.length >= 1, reports.json);

const proProfile = await call('/professionals/me', { token: pToken });
check('profil pro connecté', proProfile.status === 200 && proProfile.json.professional?.name === 'Sophie Martin', proProfile.json);

const updateProfile = await call('/professionals/me', {
  method: 'PUT',
  token: pToken,
  body: { hourlyRate: 60 },
});
check(
  'mise à jour profil pro',
  updateProfile.status === 200 && updateProfile.json.professional.hourlyRate === 60,
  updateProfile.json,
);

console.log(failures === 0 ? '\n🎉 Tous les contrôles sont passés.' : `\n💥 ${failures} contrôle(s) en échec.`);
process.exit(failures === 0 ? 0 : 1);

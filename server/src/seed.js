/**
 * Seed de développement FixNow.
 * ⚠️ Efface les collections de l'application puis recrée un jeu de données de démo.
 *
 *   cd server && npm run seed
 */
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { User } from './models/User.js';
import { Category } from './models/Category.js';
import { Professional } from './models/Professional.js';
import { ServiceRequest } from './models/ServiceRequest.js';
import { Chat } from './models/Chat.js';
import { Message } from './models/Message.js';
import { Review } from './models/Review.js';
import { Notification } from './models/Notification.js';
import { Report } from './models/Report.js';

const CATEGORIES = [
  { name: 'Plomberie', slug: 'plomberie', icon: 'water', color: '#3B82F6', bgColor: '#DBEAFE', order: 1 },
  { name: 'Électricité', slug: 'electricite', icon: 'flash', color: '#F59E0B', bgColor: '#FEF3C7', order: 2 },
  { name: 'Menuiserie', slug: 'menuiserie', icon: 'hammer', color: '#8B5CF6', bgColor: '#EDE9FE', order: 3 },
  { name: 'Peinture', slug: 'peinture', icon: 'color-palette', color: '#EC4899', bgColor: '#FCE7F3', order: 4 },
  { name: 'Maçonnerie', slug: 'maconnerie', icon: 'business', color: '#F97316', bgColor: '#FFF7ED', order: 5 },
  { name: 'Soudure', slug: 'soudure', icon: 'flame', color: '#6B7280', bgColor: '#F3F4F6', order: 6 },
  { name: 'Couverture', slug: 'couverture', icon: 'home', color: '#14B8A6', bgColor: '#CCFBF1', order: 7 },
  { name: 'Ménage', slug: 'menage', icon: 'sparkles', color: '#22C55E', bgColor: '#DCFCE7', order: 8 },
  { name: 'Serrurerie', slug: 'serrurerie', icon: 'key', color: '#6366F1', bgColor: '#E0E7FF', order: 9 },
  { name: 'Mécanique', slug: 'mecanique', icon: 'car', color: '#EF4444', bgColor: '#FEE2E2', order: 10 },
];

const PASSWORD = { admin: 'Admin123!', client: 'Client123!', pro: 'Pro12345!' };

async function createUser({ name, email, password, role, city, phone, avatarUrl }) {
  const user = new User({ name, email, role, city, phone, avatarUrl });
  await user.setPassword(password);
  await user.save();
  return user;
}

async function main() {
  await connectDatabase();

  console.log('[seed] nettoyage…');
  await Promise.all([
    User.deleteMany({}),
    Category.deleteMany({}),
    Professional.deleteMany({}),
    ServiceRequest.deleteMany({}),
    Chat.deleteMany({}),
    Message.deleteMany({}),
    Review.deleteMany({}),
    Notification.deleteMany({}),
    Report.deleteMany({}),
  ]);

  const categories = await Category.insertMany(CATEGORIES);
  const bySlug = Object.fromEntries(categories.map((category) => [category.slug, category]));

  console.log('[seed] comptes…');
  const admin = await createUser({
    name: 'Admin FixNow',
    email: 'admin@fixnow.app',
    password: PASSWORD.admin,
    role: 'admin',
    city: 'Paris',
  });

  const client = await createUser({
    name: 'Awa Diallo',
    email: 'client@fixnow.app',
    password: PASSWORD.client,
    role: 'client',
    city: 'Lyon',
    phone: '+33 6 12 34 56 78',
  });

  const client2 = await createUser({
    name: 'Hugo Petit',
    email: 'client2@fixnow.app',
    password: PASSWORD.client,
    role: 'client',
    city: 'Paris',
  });

  const proUser = await createUser({
    name: 'Karim Bensaïd',
    email: 'pro@fixnow.app',
    password: PASSWORD.pro,
    role: 'pro',
    city: 'Lyon',
    phone: '+33 6 98 76 54 32',
  });

  const pro2User = await createUser({
    name: 'Sophie Martin',
    email: 'sophie@fixnow.app',
    password: PASSWORD.pro,
    role: 'pro',
    city: 'Paris',
  });

  const pro3User = await createUser({
    name: 'Moussa Traoré',
    email: 'moussa@fixnow.app',
    password: PASSWORD.pro,
    role: 'pro',
    city: 'Lyon',
  });

  const pro4User = await createUser({
    name: 'Lucas Bernard',
    email: 'lucas@fixnow.app',
    password: PASSWORD.pro,
    role: 'pro',
    city: 'Paris',
  });

  const pendingUser = await createUser({
    name: 'Nadia Haddad',
    email: 'nadia@fixnow.app',
    password: PASSWORD.pro,
    role: 'pro',
    city: 'Marseille',
  });

  console.log('[seed] profils professionnels…');
  const professionals = await Professional.insertMany([
    {
      user: proUser._id,
      categories: [bySlug.plomberie._id, bySlug.couverture._id],
      bio: 'Plombier chauffagiste depuis 12 ans à Lyon. Dépannage fuites, chauffe-eau, sanitaires. Intervention rapide 7j/7.',
      hourlyRate: 45,
      city: 'Lyon',
      address: '12 rue de la République, 69002 Lyon',
      location: { type: 'Point', coordinates: [4.8357, 45.764] },
      availability: ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam'],
      experienceYears: 12,
      status: 'approved',
    },
    {
      user: pro2User._id,
      categories: [bySlug.electricite._id, bySlug.serrurerie._id],
      bio: 'Électricienne certifiée. Mise aux normes, tableaux électriques, éclairage et dépannage serrurerie.',
      hourlyRate: 55,
      city: 'Paris',
      address: '8 boulevard Voltaire, 75011 Paris',
      location: { type: 'Point', coordinates: [2.372, 48.857] },
      availability: ['lun', 'mer', 'ven', 'sam'],
      experienceYears: 8,
      status: 'approved',
    },
    {
      user: pro3User._id,
      categories: [bySlug.menuiserie._id, bySlug.maconnerie._id],
      bio: 'Menuisier ébéniste : portes, fenêtres, placards sur mesure et petits travaux de maçonnerie.',
      hourlyRate: 40,
      city: 'Lyon',
      address: '45 avenue Jean Jaurès, 69007 Lyon',
      location: { type: 'Point', coordinates: [4.8422, 45.7485] },
      availability: ['mar', 'jeu', 'ven'],
      experienceYears: 15,
      status: 'approved',
    },
    {
      user: pro4User._id,
      categories: [bySlug.peinture._id, bySlug.menage._id],
      bio: 'Peintre en bâtiment et remise en état d’appartements. Devis gratuit, travaux soignés.',
      hourlyRate: 35,
      city: 'Paris',
      address: '3 rue des Lilas, 75019 Paris',
      location: { type: 'Point', coordinates: [2.382, 48.876] },
      availability: ['lun', 'mar', 'mer', 'jeu', 'ven'],
      experienceYears: 6,
      status: 'approved',
    },
    {
      user: pendingUser._id,
      categories: [bySlug.menage._id],
      bio: 'Agent d’entretien, prestations de ménage à domicile sur Marseille.',
      hourlyRate: 25,
      city: 'Marseille',
      address: '10 rue de la Joliette, 13002 Marseille',
      location: { type: 'Point', coordinates: [5.3698, 43.2965] },
      availability: ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam'],
      experienceYears: 3,
      status: 'pending',
    },
  ]);

  const [karim, sophie, moussa, lucas, nadia] = professionals;

  console.log('[seed] demandes, avis, conversations…');
  const completed = await ServiceRequest.create({
    client: client._id,
    professional: proUser._id,
    category: bySlug.plomberie._id,
    description: 'Fuite sous l’évier de la cuisine, l’eau coule en continu. Besoin d’une intervention rapide.',
    address: '25 rue Garibaldi, 69003 Lyon',
    scheduledDate: new Date(Date.now() - 6 * 86400000),
    budget: 120,
    quotePrice: 95,
    quoteNote: 'Remplacement du siphon et du joint, main-d’œuvre incluse.',
    status: 'completed',
    reviewed: true,
    statusHistory: [
      { status: 'pending', by: client._id, at: new Date(Date.now() - 9 * 86400000) },
      { status: 'quoted', by: proUser._id, at: new Date(Date.now() - 8 * 86400000) },
      { status: 'accepted', by: client._id, at: new Date(Date.now() - 7 * 86400000) },
      { status: 'inProgress', by: proUser._id, at: new Date(Date.now() - 6 * 86400000) },
      { status: 'completed', by: proUser._id, at: new Date(Date.now() - 6 * 86400000) },
    ],
  });

  const pending = await ServiceRequest.create({
    client: client._id,
    professional: pro2User._id,
    category: bySlug.electricite._id,
    description: 'Le tableau électrique disjoncte dès que j’allume le four. Appartement de 60 m².',
    address: '25 rue Garibaldi, 69003 Lyon',
    scheduledDate: new Date(Date.now() + 3 * 86400000),
    budget: 200,
    status: 'pending',
    statusHistory: [{ status: 'pending', by: client._id }],
  });

  await ServiceRequest.create({
    client: client2._id,
    professional: pro3User._id,
    category: bySlug.menuiserie._id,
    description: 'Installation de deux portes intérieures et réglage des charnières.',
    address: '14 rue du Faubourg, 75011 Paris',
    scheduledDate: new Date(Date.now() + 5 * 86400000),
    budget: 350,
    status: 'accepted',
    statusHistory: [
      { status: 'pending', by: client2._id },
      { status: 'accepted', by: pro3User._id },
    ],
  });

  await ServiceRequest.create({
    client: client2._id,
    professional: pro4User._id,
    category: bySlug.peinture._id,
    description: 'Peinture d’un salon de 25 m², murs et plafond, couleur claire.',
    address: '14 rue du Faubourg, 75011 Paris',
    budget: 600,
    status: 'quoted',
    quotePrice: 720,
    quoteNote: 'Peinture mate haut de gamme, protection du mobilier incluse.',
    statusHistory: [
      { status: 'pending', by: client2._id },
      { status: 'quoted', by: pro4User._id },
    ],
  });

  const review = await Review.create({
    request: completed._id,
    client: client._id,
    professional: proUser._id,
    rating: 5,
    comment: 'Intervention rapide et très propre, Karim a tout expliqué. Je recommande !',
  });

  await Professional.updateOne(
    { _id: karim._id },
    { $set: { ratingAvg: 5, ratingCount: 1, reviewCount: 1 } },
  );
  await Professional.updateOne(
    { _id: sophie._id },
    { $set: { ratingAvg: 4.8, ratingCount: 12, reviewCount: 12 } },
  );
  await Professional.updateOne(
    { _id: moussa._id },
    { $set: { ratingAvg: 4.6, ratingCount: 8, reviewCount: 8 } },
  );
  await Professional.updateOne(
    { _id: lucas._id },
    { $set: { ratingAvg: 4.2, ratingCount: 5, reviewCount: 5 } },
  );

  const chat = await Chat.create({
    client: client._id,
    professional: proUser._id,
    lastMessage: 'Parfait, je passe demain matin vers 9 h.',
    lastMessageAt: new Date(Date.now() - 3600000),
    unread: new Map([[client._id.toString(), 1]]),
  });

  await Message.insertMany([
    {
      chat: chat._id,
      sender: client._id,
      text: 'Bonjour Karim, la fuite est réparée, merci beaucoup !',
      readBy: [client._id, proUser._id],
      createdAt: new Date(Date.now() - 7200000),
    },
    {
      chat: chat._id,
      sender: proUser._id,
      text: 'Avec plaisir. Surveillez le joint pendant 48 h, je reste disponible.',
      readBy: [proUser._id, client._id],
      createdAt: new Date(Date.now() - 5400000),
    },
    {
      chat: chat._id,
      sender: proUser._id,
      text: 'Parfait, je passe demain matin vers 9 h.',
      readBy: [proUser._id],
      createdAt: new Date(Date.now() - 3600000),
    },
  ]);

  await Notification.create([
    {
      user: proUser._id,
      actor: client._id,
      type: 'reviewReceived',
      title: 'Nouvel avis reçu',
      body: 'Awa Diallo vous a attribué 5/5.',
      relatedId: completed._id.toString(),
    },
    {
      user: proUser._id,
      actor: client._id,
      type: 'newMessage',
      title: 'Nouveau message',
      body: 'Parfait, je passe demain matin vers 9 h.',
      relatedId: chat._id.toString(),
    },
    {
      user: client._id,
      actor: proUser._id,
      type: 'newMessage',
      title: 'Nouveau message',
      body: 'Parfait, je passe demain matin vers 9 h.',
      relatedId: chat._id.toString(),
      read: true,
    },
  ]);

  // Références conservées pour la sortie console (évite les variables inutilisées).
  void admin;
  void pending;
  void review;
  void nadia;

  console.log('\n[seed] terminé ✅');
  console.log('──────────────────────────────────────────────');
  console.log('Admin  : admin@fixnow.app  / Admin123!');
  console.log('Client : client@fixnow.app / Client123!');
  console.log('Pro    : pro@fixnow.app    / Pro12345!');
  console.log('Autres pros : sophie@ / moussa@ / lucas@fixnow.app (Pro12345!)');
  console.log('Pro en attente : nadia@fixnow.app (Pro12345!)');
  console.log('──────────────────────────────────────────────\n');

  await disconnectDatabase();
}

main().catch(async (error) => {
  console.error('[seed] échec :', error);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});

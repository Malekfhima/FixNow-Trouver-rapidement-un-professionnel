import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/fixnow',
  jwtSecret: process.env.JWT_SECRET ?? '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  corsOrigin: process.env.CORS_ORIGIN ?? '*',
  publicUrl: process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 4000}`,
  isProduction: process.env.NODE_ENV === 'production',
};

if (!env.jwtSecret) {
  if (env.isProduction) {
    throw new Error('JWT_SECRET est obligatoire en production.');
  }
  env.jwtSecret = 'dev-secret-fixnow';
  console.warn('[env] JWT_SECRET absent : secret de développement utilisé.');
}

// Sécurité : refuse de démarrer en production avec le secret d'exemple.
if (env.isProduction && env.jwtSecret === 'changez-moi-en-production') {
  throw new Error('JWT_SECRET ne doit pas rester à la valeur d’exemple en production.');
}

import mongoose from 'mongoose';
import { env } from './env.js';

/** Connecte Mongoose et branche les logs de connexion. */
export async function connectDatabase(uri = env.mongoUri) {
  mongoose.set('strictQuery', true);
  mongoose.connection.on('error', (err) => {
    console.error('[mongo] erreur de connexion', err.message);
  });

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
  });
  console.log('[mongo] connecté à', mongoose.connection.name);
  return mongoose.connection;
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}

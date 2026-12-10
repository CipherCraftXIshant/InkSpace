import mongoose from 'mongoose';
import { config } from './env.js';

export async function connectDatabase(uri = config.mongodbUri, options = {}) {
  if (!uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB.');
  }

  const isAtlas = uri.startsWith('mongodb+srv://');

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: isAtlas ? 10000 : 5000,
      socketTimeoutMS: 45000,
      maxPoolSize: 10,
      ...options,
    });
    const mode = isAtlas ? 'MongoDB Atlas' : 'MongoDB';
    console.log(`${mode} connected (${mongoose.connection.name}).`);
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    throw error;
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

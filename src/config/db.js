'use strict';

const mongoose = require('mongoose');
const env = require('./env');

mongoose.set('strictQuery', true);

let cachedSupportsTransactions = null;
let listenersBound = false;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const options = {
    autoIndex: !env.isProd,
    maxPoolSize: env.isProd ? 10 : 20,
    minPoolSize: 1,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  };

  await mongoose.connect(env.MONGODB_URI, options);
  const conn = mongoose.connection;

  // Detect replica-set/mongos support once so bookingService knows whether transactions are available.
  try {
    const hello = await conn.db.admin().command({ hello: 1 });
    cachedSupportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    cachedSupportsTransactions = false;
  }

  console.log(
    `[db] Connected to MongoDB (${conn.host}/${conn.name}) | transactions=${cachedSupportsTransactions}`
  );

  if (!listenersBound) {
    listenersBound = true;
    conn.on('error', (err) => {
      console.error('[db] MongoDB runtime error:', err.message);
    });

    conn.on('disconnected', () => {
      console.warn('[db] MongoDB disconnected.');
    });
  }

  return conn;
}

function supportsTransactions() {
  return Boolean(cachedSupportsTransactions);
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    console.log('[db] MongoDB connection closed.');
  }
}

module.exports = {
  connectDB,
  disconnectDB,
  supportsTransactions,
};

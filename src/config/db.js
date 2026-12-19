'use strict';

const mongoose = require('mongoose');
const env = require('./env');

mongoose.set('strictQuery', true);

let cachedSupportsTransactions = null;

async function connectDB() {
  const options = {
    autoIndex: !env.isProd,
    maxPoolSize: 20,
    minPoolSize: 2,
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

  conn.on('error', (err) => {
    console.error('[db] MongoDB runtime error:', err.message);
  });

  conn.on('disconnected', () => {
    console.warn('[db] MongoDB disconnected.');
  });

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

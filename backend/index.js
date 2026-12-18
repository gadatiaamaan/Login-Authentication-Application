import { createServer } from 'node:http';
import mongoose from 'mongoose';
import { createApp, serveBuild } from './app.js';

const dev = process.argv.includes('--dev');
const port = Number(process.env.PORT ?? 3000);
const stopping = [];

async function databaseAddress() {
  if (process.env.MONGO) return process.env.MONGO;
  if (!dev) throw new Error('Set MONGO to the address of a MongoDB database.');
  const { MongoMemoryServer } = await import('mongodb-memory-server-core');
  console.log('Starting a temporary database. The first time, this downloads MongoDB.');
  const database = await MongoMemoryServer.create();
  stopping.push(() => database.stop());
  console.log('Accounts are deleted when you stop the app. Set MONGO to keep them.');
  return database.getUri('login');
}

async function start() {
  await mongoose.connect(await databaseAddress(), { serverSelectionTimeoutMS: 10_000 });
  stopping.unshift(() => mongoose.disconnect());
  // Unique emails and usernames depend on these indexes, so they come before any request
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

  const server = createServer();
  let servePages = serveBuild;
  if (dev) {
    const { createServer: createVite } = await import('vite');
    const vite = await createVite({ server: { middlewareMode: true, ws: { server } } });
    stopping.unshift(() => vite.close());
    servePages = (app) => app.use(vite.middlewares);
  }

  server.on('request', createApp({
    dev, secureCookies: !dev, trustProxy: Number(process.env.TRUST_PROXY ?? 0), servePages,
  }));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    // In development, only this computer can connect
    server.listen(port, dev ? 'localhost' : undefined, resolve);
  });
  stopping.unshift(() => {
    server.close();
    server.closeAllConnections();
  });
  console.log(`Open http://localhost:${port}`);
}

async function stop(code) {
  for (const step of stopping.splice(0)) await step();
  process.exit(code);
}

process.once('SIGINT', () => stop(0));
process.once('SIGTERM', () => stop(0));

start().catch((error) => {
  console.error(error.message);
  return stop(1);
});

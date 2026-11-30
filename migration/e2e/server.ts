import { createServer, preview } from 'vite';

// Own Vite in the runner process so it can be closed without a shell tree.
export default async function setup() {
  if (process.env.PRODUCTION_TEST) {
    const server = await preview({ configFile: false, preview: { host: '127.0.0.1', port: 5174, strictPort: true } });
    return async () => { await new Promise<void>((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve())); };
  }
  const server = await createServer({ configFile: false, server: { host: '127.0.0.1', port: 5174, strictPort: true } });
  await server.listen();
  return async () => { await server.close(); };
}

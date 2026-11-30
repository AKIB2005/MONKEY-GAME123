import { createServer } from 'vite';

// Own Vite in the runner process so it can be closed without a shell tree.
export default async function setup() {
  const server = await createServer({ configFile: false, server: { host: '127.0.0.1', port: 5174, strictPort: true } });
  await server.listen();
  return async () => { await server.close(); };
}

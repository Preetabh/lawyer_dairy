import { createServer } from 'node:http';
import { handleAsNodeRequest } from 'cloudflare:node';
import { DurableObject } from 'cloudflare:workers';
import app from './server.js';

const PORT = 8080;
const server = createServer(app);
server.listen(PORT);

export class ApiDurableObject extends DurableObject {
  async fetch(request) {
    return handleAsNodeRequest(PORT, request);
  }
}

export default {
  async fetch(request, env) {
    // Route requests through a single Durable Object so Mongoose's MongoDB TCP
    // connection pool lives inside one persistent I/O context (prevents Workers
    // cross-request promise cancellation and hung 500s on concurrent requests).
    const doKey = env.CF_VERSION?.id ? `api-${env.CF_VERSION.id}` : 'primary';
    const id = env.API_DO.idFromName(doKey);
    const stub = env.API_DO.get(id);
    return stub.fetch(request);
  }
};

import { serve } from '@hono/node-server';
import app from '../src/index.js';

const port = 3001;

serve({
  fetch: app.fetch,
  port,
});

console.log(`🚀 Server is running on http://localhost:${port}`);
console.log(`📚 Swagger UI: http://localhost:${port}/docs`);
console.log(`🔍 OpenAPI: http://localhost:${port}/openapi.json`);

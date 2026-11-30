import { createCloudServer } from './http/c1-routes.js';

const port = Number(process.env.PORT ?? 3002);
const jwtSecret = process.env.AUTH_JWT_SECRET ?? 'dev-only-secret-change-me';

const server = createCloudServer({ jwtSecret });
server.listen(port, () => {
  console.log(`cloud-api listening on :${port}`);
});

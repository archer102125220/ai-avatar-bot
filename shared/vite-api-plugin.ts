import { type Plugin } from 'vite';
import { resolve } from 'path';
import fs from 'fs';

export default function apiPlugin(): Plugin {
  return {
    name: 'api-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.startsWith('/api/')) {
          const apiPath = req.url.split('?')[0]; // e.g. '/api/tts'
          const relativeApiName = apiPath.substring(5);
          const candidateRoots = [
            resolve(server.config.root, 'api'),
            resolve(__dirname, 'api')
          ];

          let filePath = '';
          for (const rootDir of candidateRoots) {
            const directPath = resolve(rootDir, relativeApiName + '.ts');
            if (fs.existsSync(directPath)) {
              filePath = directPath;
              break;
            }
            const pathParts = relativeApiName.split('/');
            if (pathParts.length > 1) {
              const fallbackPath = resolve(rootDir, pathParts[0] + '.ts');
              if (fs.existsSync(fallbackPath)) {
                filePath = fallbackPath;
                break;
              }
            }
          }

          if (filePath !== '' && fs.existsSync(filePath)) {
            try {
              // Use Vite's ssrLoadModule to transpile and load .ts files on the fly
              const apiModule = await server.ssrLoadModule(filePath);
              const handler = apiModule.default || apiModule;

              if (typeof handler === 'function') {
                return handler(req, res);
              }
            } catch (err) {
              console.error(`Error executing API ${apiPath}:`, err);
              res.statusCode = 500;
              return res.end('Internal Server Error');
            }
          }
        }
        next();
      });
    }
  };
}

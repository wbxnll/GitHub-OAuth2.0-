import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createServer as createViteServer } from "vite";
import { createApp } from "./app";
import { loadConfig } from "./config";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function start() {
  const config = loadConfig();
  const app = createApp({ config });

  if (process.env.NODE_ENV === "production") {
    const clientDir = path.resolve(__dirname, "../../dist/client");
    app.use(express.static(clientDir));
    app.get("*", (_request, response) => {
      response.sendFile(path.join(clientDir, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }

  app.listen(config.port, () => {
    console.log(`GitHub OAuth2.0 profile generator running at ${config.appBaseUrl}`);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});

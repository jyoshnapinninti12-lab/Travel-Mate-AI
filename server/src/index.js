import { createApp } from './app.js';
import { config } from './config.js';

const app = createApp();

app.listen(config.port, () => {
  console.log(
    `[TravelMate AI API] Listening on http://localhost:${config.port} (storage=${config.storageMode}, auth=${config.authMode}, ai=${config.aiMode})`
  );
});

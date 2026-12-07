// Starts the API server. Usage: npm start (or npm run dev to restart on changes)
import { config } from "./config.js";
import { createApp } from "./app.js";

createApp().listen(config.port, () => {
  console.log(`API running at http://localhost:${config.port} (feedback mode: ${config.feedbackMode})`);
});

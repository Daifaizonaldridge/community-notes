import express from "express";
import cors from "cors";
import path from "path";
import notesRoutes from "./routes/notesRoutes.js";

/**
 * Build the Express app without connecting to MongoDB or starting a server.
 * The rate limiter is injected so tests can run without Upstash credentials;
 * server.js passes the real Redis-backed limiter.
 */
export function createApp({ rateLimiter } = {}) {
  const app = express();
  const __dirname = path.resolve();

  if (process.env.NODE_ENV !== "production") {
    app.use(
      cors({
        origin: "http://localhost:5173",
      })
    );
  }

  app.use(express.json()); // parse JSON request bodies

  if (rateLimiter) {
    app.use(rateLimiter);
  }

  app.use((req, res, next) => {
    console.log(`Req method is ${req.method} & Req URL is ${req.url}`);
    next();
  });

  app.use("/api/notes", notesRoutes);

  if (process.env.NODE_ENV === "production") {
    app.use(express.static(path.join(__dirname, "../Frontend/dist")));

    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "../Frontend", "dist", "index.html"));
    });
  }

  return app;
}

export default createApp;

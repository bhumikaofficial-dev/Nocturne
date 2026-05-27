const path = require("path");
const express = require("express");
const {
  initializeDatabase,
  getDashboard,
  getProfile,
  createUser,
  deleteUser,
  createPost,
  deletePost,
  toggleLike,
  createComment,
  toggleFollow,
} = require("./data/db");

initializeDatabase();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function parseId(value, fallback = null) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) ? parsed : fallback;
}

function requireBodyText(value, fieldName, maxLength) {
  if (typeof value !== "string") {
    const error = new Error(`${fieldName} must be a string.`);
    error.status = 400;
    throw error;
  }

  const trimmed = value.trim();

  if (!trimmed) {
    const error = new Error(`${fieldName} is required.`);
    error.status = 400;
    throw error;
  }

  if (trimmed.length > maxLength) {
    const error = new Error(`${fieldName} must be ${maxLength} characters or fewer.`);
    error.status = 400;
    throw error;
  }

  return trimmed;
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/boot", (req, res, next) => {
  try {
    const viewerId = parseId(req.query.viewerId, 1);
    res.json(getDashboard(viewerId));
  } catch (error) {
    next(error);
  }
});

app.get("/api/users/:id/profile", (req, res, next) => {
  try {
    const userId = parseId(req.params.id);
    const viewerId = parseId(req.query.viewerId, 1);

    if (!userId) {
      const error = new Error("A valid profile id is required.");
      error.status = 400;
      throw error;
    }

    res.json(getProfile(userId, viewerId));
  } catch (error) {
    next(error);
  }
});

app.post("/api/users", (req, res, next) => {
  try {
    const name = requireBodyText(req.body.name, "Name", 48);
    const handle = requireBodyText(req.body.handle, "Handle", 24);
    const bio = requireBodyText(req.body.bio, "Bio", 180);
    const city = requireBodyText(req.body.city, "City", 48);
    const niche = requireBodyText(req.body.niche, "Vibe", 48);

    res.status(201).json({
      user: createUser({ name, handle, bio, city, niche }),
    });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/users/:id", (req, res, next) => {
  try {
    const userId = parseId(req.params.id);
    const viewerId = parseId(req.query.viewerId) ?? parseId(req.body?.viewerId);

    if (!userId || !viewerId) {
      const error = new Error("A valid profile id and viewer id are required.");
      error.status = 400;
      throw error;
    }

    res.json(deleteUser(userId, viewerId));
  } catch (error) {
    next(error);
  }
});

app.post("/api/posts", (req, res, next) => {
  try {
    const viewerId = parseId(req.body.viewerId);
    const content = requireBodyText(req.body.content, "Content", 280);
    const mood = requireBodyText(req.body.mood, "Mood", 32);
    const location = requireBodyText(req.body.location, "Location", 48);

    if (!viewerId) {
      const error = new Error("A valid viewer id is required.");
      error.status = 400;
      throw error;
    }

    res.status(201).json({ post: createPost(viewerId, { content, mood, location }) });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/posts/:id", (req, res, next) => {
  try {
    const postId = parseId(req.params.id);
    const viewerId = parseId(req.query.viewerId) ?? parseId(req.body?.viewerId);

    if (!postId || !viewerId) {
      const error = new Error("A valid post id and viewer id are required.");
      error.status = 400;
      throw error;
    }

    res.json(deletePost(postId, viewerId));
  } catch (error) {
    next(error);
  }
});

app.post("/api/posts/:id/like", (req, res, next) => {
  try {
    const postId = parseId(req.params.id);
    const viewerId = parseId(req.body.viewerId);

    if (!postId || !viewerId) {
      const error = new Error("A valid post id and viewer id are required.");
      error.status = 400;
      throw error;
    }

    res.json(toggleLike(postId, viewerId));
  } catch (error) {
    next(error);
  }
});

app.post("/api/posts/:id/comments", (req, res, next) => {
  try {
    const postId = parseId(req.params.id);
    const viewerId = parseId(req.body.viewerId);
    const body = requireBodyText(req.body.body, "Comment", 180);

    if (!postId || !viewerId) {
      const error = new Error("A valid post id and viewer id are required.");
      error.status = 400;
      throw error;
    }

    res.status(201).json({ post: createComment(postId, viewerId, body) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/users/:id/follow", (req, res, next) => {
  try {
    const targetId = parseId(req.params.id);
    const viewerId = parseId(req.body.viewerId);

    if (!targetId || !viewerId) {
      const error = new Error("A valid profile id and viewer id are required.");
      error.status = 400;
      throw error;
    }

    res.json(toggleFollow(viewerId, targetId));
  } catch (error) {
    next(error);
  }
});

app.use((_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.use((error, _req, res, _next) => {
  const status = error.status || 500;
  res.status(status).json({
    error: error.message || "Unexpected server error.",
  });
});

app.listen(PORT, () => {
  console.log(`ECHOO is listening on http://localhost:${PORT}`);
});

const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

const dataDirectory = __dirname;
const databasePath = path.join(dataDirectory, "nocturne.db");

const ACCENT_PRESETS = ["#1d9bf0", "#536471", "#8b98a5", "#38444d", "#5b7083", "#3b82f6"];

const NEWS_ITEMS = [
  {
    id: 1,
    category: "Lifestyle",
    title: "Slow-morning content is fully back and nobody is mad about it",
    meta: "18.6K posts",
  },
  {
    id: 2,
    category: "Pop Culture",
    title: "People are rating their group chat lore like it is cinema now",
    meta: "42.3K posts",
  },
  {
    id: 3,
    category: "Design",
    title: "Clean dark UI is still carrying the whole timeline visually",
    meta: "9.4K posts",
  },
];

const TREND_ITEMS = [
  {
    id: 1,
    label: "Trending in India",
    topic: "#MainCharacterMode",
    meta: "21.8K echoes",
  },
  {
    id: 2,
    label: "Tech",
    topic: "Alt account energy",
    meta: "8,942 echoes",
  },
  {
    id: 3,
    label: "Culture",
    topic: "Soft launch season",
    meta: "12.1K echoes",
  },
];

fs.mkdirSync(dataDirectory, { recursive: true });

const db = new Database(databasePath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const STARTER_USERS = [
  {
    handle: "ayla.monroe",
    name: "Ayla Monroe",
    bio: "Main account for soft takes, room glow, and lowkey iconic details.",
    city: "Kolkata",
    niche: "Soft-core storyteller",
  },
  {
    handle: "rohan.vale",
    name: "Rohan Vale",
    bio: "Chronically online about spaces, lighting, and good design choices.",
    city: "Mumbai",
    niche: "Design yapper",
  },
  {
    handle: "mira.sen",
    name: "Mira Sen",
    bio: "Posting photo moodboards like rent is due.",
    city: "Delhi",
    niche: "Mood archivist",
  },
  {
    handle: "kian.ds",
    name: "Kian D'Souza",
    bio: "If a cafe has elite lighting, I am already there.",
    city: "Goa",
    niche: "Cafe scout",
  },
  {
    handle: "tara.iyer",
    name: "Tara Iyer",
    bio: "Living for quiet routines and very curated chaos.",
    city: "Bengaluru",
    niche: "Routine romantic",
  },
];

const STARTER_POST_UPDATES = [
  {
    id: 1,
    userId: 1,
    content:
      "That one corner in my room finally stopped looking random and started giving main feed energy. A lamp really can carry an entire setup.",
    mood: "Soft launch",
    location: "Kolkata",
  },
  {
    id: 2,
    userId: 2,
    content:
      "Saw a concrete staircase hit golden light and I'm not being dramatic when I say the architecture ate.",
    mood: "Locked in",
    location: "Mumbai",
  },
  {
    id: 3,
    userId: 3,
    content:
      "Trying to photograph silence is wild because somehow the result is always curtains, soft shadows, and one open window.",
    mood: "Lowkey poetic",
    location: "Delhi",
  },
  {
    id: 4,
    userId: 4,
    content:
      "This cafe had cardamom coffee, clean plates, and zero bad lighting. Respectfully, that is a triple threat.",
    mood: "Cafe core",
    location: "Goa",
  },
  {
    id: 5,
    userId: 5,
    content:
      "My weekend plan is literally one playlist, a slow breakfast, and not touching chaos before noon. Boundaries but make them cute.",
    mood: "Soft reset",
    location: "Bengaluru",
  },
  {
    id: 6,
    userId: 1,
    content:
      "Apps are better when they feel like a good conversation and not a neon supermarket. Just saying.",
    mood: "Too real",
    location: "ECHOO",
  },
];

function timestampOffset({ days = 0, hours = 0, minutes = 0 }) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(date.getHours() - hours);
  date.setMinutes(date.getMinutes() - minutes);
  return date.toISOString();
}

function getInitials(name) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function normalizeHandle(handle) {
  return handle
    .trim()
    .replace(/^@+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, "_")
    .replace(/_+/g, "_")
    .replace(/\.+/g, ".")
    .replace(/^[_\.]+|[_\.]+$/g, "");
}

function accentForIndex(index) {
  return ACCENT_PRESETS[(Math.max(index, 1) - 1) % ACCENT_PRESETS.length];
}

function countUsers() {
  return db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
}

function getFallbackViewerId() {
  const row = db.prepare("SELECT id FROM users ORDER BY id ASC LIMIT 1").get();
  return row?.id ?? null;
}

function getViewerId(viewerId) {
  const safeViewerId = Number.isInteger(viewerId) ? viewerId : getFallbackViewerId();

  if (!safeViewerId) {
    const error = new Error("No accounts are available.");
    error.status = 404;
    throw error;
  }

  return safeViewerId;
}

function mapUser(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    handle: row.handle,
    bio: row.bio,
    city: row.city,
    accent: accentForIndex(row.id),
    niche: row.niche,
    initials: getInitials(row.name),
    stats: {
      posts: row.posts_count ?? 0,
      followers: row.followers_count ?? 0,
      following: row.following_count ?? 0,
      appreciations: row.likes_received ?? 0,
    },
    isFollowing: Boolean(row.is_following),
  };
}

function getUserWithStats(userId, viewerId) {
  const row = db
    .prepare(
      `
      SELECT
        u.*,
        COALESCE(post_counts.posts_count, 0) AS posts_count,
        COALESCE(follower_counts.followers_count, 0) AS followers_count,
        COALESCE(following_counts.following_count, 0) AS following_count,
        COALESCE(like_counts.likes_received, 0) AS likes_received,
        CASE WHEN viewer_follows.follower_id IS NULL THEN 0 ELSE 1 END AS is_following
      FROM users u
      LEFT JOIN (
        SELECT user_id, COUNT(*) AS posts_count
        FROM posts
        GROUP BY user_id
      ) post_counts ON post_counts.user_id = u.id
      LEFT JOIN (
        SELECT following_id, COUNT(*) AS followers_count
        FROM follows
        GROUP BY following_id
      ) follower_counts ON follower_counts.following_id = u.id
      LEFT JOIN (
        SELECT follower_id, COUNT(*) AS following_count
        FROM follows
        GROUP BY follower_id
      ) following_counts ON following_counts.follower_id = u.id
      LEFT JOIN (
        SELECT p.user_id, COUNT(*) AS likes_received
        FROM likes l
        JOIN posts p ON p.id = l.post_id
        GROUP BY p.user_id
      ) like_counts ON like_counts.user_id = u.id
      LEFT JOIN follows viewer_follows
        ON viewer_follows.following_id = u.id
       AND viewer_follows.follower_id = @viewerId
      WHERE u.id = @userId
      `
    )
    .get({ userId, viewerId });

  if (!row) {
    const error = new Error("Profile not found.");
    error.status = 404;
    throw error;
  }

  return mapUser(row);
}

function listUsers(viewerId) {
  return db
    .prepare(
      `
      SELECT
        u.*,
        COALESCE(post_counts.posts_count, 0) AS posts_count,
        COALESCE(follower_counts.followers_count, 0) AS followers_count,
        COALESCE(following_counts.following_count, 0) AS following_count,
        COALESCE(like_counts.likes_received, 0) AS likes_received,
        CASE WHEN viewer_follows.follower_id IS NULL THEN 0 ELSE 1 END AS is_following
      FROM users u
      LEFT JOIN (
        SELECT user_id, COUNT(*) AS posts_count
        FROM posts
        GROUP BY user_id
      ) post_counts ON post_counts.user_id = u.id
      LEFT JOIN (
        SELECT following_id, COUNT(*) AS followers_count
        FROM follows
        GROUP BY following_id
      ) follower_counts ON follower_counts.following_id = u.id
      LEFT JOIN (
        SELECT follower_id, COUNT(*) AS following_count
        FROM follows
        GROUP BY follower_id
      ) following_counts ON following_counts.follower_id = u.id
      LEFT JOIN (
        SELECT p.user_id, COUNT(*) AS likes_received
        FROM likes l
        JOIN posts p ON p.id = l.post_id
        GROUP BY p.user_id
      ) like_counts ON like_counts.user_id = u.id
      LEFT JOIN follows viewer_follows
        ON viewer_follows.following_id = u.id
       AND viewer_follows.follower_id = ?
      ORDER BY followers_count DESC, likes_received DESC, u.name ASC
      `
    )
    .all(viewerId)
    .map(mapUser);
}

function listPosts(viewerId, userId = null) {
  const rows = db
    .prepare(
      `
      SELECT
        p.id,
        p.user_id,
        p.content,
        p.mood,
        p.location,
        p.created_at,
        u.name AS author_name,
        u.handle AS author_handle,
        u.bio AS author_bio,
        u.city AS author_city,
        u.niche AS author_niche,
        COALESCE(like_counts.like_count, 0) AS like_count,
        COALESCE(comment_counts.comment_count, 0) AS comment_count,
        CASE WHEN viewer_likes.user_id IS NULL THEN 0 ELSE 1 END AS liked_by_viewer
      FROM posts p
      JOIN users u ON u.id = p.user_id
      LEFT JOIN (
        SELECT post_id, COUNT(*) AS like_count
        FROM likes
        GROUP BY post_id
      ) like_counts ON like_counts.post_id = p.id
      LEFT JOIN (
        SELECT post_id, COUNT(*) AS comment_count
        FROM comments
        GROUP BY post_id
      ) comment_counts ON comment_counts.post_id = p.id
      LEFT JOIN likes viewer_likes
        ON viewer_likes.post_id = p.id
       AND viewer_likes.user_id = @viewerId
      WHERE (@userId IS NULL OR p.user_id = @userId)
      ORDER BY datetime(p.created_at) DESC, p.id DESC
      `
    )
    .all({ viewerId, userId });

  if (rows.length === 0) {
    return [];
  }

  const postIds = rows.map((row) => row.id);
  const placeholders = postIds.map(() => "?").join(", ");
  const commentRows = db
    .prepare(
      `
      SELECT
        c.id,
        c.post_id,
        c.body,
        c.created_at,
        u.id AS author_id,
        u.name AS author_name,
        u.handle AS author_handle
      FROM comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.post_id IN (${placeholders})
      ORDER BY datetime(c.created_at) ASC, c.id ASC
      `
    )
    .all(...postIds);

  const commentsByPost = new Map();

  for (const comment of commentRows) {
    if (!commentsByPost.has(comment.post_id)) {
      commentsByPost.set(comment.post_id, []);
    }

    commentsByPost.get(comment.post_id).push({
      id: comment.id,
      body: comment.body,
      createdAt: comment.created_at,
      author: {
        id: comment.author_id,
        name: comment.author_name,
        handle: comment.author_handle,
        accent: accentForIndex(comment.author_id),
        initials: getInitials(comment.author_name),
      },
    });
  }

  return rows.map((row) => ({
    id: row.id,
    content: row.content,
    mood: row.mood,
    location: row.location,
    createdAt: row.created_at,
    likeCount: row.like_count,
    commentCount: row.comment_count,
    likedByViewer: Boolean(row.liked_by_viewer),
    ownedByViewer: row.user_id === viewerId,
    author: {
      id: row.user_id,
      name: row.author_name,
      handle: row.author_handle,
      bio: row.author_bio,
      city: row.author_city,
      accent: accentForIndex(row.user_id),
      niche: row.author_niche,
      initials: getInitials(row.author_name),
    },
    comments: commentsByPost.get(row.id) ?? [],
  }));
}

function getPostById(postId, viewerId) {
  return listPosts(viewerId).find((post) => post.id === postId) ?? null;
}

function seedDatabase() {
  const users = STARTER_USERS.map((user, index) => ({
    ...user,
    accent: ACCENT_PRESETS[index % ACCENT_PRESETS.length],
  }));

  const insertUser = db.prepare(
    `
    INSERT INTO users (name, handle, bio, city, accent, niche, created_at)
    VALUES (@name, @handle, @bio, @city, @accent, @niche, @created_at)
    `
  );

  users.forEach((user, index) => {
    insertUser.run({
      ...user,
      created_at: timestampOffset({ days: 20 - index * 3 }),
    });
  });

  const posts = [
    {
      user_id: 1,
      content:
        "That one corner in my room finally stopped looking random and started giving main feed energy. A lamp really can carry an entire setup.",
      mood: "Soft launch",
      location: "Kolkata",
      created_at: timestampOffset({ hours: 2 }),
    },
    {
      user_id: 2,
      content:
        "Saw a concrete staircase hit golden light and I'm not being dramatic when I say the architecture ate.",
      mood: "Locked in",
      location: "Mumbai",
      created_at: timestampOffset({ hours: 5 }),
    },
    {
      user_id: 3,
      content:
        "Trying to photograph silence is wild because somehow the result is always curtains, soft shadows, and one open window.",
      mood: "Lowkey poetic",
      location: "Delhi",
      created_at: timestampOffset({ hours: 8 }),
    },
    {
      user_id: 4,
      content:
        "This cafe had cardamom coffee, clean plates, and zero bad lighting. Respectfully, that is a triple threat.",
      mood: "Cafe core",
      location: "Goa",
      created_at: timestampOffset({ days: 1, hours: 1 }),
    },
    {
      user_id: 5,
      content:
        "My weekend plan is literally one playlist, a slow breakfast, and not touching chaos before noon. Boundaries but make them cute.",
      mood: "Soft reset",
      location: "Bengaluru",
      created_at: timestampOffset({ days: 1, hours: 6 }),
    },
    {
      user_id: 1,
      content:
        "Apps are better when they feel like a good conversation and not a neon supermarket. Just saying.",
      mood: "Too real",
      location: "ECHOO",
      created_at: timestampOffset({ days: 2, hours: 3 }),
    },
  ];

  const insertPost = db.prepare(
    `
    INSERT INTO posts (user_id, content, mood, location, created_at)
    VALUES (@user_id, @content, @mood, @location, @created_at)
    `
  );

  posts.forEach((post) => insertPost.run(post));

  const comments = [
    {
      post_id: 1,
      user_id: 3,
      body: "A good lamp really is the final boss of cozy rooms.",
      created_at: timestampOffset({ hours: 1, minutes: 15 }),
    },
    {
      post_id: 1,
      user_id: 5,
      body: "No because this setup would absolutely fix my mood too.",
      created_at: timestampOffset({ hours: 1 }),
    },
    {
      post_id: 2,
      user_id: 1,
      body: "Not dramatic at all. The staircase definitely understood the assignment.",
      created_at: timestampOffset({ hours: 4 }),
    },
    {
      post_id: 3,
      user_id: 4,
      body: "Open windows do so much emotional heavy lifting in photos.",
      created_at: timestampOffset({ hours: 6 }),
    },
    {
      post_id: 5,
      user_id: 2,
      body: "Boundaries but make them cute is absolutely going in my notes app.",
      created_at: timestampOffset({ days: 1, hours: 4 }),
    },
  ];

  const insertComment = db.prepare(
    `
    INSERT INTO comments (post_id, user_id, body, created_at)
    VALUES (@post_id, @user_id, @body, @created_at)
    `
  );

  comments.forEach((comment) => insertComment.run(comment));

  const likes = [
    [2, 1],
    [3, 1],
    [4, 1],
    [5, 1],
    [1, 2],
    [3, 2],
    [1, 3],
    [5, 3],
    [2, 4],
    [3, 4],
    [1, 5],
    [4, 5],
    [2, 6],
    [5, 6],
  ];

  const insertLike = db.prepare(
    `
    INSERT INTO likes (user_id, post_id, created_at)
    VALUES (?, ?, ?)
    `
  );

  likes.forEach(([userId, postId], index) => {
    insertLike.run(userId, postId, timestampOffset({ days: 2, minutes: index * 7 }));
  });

  const follows = [
    [1, 2],
    [1, 3],
    [2, 1],
    [2, 5],
    [3, 1],
    [3, 4],
    [4, 1],
    [4, 2],
    [5, 1],
    [5, 3],
  ];

  const insertFollow = db.prepare(
    `
    INSERT INTO follows (follower_id, following_id, created_at)
    VALUES (?, ?, ?)
    `
  );

  follows.forEach(([followerId, followingId], index) => {
    insertFollow.run(followerId, followingId, timestampOffset({ days: 10, hours: index }));
  });
}

function syncStarterContent() {
  const updateUser = db.prepare(
    `
    UPDATE users
    SET name = @name,
        bio = @bio,
        city = @city,
        niche = @niche
    WHERE handle = @handle
    `
  );

  STARTER_USERS.forEach((user) => updateUser.run(user));

  const updatePost = db.prepare(
    `
    UPDATE posts
    SET content = @content,
        mood = @mood,
        location = @location
    WHERE id = @id AND user_id = @userId
    `
  );

  STARTER_POST_UPDATES.forEach((post) => updatePost.run(post));
}

function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      handle TEXT NOT NULL UNIQUE,
      bio TEXT NOT NULL,
      city TEXT NOT NULL,
      accent TEXT NOT NULL,
      niche TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      mood TEXT NOT NULL,
      location TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS likes (
      user_id INTEGER NOT NULL,
      post_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, post_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS follows (
      follower_id INTEGER NOT NULL,
      following_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (follower_id, following_id),
      CHECK (follower_id <> following_id),
      FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  if (countUsers() === 0) {
    seedDatabase();
  }

  syncStarterContent();
}

function getDashboard(viewerId) {
  const safeViewerId = getViewerId(viewerId);
  const viewer = getUserWithStats(safeViewerId, safeViewerId);
  const members = listUsers(safeViewerId);
  const feed = listPosts(safeViewerId);
  const spotlight = members.find((member) => member.id !== safeViewerId) ?? viewer;
  const suggestions = members.filter((member) => member.id !== safeViewerId).slice(0, 3);

  return {
    brand: {
      name: "ECHOO",
      tagline: "Where the group chat energy hits the timeline.",
    },
    viewer,
    members,
    spotlight,
    suggestions,
    news: NEWS_ITEMS,
    trends: TREND_ITEMS,
    feed,
  };
}

function getProfile(userId, viewerId) {
  const safeViewerId = getViewerId(viewerId);
  return {
    profile: getUserWithStats(userId, safeViewerId),
    posts: listPosts(safeViewerId, userId),
  };
}

function createUser({ name, handle, bio, city, niche }) {
  const normalizedHandle = normalizeHandle(handle);

  if (!normalizedHandle) {
    const error = new Error("Handle needs at least one valid character.");
    error.status = 400;
    throw error;
  }

  const exists = db.prepare("SELECT id FROM users WHERE handle = ?").get(normalizedHandle);

  if (exists) {
    const error = new Error("That handle is already taken.");
    error.status = 409;
    throw error;
  }

  const nextAccent = accentForIndex(countUsers() + 1);
  const result = db
    .prepare(
      `
      INSERT INTO users (name, handle, bio, city, accent, niche, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      `
    )
    .run(name, normalizedHandle, bio, city, nextAccent, niche, new Date().toISOString());

  return getUserWithStats(result.lastInsertRowid, result.lastInsertRowid);
}

function deleteUser(userId, viewerId) {
  const safeViewerId = getViewerId(viewerId);
  getUserWithStats(userId, safeViewerId);

  if (countUsers() <= 1) {
    const error = new Error("You need at least one account to keep ECHOO live.");
    error.status = 400;
    throw error;
  }

  db.prepare("DELETE FROM users WHERE id = ?").run(userId);

  const nextViewerId = safeViewerId === userId ? getFallbackViewerId() : safeViewerId;

  return {
    deleted: true,
    deletedUserId: userId,
    nextViewerId,
  };
}

function createPost(viewerId, { content, mood, location }) {
  const safeViewerId = getViewerId(viewerId);
  getUserWithStats(safeViewerId, safeViewerId);

  const result = db
    .prepare(
      `
      INSERT INTO posts (user_id, content, mood, location, created_at)
      VALUES (?, ?, ?, ?, ?)
      `
    )
    .run(safeViewerId, content, mood, location, new Date().toISOString());

  return getPostById(result.lastInsertRowid, safeViewerId);
}

function deletePost(postId, viewerId) {
  const safeViewerId = getViewerId(viewerId);
  const post = db.prepare("SELECT id, user_id FROM posts WHERE id = ?").get(postId);

  if (!post) {
    const error = new Error("Post not found.");
    error.status = 404;
    throw error;
  }

  if (post.user_id !== safeViewerId) {
    const error = new Error("You can only delete posts from the active account.");
    error.status = 403;
    throw error;
  }

  db.prepare("DELETE FROM posts WHERE id = ?").run(postId);

  return {
    deleted: true,
    deletedPostId: postId,
  };
}

function toggleLike(postId, viewerId) {
  const safeViewerId = getViewerId(viewerId);

  const postExists = db.prepare("SELECT id FROM posts WHERE id = ?").get(postId);

  if (!postExists) {
    const error = new Error("Post not found.");
    error.status = 404;
    throw error;
  }

  const existing = db
    .prepare("SELECT 1 FROM likes WHERE user_id = ? AND post_id = ?")
    .get(safeViewerId, postId);

  if (existing) {
    db.prepare("DELETE FROM likes WHERE user_id = ? AND post_id = ?").run(safeViewerId, postId);
  } else {
    db.prepare("INSERT INTO likes (user_id, post_id, created_at) VALUES (?, ?, ?)")
      .run(safeViewerId, postId, new Date().toISOString());
  }

  return {
    liked: !existing,
    post: getPostById(postId, safeViewerId),
  };
}

function createComment(postId, viewerId, body) {
  const safeViewerId = getViewerId(viewerId);

  const postExists = db.prepare("SELECT id FROM posts WHERE id = ?").get(postId);

  if (!postExists) {
    const error = new Error("Post not found.");
    error.status = 404;
    throw error;
  }

  db.prepare(
    `
    INSERT INTO comments (post_id, user_id, body, created_at)
    VALUES (?, ?, ?, ?)
    `
  ).run(postId, safeViewerId, body, new Date().toISOString());

  return getPostById(postId, safeViewerId);
}

function toggleFollow(viewerId, targetId) {
  const safeViewerId = getViewerId(viewerId);

  if (safeViewerId === targetId) {
    const error = new Error("You cannot follow yourself.");
    error.status = 400;
    throw error;
  }

  getUserWithStats(safeViewerId, safeViewerId);
  getUserWithStats(targetId, safeViewerId);

  const existing = db
    .prepare("SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?")
    .get(safeViewerId, targetId);

  if (existing) {
    db.prepare("DELETE FROM follows WHERE follower_id = ? AND following_id = ?").run(safeViewerId, targetId);
  } else {
    db.prepare(
      `
      INSERT INTO follows (follower_id, following_id, created_at)
      VALUES (?, ?, ?)
      `
    ).run(safeViewerId, targetId, new Date().toISOString());
  }

  return {
    following: !existing,
    profile: getUserWithStats(targetId, safeViewerId),
    viewer: getUserWithStats(safeViewerId, safeViewerId),
  };
}

module.exports = {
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
};

const state = {
  viewerId: 1,
  viewer: null,
  members: [],
  suggestions: [],
  news: [],
  trends: [],
  brand: null,
  feed: [],
  feedMode: "forYou",
  searchQuery: "",
  activeProfileId: 1,
  activeProfile: null,
  activeProfilePosts: [],
};

const elements = {
  appShell: document.querySelector(".app-shell"),
  brandName: document.querySelector("#brandName"),
  brandTag: document.querySelector("#brandTag"),
  viewerSelect: document.querySelector("#viewerSelect"),
  viewerStatus: document.querySelector("#viewerStatus"),
  memberList: document.querySelector("#memberList"),
  composerPanel: document.querySelector("#composerPanel"),
  composerAvatar: document.querySelector("#composerAvatar"),
  composerForm: document.querySelector("#composerForm"),
  composerMood: document.querySelector("#composerMood"),
  composerLocation: document.querySelector("#composerLocation"),
  composerContent: document.querySelector("#composerContent"),
  charCount: document.querySelector("#charCount"),
  feedSummary: document.querySelector("#feedSummary"),
  feedList: document.querySelector("#feedList"),
  newsList: document.querySelector("#newsList"),
  trendList: document.querySelector("#trendList"),
  profileCard: document.querySelector("#profileCard"),
  accountLab: document.querySelector("#accountLab"),
  accountForm: document.querySelector("#accountForm"),
  accountName: document.querySelector("#accountName"),
  accountHandle: document.querySelector("#accountHandle"),
  accountCity: document.querySelector("#accountCity"),
  accountNiche: document.querySelector("#accountNiche"),
  accountBio: document.querySelector("#accountBio"),
  searchInput: document.querySelector("#searchInput"),
  toast: document.querySelector("#toast"),
  tabButtons: Array.from(document.querySelectorAll(".tab-button")),
};

const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
let toastTimer;

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return map[character];
  });
}

function formatMultiline(text) {
  return escapeHtml(text).replace(/\n/g, "<br />");
}

function timeAgo(dateString) {
  const now = new Date();
  const then = new Date(dateString);
  const differenceInSeconds = Math.round((then.getTime() - now.getTime()) / 1000);
  const ranges = [
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
  ];

  for (const [label, seconds] of ranges) {
    if (Math.abs(differenceInSeconds) >= seconds || label === "minute") {
      return relativeTime.format(Math.round(differenceInSeconds / seconds), label);
    }
  }

  return "just now";
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    let message = "Something went wrong.";

    try {
      const data = await response.json();
      message = data.error || message;
    } catch (_error) {
      // Ignore.
    }

    throw new Error(message);
  }

  return response.json();
}

function showToast(message) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => {
    elements.toast.classList.remove("is-visible");
  }, 2400);
}

function setLoading(isLoading) {
  elements.appShell.classList.toggle("loading-wash", isLoading);
}

function isFollowingAuthor(authorId) {
  return state.members.some((member) => member.id === authorId && member.isFollowing);
}

function matchesSearch(text) {
  return text.toLowerCase().includes(state.searchQuery);
}

function filteredFeed() {
  const baseFeed =
    state.feedMode === "following"
      ? state.feed.filter((post) => post.author.id === state.viewerId || isFollowingAuthor(post.author.id))
      : state.feed;

  if (!state.searchQuery) {
    return baseFeed;
  }

  return baseFeed.filter((post) => {
    const joined = [
      post.content,
      post.mood,
      post.location,
      post.author.name,
      post.author.handle,
      post.author.niche,
      ...post.comments.map((comment) => comment.body),
    ]
      .join(" ")
      .toLowerCase();

    return joined.includes(state.searchQuery);
  });
}

function filteredMembers() {
  const members = state.members.filter((member) => member.id !== state.viewerId);

  if (!state.searchQuery) {
    return members.slice(0, 5);
  }

  return members
    .filter((member) =>
      [member.name, member.handle, member.city, member.niche].some((value) => matchesSearch(value))
    )
    .slice(0, 5);
}

function filteredInfo(list, keys) {
  if (!state.searchQuery) {
    return list;
  }

  return list.filter((item) => keys.some((key) => matchesSearch(item[key])));
}

function updateCharCount() {
  elements.charCount.textContent = `${elements.composerContent.value.length} / 280`;
}

function renderBrand() {
  if (!state.brand) {
    return;
  }

  elements.brandName.textContent = state.brand.name;
  elements.brandTag.textContent = state.brand.tagline;
}

function renderViewer() {
  elements.viewerSelect.innerHTML = state.members
    .map(
      (member) => `
        <option value="${member.id}" ${member.id === state.viewerId ? "selected" : ""}>
          ${escapeHtml(member.name)} (@${escapeHtml(member.handle)})
        </option>
      `
    )
    .join("");

  if (!state.viewer) {
    return;
  }

  elements.viewerStatus.textContent = `${state.viewer.name} - @${state.viewer.handle} - ${state.viewer.stats.followers} followers`;
  elements.composerAvatar.style.setProperty("--avatar-accent", state.viewer.accent);
  elements.composerAvatar.textContent = state.viewer.initials;
}

function renderTabState() {
  elements.tabButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.feedMode === state.feedMode);
  });

  document.querySelectorAll('.nav-item[data-feed-mode]').forEach((button) => {
    button.classList.toggle("is-active", button.dataset.feedMode === state.feedMode);
  });
}

function renderMembers() {
  const members = filteredMembers();

  if (members.length === 0) {
    elements.memberList.innerHTML = `
      <div class="empty-state">
        <p class="empty-copy">No matches. Your search is being extra.</p>
      </div>
    `;
    return;
  }

  elements.memberList.innerHTML = members
    .map(
      (member) => `
        <article class="member-card">
          <button
            class="ghost-button"
            type="button"
            data-action="open-profile"
            data-profile-id="${member.id}"
            aria-label="Open ${escapeHtml(member.name)} profile"
          >
            <span class="avatar avatar-md" style="--avatar-accent: ${member.accent};">${escapeHtml(member.initials)}</span>
          </button>
          <div class="member-meta">
            <strong class="member-name">${escapeHtml(member.name)}</strong>
            <span class="member-handle">@${escapeHtml(member.handle)}</span>
            <span class="member-extra">${escapeHtml(member.niche)}</span>
          </div>
          <button class="mini-button" type="button" data-action="follow" data-profile-id="${member.id}">
            ${member.isFollowing ? "Following" : "Follow"}
          </button>
        </article>
      `
    )
    .join("");
}

function renderFeedSummary() {
  const visibleFeed = filteredFeed();
  const likeTotal = visibleFeed.reduce((total, post) => total + post.likeCount, 0);
  const commentTotal = visibleFeed.reduce((total, post) => total + post.commentCount, 0);
  const label = state.feedMode === "following" ? "Following feed is live" : "For you is serving";
  const subcopy =
    state.searchQuery.length > 0
      ? `Filtered by "${escapeHtml(state.searchQuery)}"`
      : "Scroll the tea, switch alts, keep it moving.";

  elements.feedSummary.innerHTML = `
    <div>
      <p class="feed-title">${label}</p>
      <p class="feed-subcopy">${subcopy}</p>
    </div>
    <div class="feed-stat-row">
      <span class="feed-chip">${visibleFeed.length} posts</span>
      <span class="feed-chip">${commentTotal} replies</span>
      <span class="feed-chip">${likeTotal} likes</span>
    </div>
  `;
}

function renderFeed() {
  const feed = filteredFeed();

  if (feed.length === 0) {
    elements.feedList.innerHTML = `
      <div class="post-card">
        <div class="post-body">
          <div class="empty-state">
            <p class="feed-title">Nothing matched that scroll.</p>
            <p class="empty-copy">Try switching tabs or searching something less specific.</p>
          </div>
        </div>
      </div>
    `;
    return;
  }

  elements.feedList.innerHTML = feed
    .map((post) => {
      const commentsMarkup =
        post.comments.length > 0
          ? `
            <div class="comment-list">
              ${post.comments
                .map(
                  (comment) => `
                    <article class="comment-item">
                      <div class="avatar avatar-sm" style="--avatar-accent: ${comment.author.accent};">
                        ${escapeHtml(comment.author.initials)}
                      </div>
                      <div class="comment-body">
                        <span class="comment-meta">
                          <strong>${escapeHtml(comment.author.name)}</strong> @${escapeHtml(comment.author.handle)} - ${timeAgo(comment.createdAt)}
                        </span>
                        <p class="comment-copy">${formatMultiline(comment.body)}</p>
                      </div>
                    </article>
                  `
                )
                .join("")}
            </div>
          `
          : "";

      return `
        <article class="post-card">
          <div class="avatar avatar-lg" style="--avatar-accent: ${post.author.accent};">${escapeHtml(post.author.initials)}</div>
          <div class="post-body">
            <div class="post-top">
              <div class="post-author">
                <div class="post-header-row">
                  <strong>${escapeHtml(post.author.name)}</strong>
                  <span class="post-meta">@${escapeHtml(post.author.handle)} - ${timeAgo(post.createdAt)}</span>
                </div>
                <div class="post-meta">${escapeHtml(post.location)} - ${escapeHtml(post.author.niche)}</div>
              </div>
              <div class="post-header-row">
                <span class="pill">${escapeHtml(post.mood)}</span>
                ${
                  post.ownedByViewer
                    ? `
                      <button class="ghost-button post-delete" type="button" data-action="delete-post" data-post-id="${post.id}">
                        Delete
                      </button>
                    `
                    : ""
                }
              </div>
            </div>

            <p class="post-copy">${formatMultiline(post.content)}</p>

            <div class="post-actions">
              <div>
                <button
                  class="engagement-button ${post.likedByViewer ? "is-active" : ""}"
                  type="button"
                  data-action="like"
                  data-post-id="${post.id}"
                >
                  ${post.likedByViewer ? "Liked" : "Like"} ${post.likeCount}
                </button>
                <button
                  class="engagement-button"
                  type="button"
                  data-action="focus-comment"
                  data-post-id="${post.id}"
                >
                  Reply ${post.commentCount}
                </button>
              </div>
              <button class="ghost-button" type="button" data-action="open-profile" data-profile-id="${post.author.id}">
                View profile
              </button>
            </div>

            ${commentsMarkup}

            <form class="comment-form" data-post-id="${post.id}">
              <input class="dark-field" name="comment" maxlength="180" placeholder="Drop a reply..." required />
              <button class="secondary-button" type="submit">Reply</button>
            </form>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderInfoLists() {
  const news = filteredInfo(state.news, ["category", "title", "meta"]);
  const trends = filteredInfo(state.trends, ["label", "topic", "meta"]);

  elements.newsList.innerHTML =
    news.length > 0
      ? news
          .map(
            (item) => `
              <article class="info-item">
                <span class="info-label">${escapeHtml(item.category)}</span>
                <span class="info-title">${escapeHtml(item.title)}</span>
                <span class="info-meta">${escapeHtml(item.meta)}</span>
              </article>
            `
          )
          .join("")
      : `<div class="empty-state"><p class="empty-copy">Search is hiding the news right now.</p></div>`;

  elements.trendList.innerHTML =
    trends.length > 0
      ? trends
          .map(
            (item) => `
              <article class="info-item">
                <span class="info-label">${escapeHtml(item.label)}</span>
                <span class="info-title">${escapeHtml(item.topic)}</span>
                <span class="info-meta">${escapeHtml(item.meta)}</span>
              </article>
            `
          )
          .join("")
      : `<div class="empty-state"><p class="empty-copy">Nothing is trending for that search.</p></div>`;
}

function renderProfile() {
  if (!state.activeProfile) {
    elements.profileCard.innerHTML = `
      <div class="empty-state">
        <p class="feed-title">Profile loading...</p>
      </div>
    `;
    return;
  }

  const profile = state.activeProfile;
  const previewPosts =
    state.activeProfilePosts.length > 0
      ? state.activeProfilePosts
          .slice(0, 3)
          .map(
            (post) => `
              <article class="profile-preview-post">
                <span class="pill">${escapeHtml(post.mood)}</span>
                <p>${formatMultiline(post.content)}</p>
              </article>
            `
          )
          .join("")
      : `<div class="empty-state"><p class="empty-copy">No posts yet from this account.</p></div>`;

  elements.profileCard.innerHTML = `
    <div class="card-head">
      <div>
        <p class="section-kicker">Profile</p>
        <h2>${escapeHtml(profile.name)}</h2>
      </div>
    </div>
    <div class="profile-top">
      <div class="avatar avatar-lg" style="--avatar-accent: ${profile.accent};">${escapeHtml(profile.initials)}</div>
      <div>
        <p class="profile-name">${escapeHtml(profile.name)}</p>
        <p class="profile-meta">@${escapeHtml(profile.handle)} - ${escapeHtml(profile.city)}</p>
      </div>
    </div>
    <p class="profile-copy">${escapeHtml(profile.bio)}</p>
    <p class="profile-meta">${escapeHtml(profile.niche)}</p>

    <div class="profile-actions">
      ${
        profile.id !== state.viewerId
          ? `
            <button class="secondary-button" type="button" data-action="follow" data-profile-id="${profile.id}">
              ${profile.isFollowing ? "Following" : "Follow"}
            </button>
          `
          : `<span class="pill">Active alt</span>`
      }
      ${
        state.members.length > 1
          ? `
            <button class="danger-button" type="button" data-action="delete-account" data-profile-id="${profile.id}">
              Delete account
            </button>
          `
          : ""
      }
    </div>

    <div class="profile-stat-row">
      <div class="profile-stat">
        <strong>${profile.stats.posts}</strong>
        <span>Posts</span>
      </div>
      <div class="profile-stat">
        <strong>${profile.stats.followers}</strong>
        <span>Followers</span>
      </div>
      <div class="profile-stat">
        <strong>${profile.stats.following}</strong>
        <span>Following</span>
      </div>
      <div class="profile-stat">
        <strong>${profile.stats.appreciations}</strong>
        <span>Likes</span>
      </div>
    </div>

    <div class="profile-posts">${previewPosts}</div>
  `;
}

function renderAll() {
  renderBrand();
  renderViewer();
  renderTabState();
  renderMembers();
  renderFeedSummary();
  renderFeed();
  renderInfoLists();
  renderProfile();
}

async function loadProfile(profileId, shouldRender = true) {
  const data = await request(`/api/users/${profileId}/profile?viewerId=${state.viewerId}`);
  state.activeProfileId = profileId;
  state.activeProfile = data.profile;
  state.activeProfilePosts = data.posts;

  if (shouldRender) {
    renderProfile();
    renderMembers();
  }
}

async function loadBoot({ preserveProfile = true } = {}) {
  setLoading(true);

  try {
    const data = await request(`/api/boot?viewerId=${state.viewerId}`);
    state.brand = data.brand;
    state.viewer = data.viewer;
    state.viewerId = data.viewer.id;
    state.members = data.members;
    state.suggestions = data.suggestions;
    state.news = data.news;
    state.trends = data.trends;
    state.feed = data.feed;

    const nextProfileId =
      preserveProfile && state.members.some((member) => member.id === state.activeProfileId)
        ? state.activeProfileId
        : state.viewerId;

    await loadProfile(nextProfileId, false);
    renderAll();
  } catch (error) {
    showToast(error.message);
  } finally {
    setLoading(false);
  }
}

async function handlePostSubmit(event) {
  event.preventDefault();
  const payload = {
    viewerId: state.viewerId,
    mood: elements.composerMood.value,
    location: elements.composerLocation.value.trim(),
    content: elements.composerContent.value.trim(),
  };

  if (!payload.content) {
    showToast("Type something before you post.");
    return;
  }

  setLoading(true);

  try {
    await request("/api/posts", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    elements.composerForm.reset();
    elements.composerMood.value = "Locked in";
    elements.composerLocation.value = "ECHOO";
    updateCharCount();
    await loadBoot();
    showToast("Posted.");
  } catch (error) {
    showToast(error.message);
  } finally {
    setLoading(false);
  }
}

async function handleCommentSubmit(form) {
  const input = form.querySelector('input[name="comment"]');
  const body = input.value.trim();

  if (!body) {
    showToast("Reply cannot be empty.");
    return;
  }

  setLoading(true);

  try {
    await request(`/api/posts/${form.dataset.postId}/comments`, {
      method: "POST",
      body: JSON.stringify({ viewerId: state.viewerId, body }),
    });
    input.value = "";
    await loadBoot();
    showToast("Reply sent.");
  } catch (error) {
    showToast(error.message);
  } finally {
    setLoading(false);
  }
}

async function handleLike(postId) {
  setLoading(true);

  try {
    await request(`/api/posts/${postId}/like`, {
      method: "POST",
      body: JSON.stringify({ viewerId: state.viewerId }),
    });
    await loadBoot();
  } catch (error) {
    showToast(error.message);
  } finally {
    setLoading(false);
  }
}

async function handleFollow(profileId) {
  setLoading(true);

  try {
    await request(`/api/users/${profileId}/follow`, {
      method: "POST",
      body: JSON.stringify({ viewerId: state.viewerId }),
    });
    await loadBoot();
    showToast("Follow list updated.");
  } catch (error) {
    showToast(error.message);
  } finally {
    setLoading(false);
  }
}

async function handleDeletePost(postId) {
  const confirmed = window.confirm("Delete this post?");

  if (!confirmed) {
    return;
  }

  setLoading(true);

  try {
    await request(`/api/posts/${postId}?viewerId=${state.viewerId}`, {
      method: "DELETE",
    });
    await loadBoot();
    showToast("Post deleted.");
  } catch (error) {
    showToast(error.message);
  } finally {
    setLoading(false);
  }
}

async function handleAccountSubmit(event) {
  event.preventDefault();
  const payload = {
    name: elements.accountName.value.trim(),
    handle: elements.accountHandle.value.trim(),
    city: elements.accountCity.value.trim(),
    niche: elements.accountNiche.value.trim(),
    bio: elements.accountBio.value.trim(),
  };

  if (Object.values(payload).some((value) => !value)) {
    showToast("Fill in every field first.");
    return;
  }

  setLoading(true);

  try {
    const data = await request("/api/users", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    state.viewerId = data.user.id;
    state.activeProfileId = data.user.id;
    elements.accountForm.reset();
    await loadBoot({ preserveProfile: false });
    showToast("New account added.");
  } catch (error) {
    showToast(error.message);
  } finally {
    setLoading(false);
  }
}

async function handleDeleteAccount(profileId) {
  const target = state.members.find((member) => member.id === profileId);
  const confirmed = window.confirm(
    `Delete ${target?.name || "this account"} and all of their posts?`
  );

  if (!confirmed) {
    return;
  }

  setLoading(true);

  try {
    const data = await request(`/api/users/${profileId}?viewerId=${state.viewerId}`, {
      method: "DELETE",
    });
    state.viewerId = data.nextViewerId;
    state.activeProfileId = data.nextViewerId;
    await loadBoot({ preserveProfile: false });
    showToast("Account deleted.");
  } catch (error) {
    showToast(error.message);
  } finally {
    setLoading(false);
  }
}

function setFeedMode(mode) {
  state.feedMode = mode;
  renderTabState();
  renderFeedSummary();
  renderFeed();
}

document.addEventListener("change", async (event) => {
  if (event.target === elements.viewerSelect) {
    state.viewerId = Number.parseInt(event.target.value, 10);
    state.activeProfileId = state.viewerId;
    await loadBoot({ preserveProfile: false });
  }
});

document.addEventListener("input", (event) => {
  if (event.target === elements.composerContent) {
    updateCharCount();
  }

  if (event.target === elements.searchInput) {
    state.searchQuery = event.target.value.trim().toLowerCase();
    renderMembers();
    renderFeedSummary();
    renderFeed();
    renderInfoLists();
  }
});

document.addEventListener("click", async (event) => {
  const trigger = event.target.closest("[data-action]");

  if (!trigger) {
    return;
  }

  const action = trigger.dataset.action;

  if (action === "set-feed-mode") {
    setFeedMode(trigger.dataset.feedMode || "forYou");
    return;
  }

  if (action === "open-profile") {
    const profileId = Number.parseInt(trigger.dataset.profileId, 10);

    if (profileId) {
      setLoading(true);
      try {
        await loadProfile(profileId);
      } catch (error) {
        showToast(error.message);
      } finally {
        setLoading(false);
      }
    }

    return;
  }

  if (action === "open-my-profile") {
    setLoading(true);
    try {
      await loadProfile(state.viewerId);
    } catch (error) {
      showToast(error.message);
    } finally {
      setLoading(false);
    }
    return;
  }

  if (action === "follow") {
    const profileId = Number.parseInt(trigger.dataset.profileId, 10);
    if (profileId) {
      await handleFollow(profileId);
    }
    return;
  }

  if (action === "like") {
    const postId = Number.parseInt(trigger.dataset.postId, 10);
    if (postId) {
      await handleLike(postId);
    }
    return;
  }

  if (action === "delete-post") {
    const postId = Number.parseInt(trigger.dataset.postId, 10);
    if (postId) {
      await handleDeletePost(postId);
    }
    return;
  }

  if (action === "delete-account") {
    const profileId = Number.parseInt(trigger.dataset.profileId, 10);
    if (profileId) {
      await handleDeleteAccount(profileId);
    }
    return;
  }

  if (action === "focus-comment") {
    const postId = Number.parseInt(trigger.dataset.postId, 10);
    const input = document.querySelector(`form[data-post-id="${postId}"] input[name="comment"]`);
    input?.focus();
    return;
  }

  if (action === "jump-composer") {
    elements.composerPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    elements.composerContent.focus();
    return;
  }

  if (action === "open-account-lab") {
    elements.accountLab.scrollIntoView({ behavior: "smooth", block: "start" });
    elements.accountName.focus();
    return;
  }

  if (action === "scroll-top") {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
});

document.addEventListener("submit", async (event) => {
  if (event.target === elements.composerForm) {
    await handlePostSubmit(event);
    return;
  }

  if (event.target === elements.accountForm) {
    await handleAccountSubmit(event);
    return;
  }

  if (event.target.matches(".comment-form")) {
    event.preventDefault();
    await handleCommentSubmit(event.target);
  }
});

updateCharCount();
loadBoot();

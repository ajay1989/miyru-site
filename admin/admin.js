// Miyru admin panel. Every read and action goes through callable functions that check the
// `admin` custom claim; this page holds no data access of its own.
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js";
import { firebaseConfig, functionsRegion } from "./config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const functions = getFunctions(app, functionsRegion);
const call = (name, data) => httpsCallable(functions, name)(data ?? {}).then((result) => result.data);

const $ = (id) => document.getElementById(id);
const TITLES = {
  overview: "Overview",
  verifications: "Selfie reviews",
  reports: "Reports",
  photos: "Flagged photos",
  messages: "Messages",
  feedback: "Deletion feedback",
  users: "Users",
};

const state = { tab: "overview", rows: [], hasMore: false, busy: false };

// MARK: - Helpers

/** Builds an element. Text always goes in as text, never as HTML. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

const when = (millis) => (millis ? new Date(millis).toLocaleString() : "—");
const img = (src, alt, cls = "thumb") => (src ? el("img", { src, alt, class: cls, loading: "lazy" }) : el("div", { class: `${cls} empty` }, "No image"));

function showError(error) {
  $("error").textContent = error ? (error.message ?? String(error)) : "";
}

function personLine(person) {
  if (!person || !person.exists) return el("span", { class: "muted" }, "Deleted account");
  const bits = [person.age, person.gender, person.country].filter(Boolean).join(" · ");
  return el("div", { class: "person" },
    img(person.avatar, "", "avatar"),
    el("div", {},
      el("strong", {}, person.username ?? "—", " "),
      el("span", { class: "muted" }, person.handle ? `@${person.handle}` : person.uid),
      el("div", { class: "muted small" }, bits),
      el("div", { class: "tags" },
        person.verified && el("span", { class: "tag ok" }, "Verified"),
        person.underReview && el("span", { class: "tag warn" }, "Out of battles"),
        person.banned && el("span", { class: "tag bad" }, "Banned"),
        person.hidden && el("span", { class: "tag" }, "Paused"),
        person.isSample && el("span", { class: "tag" }, "Review sample"),
      ),
    ),
  );
}

/** Runs an action, then removes the row or reloads, keeping the page usable on failure. */
async function act(button, work, after) {
  if (state.busy) return;
  state.busy = true;
  button.disabled = true;
  showError(null);
  try {
    await work();
    await after();
  } catch (error) {
    showError(error);
    button.disabled = false;
  } finally {
    state.busy = false;
  }
}

const removeRow = (id) => async () => {
  state.rows = state.rows.filter((row) => row.id !== id);
  render();
  refreshCounts();
};

function confirmButton(label, cls, question, work, after) {
  const button = el("button", { type: "button", class: cls }, label);
  button.addEventListener("click", () => {
    if (question && !window.confirm(question)) return;
    act(button, work, after);
  });
  return button;
}

// MARK: - Views

function overviewView(data) {
  const tile = (label, value, hint) =>
    el("div", { class: "tile" }, el("div", { class: "tile-value" }, value ?? 0), el("div", { class: "tile-label" }, label), hint && el("div", { class: "muted small" }, hint));
  const u = data.users;
  const q = data.queues;
  return el("div", {},
    el("h2", {}, "Users"),
    el("div", { class: "tiles" },
      tile("Registered", u.total),
      tile("Profile complete", u.complete),
      tile("Verified", u.verified),
      tile("New this week", u.newThisWeek),
      tile("Premium", u.premium),
      tile("Paused", u.paused),
      tile("Banned", u.banned),
      tile("Deleted (with feedback)", data.deletionFeedback),
    ),
    el("h2", {}, "Waiting for you"),
    el("div", { class: "tiles" },
      tile("Selfie reviews", q.pendingSelfies),
      tile("Open reports", q.openReports),
      tile("Flagged photos", q.openPhotos),
      tile("New messages", q.newMessages),
    ),
  );
}

const ROW_VIEWS = {
  verifications: (row) => el("article", { class: "card" },
    el("div", { class: "card-head" }, personLine(row.person), el("span", { class: "muted small" }, `Asked ${when(row.createdAt)}`)),
    el("p", { class: "muted small" }, `Automatic result: ${row.outcome ?? "unknown"}. Selfie deleted ${when(row.expiresAt)} if not decided.`),
    el("div", { class: "compare" },
      el("figure", {}, img(row.selfie, "Selfie frame", "photo"), el("figcaption", {}, "Selfie")),
      ...row.photos.map((src, index) => el("figure", {}, img(src, `Profile photo ${index + 1}`, "photo"), el("figcaption", {}, `Photo ${index + 1}`))),
    ),
    el("div", { class: "actions" },
      confirmButton("Approve: same person", "primary", null, () => call("adminDecideVerification", { uid: row.id, decision: "approve" }), removeRow(row.id)),
      confirmButton("Reject", "danger", "Reject this selfie? The user is told to try again.", () => call("adminDecideVerification", { uid: row.id, decision: "reject" }), removeRow(row.id)),
    ),
  ),

  reports: (row) => el("article", { class: "card" },
    el("div", { class: "card-head" }, personLine(row.reported), el("span", { class: "muted small" }, when(row.createdAt))),
    el("p", {}, el("strong", {}, row.reason ?? "No reason"), row.note ? ` — ${row.note}` : ""),
    el("p", { class: "muted small" }, `Reporter: ${row.reporterUid ?? "—"} · weight ${row.weight ?? 1}`),
    row.reported?.exists && el("div", { class: "actions" },
      confirmButton("Clear: back in battles", "primary", null, () => call("adminModerate", { uid: row.reported.uid, action: "clear" }), load),
      confirmButton("Ban", "danger", `Ban @${row.reported.handle ?? row.reported.uid}? They leave battles and can't sign in to play.`, () => call("adminModerate", { uid: row.reported.uid, action: "ban" }), load),
    ),
  ),

  photos: (row) => el("article", { class: "card" },
    el("div", { class: "card-head" }, personLine(row.person), el("span", { class: "muted small" }, when(row.createdAt))),
    el("div", { class: "compare" }, img(row.photo, "Flagged photo", "photo")),
    el("p", { class: "muted small" }, `Flagged for: ${row.reasons.join(", ") || "—"}`),
    el("div", { class: "actions" },
      confirmButton("Keep", "primary", null, () => call("adminResolvePhoto", { id: row.id, action: "keep" }), removeRow(row.id)),
      confirmButton("Remove photo", "danger", "Remove this photo from the profile?", () => call("adminResolvePhoto", { id: row.id, action: "remove" }), removeRow(row.id)),
    ),
  ),

  messages: (row) => el("article", { class: `card ${row.status === "new" ? "is-new" : ""}` },
    el("div", { class: "card-head" },
      el("div", {},
        el("strong", {}, row.name ?? (row.handle ? `@${row.handle}` : "Website visitor")),
        " ",
        row.email && el("a", { href: `mailto:${row.email}?subject=${encodeURIComponent("Re: your message to Miyru")}` }, row.email),
        el("div", { class: "muted small" }, [row.source === "app" ? "From the app" : "From the website", row.appVersion].filter(Boolean).join(" · ")),
      ),
      el("span", { class: "muted small" }, when(row.createdAt)),
    ),
    el("p", { class: "message" }, row.message),
    el("div", { class: "actions" },
      el("span", { class: `tag ${row.status === "done" ? "ok" : ""}` }, row.status),
      row.status !== "read" && confirmButton("Mark read", "ghost", null, () => call("adminUpdateMessage", { id: row.id, status: "read" }), () => setStatus(row, "read")),
      row.status !== "done" && confirmButton("Done", "primary", null, () => call("adminUpdateMessage", { id: row.id, status: "done" }), () => setStatus(row, "done")),
    ),
  ),

  feedback: (row) => el("article", { class: "card" },
    el("div", { class: "card-head" }, el("strong", {}, row.reason ?? "No reason"), el("span", { class: "muted small" }, when(row.createdAt))),
    row.note && el("p", { class: "message" }, row.note),
    el("p", { class: "muted small" },
      [row.accountAgeDays !== null && `${row.accountAgeDays} days old`, row.totalBattles !== null && `${row.totalBattles} battles`, row.auraLevel].filter(Boolean).join(" · ")),
  ),

  users: (row) => el("article", { class: "card" },
    el("div", { class: "card-head" }, personLine(row), el("span", { class: "muted small" }, `Joined ${when(row.createdAt)}`)),
    userActions(row, load),
  ),
};

function userActions(person, after) {
  if (!person.exists) return null;
  return el("div", { class: "actions" },
    person.underReview && !person.banned && confirmButton("Clear: back in battles", "primary", null, () => call("adminModerate", { uid: person.uid, action: "clear" }), after),
    person.banned
      ? confirmButton("Unban", "primary", `Unban @${person.handle ?? person.uid}?`, () => call("adminModerate", { uid: person.uid, action: "unban" }), after)
      : confirmButton("Ban", "danger", `Ban @${person.handle ?? person.uid}?`, () => call("adminModerate", { uid: person.uid, action: "ban" }), after),
  );
}

async function setStatus(row, status) {
  row.status = status;
  render();
  refreshCounts();
}

function searchBox() {
  const input = el("input", { type: "search", placeholder: "Handle or user id", "aria-label": "Find a user" });
  const result = el("div", {});
  const find = async () => {
    showError(null);
    result.replaceChildren(el("p", { class: "muted" }, "Searching…"));
    try {
      const { user } = await call("adminFindUser", { query: input.value });
      if (!user) {
        result.replaceChildren(el("p", { class: "muted" }, "No user found."));
        return;
      }
      result.replaceChildren(el("article", { class: "card highlight" },
        el("div", { class: "card-head" }, personLine(user), el("span", { class: "muted small" }, `Joined ${when(user.createdAt)}`)),
        el("p", { class: "muted small" }, `Reports against: ${user.reportsAgainst} · reports made: ${user.reportsMade}`),
        user.bio && el("p", {}, user.bio),
        userActions(user, find),
      ));
    } catch (error) {
      result.replaceChildren();
      showError(error);
    }
  };
  const form = el("form", { class: "search", onsubmit: (event) => { event.preventDefault(); find(); } },
    input, el("button", { type: "submit", class: "primary" }, "Find"));
  return el("div", {}, form, result);
}

// MARK: - Loading

function render() {
  const view = $("view");
  $("title").textContent = TITLES[state.tab];
  if (state.tab === "overview") return;
  const builder = ROW_VIEWS[state.tab];
  const rows = state.rows.map(builder);
  const top = state.tab === "users" ? searchBox() : null;
  view.replaceChildren(...[top, rows.length ? null : el("p", { class: "muted empty-state" }, "Nothing here."), ...rows].filter(Boolean));
  $("more").hidden = !state.hasMore;
}

async function refreshCounts() {
  try {
    const data = await call("adminOverview");
    for (const node of document.querySelectorAll("[data-count]")) {
      const value = data.queues[node.dataset.count] ?? 0;
      node.textContent = value > 0 ? value : "";
    }
    return data;
  } catch (error) {
    showError(error);
    return null;
  }
}

async function load() {
  showError(null);
  $("more").hidden = true;
  $("view").replaceChildren(el("p", { class: "muted" }, "Loading…"));
  try {
    if (state.tab === "overview") {
      const data = await refreshCounts();
      $("view").replaceChildren(data ? overviewView(data) : "");
      $("title").textContent = TITLES.overview;
      return;
    }
    const page = await call("adminList", { list: state.tab });
    state.rows = page.rows;
    state.hasMore = page.hasMore;
    render();
    refreshCounts();
  } catch (error) {
    $("view").replaceChildren();
    showError(error);
  }
}

async function loadMore() {
  const last = state.rows.at(-1);
  if (!last) return;
  try {
    const page = await call("adminList", { list: state.tab, before: last.createdAt });
    state.rows.push(...page.rows);
    state.hasMore = page.hasMore;
    render();
  } catch (error) {
    showError(error);
  }
}

// MARK: - Shell

for (const button of document.querySelectorAll("[data-tab]")) {
  button.addEventListener("click", () => {
    for (const other of document.querySelectorAll("[data-tab]")) other.removeAttribute("aria-current");
    button.setAttribute("aria-current", "page");
    state.tab = button.dataset.tab;
    state.rows = [];
    load();
  });
}
$("refresh").addEventListener("click", load);
$("more").addEventListener("click", loadMore);
$("sign-in").addEventListener("click", async () => {
  $("gate-error").textContent = "";
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    $("gate-error").textContent = error.message;
  }
});
$("sign-out").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  const isAdmin = user ? (await user.getIdTokenResult(true)).claims.admin === true : false;
  $("signed-out").hidden = isAdmin;
  $("app").hidden = !isAdmin;
  $("who").hidden = !user;
  $("who-email").textContent = user?.email ?? "";
  if (user && !isAdmin) {
    $("gate-error").textContent = "This account doesn't have admin access.";
  }
  if (isAdmin) load();
});

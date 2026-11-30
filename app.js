/* SOLLI-GAMES — app.js v10 (solo + multiplayer + Chess Arena page + admin live presence; v10: pixel-art Blue Lock duel, Neon Dash levels, shared round card) */
"use strict";

/* ======= PASTE YOUR SUPABASE KEYS HERE (auth + multiplayer + leaderboard) ======= */
const SUPABASE_URL = "https://ojyohdubyqbzwrfubiza.supabase.co";        // https://xxxx.supabase.co  (NO /rest/v1/ suffix — supabase-js adds it)
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9qeW9oZHVieXFiendyZnViaXphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIxMzQ0NTIsImV4cCI6MjEwNzcxMDQ1Mn0.R89dAAB9FDKnjIGGtoLXm5V73JLA-erXd_WjWsAg4dU";
/* =============================================================================== */

/* ---------- Helpers ---------- */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/* v10: the site also has to work where the browser refuses some things: above all inside a locked-down preview frame
   (a file viewer that shows the page in a "sandbox"), but also in a browser or phone app that is set not to store site data.
   What the site does instead:
   - saving: a value that cannot be stored is kept in memStore until the page is closed, so everything still works for that visit;
   - forms: see "Forms without the browser's own submit" just below;
   - pop-up questions: the Reset button asks twice on the button itself. */
const CAN_SAVE = (() => { try { localStorage.setItem("sgProbe", "1"); localStorage.removeItem("sgProbe"); return true; } catch { return false; } })();
const FRAMED = (() => { try { return window.top !== window.self; } catch { return true; } })();   // the page is shown inside another page
const BOXED = FRAMED && !CAN_SAVE;                                                                 // = inside a locked-down preview frame
const memStore = new Map();
function read(k, fb) { try { const v = memStore.has(k) ? memStore.get(k) : localStorage.getItem(k); return v === null ? fb : JSON.parse(v); } catch { return fb; } }
function write(k, v) { let s; try { s = JSON.stringify(v); localStorage.setItem(k, s); memStore.delete(k); } catch { if (s !== undefined) memStore.set(k, s); } }
function remove(k) { memStore.delete(k); try { localStorage.removeItem(k); } catch {} }
/* Forms without the browser's own submit. A sandboxed frame will not submit a form at all, so the form's "submit" event never fires
   and every Guess / Answer / Sign in button would be dead there. This listener does the browser's part itself, the same way
   everywhere: when a submit button is pressed it checks the fields and then tells the form's own "submit" listeners.
   Enter needs nothing extra: when Enter is pressed in a field, the browser presses the form's submit button, and that lands here.
   So every form on the site must have a submit button (all five do). */
window.addEventListener("click", (e) => {
  const b = e.target instanceof Element ? e.target.closest('button, input[type="submit"]') : null;
  if (e.defaultPrevented || !b || b.type !== "submit" || b.disabled || !b.form) return;
  e.preventDefault();                                           // the browser's own submission is not needed (and not allowed in a sandbox)
  const form = b.form;
  if (!form.noValidate && !form.reportValidity()) return;
  form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
});
// v9: admin unlock flag for this tab. Kept in memory as well, so the site still starts when the browser blocks storage.
let adminUnlocked = false;
try { adminUnlocked = sessionStorage.getItem("sgAdmin") === "1"; } catch {}
function unlockAdmin() { adminUnlocked = true; try { sessionStorage.setItem("sgAdmin", "1"); } catch {} }
function escapeHTML(v) { return String(v ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function rand(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; }
function shuffle(arr) { const r = [...arr]; for (let i = r.length - 1; i > 0; i--) { const j = rand(0, i); [r[i], r[j]] = [r[j], r[i]]; } return r; }
const timers = new Set();
function later(fn, ms) { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; }
function clearTimers() { timers.forEach(clearTimeout); timers.clear(); }
function timeAgo(ts) {
  if (!ts) return "never";
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return Math.floor(s / 60) + " min ago";
  if (s < 86400) return Math.floor(s / 3600) + " h ago";
  return new Date(ts).toLocaleDateString();
}

/* ---------- SI Coin ---------- */
function coin(size = 16) {
  return `<svg class="coin" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="cg${size}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".5" stop-color="#f6b73c"/><stop offset="1" stop-color="#d98e04"/></linearGradient></defs><circle cx="12" cy="12" r="10" fill="url(#cg${size})" stroke="#8a5a00" stroke-width="1.4"/><circle cx="12" cy="12" r="7.4" fill="none" stroke="#8a5a00" stroke-opacity=".45" stroke-width=".8"/><text x="12" y="16.4" text-anchor="middle" font-family="Arial Black,Arial" font-size="11" font-weight="900" fill="#7a4a00">J</text></svg>`;
}

/* ---------- Data ---------- */
const GAMES = [
  {id:"bluelock", title:"Blue Lock: Striker Duel", category:"football", tag:"STRIKER SHOWDOWN", symbol:"⚽", d1:"🔥", d2:"🏆", description:"Pixel-art duel seen from behind your striker: aim, charge and shoot, then dive to save. 6 strikers, Flow State, 5 rounds.", a:"#0d2f55", b:"#0a1428", glow:"rgba(59,130,246,.5)"},
  {id:"chess", title:"Grandmaster Chess", category:"strategy", tag:"FULL-RULES CHESS", symbol:"♞", d1:"♜", d2:"♛", description:"Full-rules chess vs the computer (3 levels) or a friend, plus mate puzzles and your own rating — in the Chess Arena.", a:"#3a2a12", b:"#1a1430", glow:"rgba(250,204,21,.45)"},
  {id:"geometry", title:"Neon Dash: Geometry Rush", category:"arcade", tag:"RHYTHM RUNNER", symbol:"▲", d1:"🎵", d2:"✨", description:"Three fast levels of spikes, pads, rings and ship flights. Hold to jump — one touch and you start again.", a:"#152f55", b:"#422080", glow:"rgba(34,211,238,.45)"},
  {id:"flappy",   title:"Sky Flap",                category:"arcade", tag:"ONE-TAP FLYER", symbol:"🐦", d1:"☁️", d2:"🪽", description:"Tap to flap through neon gates. One touch and it's over.", a:"#0d3a52", b:"#123055", glow:"rgba(103,232,249,.45)"},
  {id:"merge2048",title:"2048 Merge Mania",        category:"puzzle", tag:"TILE MERGE",    symbol:"🔢", d1:"➡️", d2:"💫", description:"Swipe, merge matching tiles and chase the legendary 2048.", a:"#4a3315", b:"#2b1a3e", glow:"rgba(251,191,36,.4)"},
  {id:"mole",     title:"Mole Smash",              category:"arcade", tag:"WHACK-A-MOLE",  symbol:"🔨", d1:"🕳️", d2:"💥", description:"Smash moles, dodge bombs. 30 seconds of chaos.", a:"#1c3a24", b:"#152a1e", glow:"rgba(74,222,128,.4)"},
  {id:"snake",    title:"Serpentix",               category:"arcade", tag:"NEON SNAKE",    symbol:"🐍", d1:"🍏", d2:"⚡", description:"Grow your glowing snake and eat every orb without crashing.", a:"#0d3a2a", b:"#101b30", glow:"rgba(74,222,128,.4)"},
  {id:"simon",    title:"Echo Pulse",              category:"arcade", tag:"MEMORY PATTERN", symbol:"♫", d1:"🎧", d2:"🔊", description:"Watch the glowing, sounding pattern — then repeat it perfectly.", a:"#3a2a0d", b:"#151730", glow:"rgba(251,191,36,.4)"},
  {id:"memory",   title:"Mind Matrix",             category:"puzzle", tag:"MEMORY",        symbol:"◆", d1:"🃏", d2:"✨", description:"Flip tiles and match all eight pairs in as few moves as possible.", a:"#123745", b:"#101b30", glow:"rgba(34,211,238,.35)"},
  {id:"reaction", title:"Reflex Storm",            category:"arcade", tag:"SPEED TEST",    symbol:"⚡", d1:"⏱️", d2:"💨", description:"Wait for green, then strike faster than a blink.", a:"#482047", b:"#21152e", glow:"rgba(244,114,182,.4)"},
  {id:"number",   title:"Cipher Hunt",             category:"puzzle", tag:"NUMBER QUEST",  symbol:"?", d1:"🔍", d2:"❓", description:"Crack the secret code before your seven guesses run out.", a:"#28204e", b:"#15152d", glow:"rgba(167,139,250,.4)"},
  {id:"math",     title:"Math Blaze",              category:"puzzle", tag:"BRAIN TRAINING", symbol:"∑", d1:"➕", d2:"✖️", description:"Ten burning-fast maths challenges. How many can you land?", a:"#193d38", b:"#11262b", glow:"rgba(74,222,128,.35)"},
  {id:"rps",      title:"RPS Showdown",            category:"arcade", tag:"CLASSIC DUEL",  symbol:"✂", d1:"✊", d2:"🔥", description:"Five rounds of rock-paper-scissors mind games vs the machine.", a:"#48301b", b:"#201b27", glow:"rgba(251,191,36,.35)"},
  {id:"tictactoe",title:"Tic Tac Tactics",         category:"puzzle", tag:"STRATEGY",      symbol:"×", d1:"❌", d2:"⭕", description:"Outsmart the CPU (easy/hard) or duel a friend locally.", a:"#29284e", b:"#15172c", glow:"rgba(129,140,248,.35)"},
  {id:"scramble", title:"Word Forge",              category:"puzzle", tag:"WORD GAME",     symbol:"✎", d1:"🔤", d2:"✨", description:"Forge the scrambled letters back into words.", a:"#0d3a3a", b:"#12182b", glow:"rgba(34,211,238,.35)"}
];
const GAME_SYMBOLS = Object.fromEntries(GAMES.map(g => [g.id, g.symbol]));
const MP_GAMES = { ttt:"Tic-Tac-Toe Duel", rps:"RPS Duel", reaction:"Reaction Duel", bluelock:"Penalty Duel" };
const PAGE_LABELS = { home:"Gaming Universe", games:"Solo Arcade", chess:"Chess Arena", multi:"Multiplayer Arena", leaderboard:"Leaderboard", shop:"SI Coin Shop", profile:"Player Profile", settings:"Settings", admin:"Admin Control" };
const ACCENTS = { purple:["#a78bfa","167,139,250"], cyan:["#22d3ee","34,211,238"], pink:["#f472b6","244,114,182"], green:["#4ade80","74,222,128"] };
const CHESS_BOARDS = {
  classic:  { name:"Classic",  light:"#f0d9b5", dark:"#b58863" },
  emerald:  { name:"Emerald",  light:"#eeeed2", dark:"#769656" },
  ocean:    { name:"Ocean",    light:"#dee7f0", dark:"#6b93bd" },
  midnight: { name:"Midnight", light:"#b9b3d9", dark:"#5b4a94" }
};
const AVATAR_EMOJIS = ["🦊","🐼","🐸","🚀","👾","🎮","⚡","🌟"];
const WORDS = ["PLANET","GAMER","NEON","ROCKET","PUZZLE","ARCADE","LEVEL","SCORE","SHIELD","WIZARD","JUNGLE","LASER","NINJA","PIXEL","TURBO","ROBOT","GHOST","DRAGON","COMET","SPARK","CIPHER","ORBIT"];
const SHOP = {
  passes: [
    {id:"double", name:"Golden Multiplier", desc:"Earn 2× SI Coins from every game — forever.", price:500, icon:"🪙"},
    {id:"shield", name:"Cube Guardian",     desc:"Neon Dash: survive the first crash of every attempt.", price:300, icon:"🛡️"},
    {id:"slow",   name:"Time Warp",         desc:"Serpentix: the game speeds up more slowly.", price:300, icon:"⏳"},
    {id:"peek",   name:"Third Eye",         desc:"Mind Matrix: glimpse every tile at round start.", price:250, icon:"👁️"},
    {id:"grandmaster", name:"Grandmaster Vision", desc:"Grandmaster Chess: unlimited engine hints every game.", price:400, icon:"♞"}
  ],
  consumables: [
    {id:"boost", name:"Coin Surge",  desc:"Your next game pays double SI Coins.", price:100, icon:"⚡"},
    {id:"life",  name:"Spare Heart", desc:"Serpentix: one free continue when you crash.", price:150, icon:"❤️"}
  ]
};

/* ---------- Supabase ---------- */
const urlOK = /^https:\/\/[a-z0-9-]+\.supabase\.co/i.test(SUPABASE_URL);
const keyOK = SUPABASE_ANON_KEY.length > 30;
const sb = (urlOK && keyOK && window.supabase) ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const noOnline = SUPABASE_URL !== "PASTE_YOUR_SUPABASE_URL" && !sb;
// v10: the keys are in place but the online library did not load (no internet, or a preview window). Say that, instead of asking for keys.
const libMissing = noOnline && !window.supabase;
const offlineWhy = (what) => BOXED ? `${what} is switched off in this preview window. Open the site in your own browser to use it.`
  : `${what} needs the internet. The online library could not load, so reconnect and reload the page.`;
// v10: say so when nothing can be saved, instead of losing the coins without a word
if (!CAN_SAVE) setTimeout(() => toast(BOXED
  ? `👀 Preview window: coins and scores are kept only until you close it${noOnline ? ", and online play is off" : ""}. Open the file in your own browser for the full site.`
  : "⚠️ This browser is not letting the site save anything. Coins and scores will be kept only until you close this tab.", 7000), 900);
if (noOnline && !BOXED)
  later(() => toast(window.supabase ? "⚠️ Supabase keys look invalid — URL must be https://xxxx.supabase.co and the anon key pasted fully."
    : "You look offline — the online library could not load. Solo games and chess still work."), 900); // v9: do not blame the keys when the CDN is unreachable
// v9: plain words when the online server cannot be reached at all (no internet, or the project URL is wrong / the project is paused)
function onlineErr(error) {
  const m = String(error?.message || error || "");
  return /failed to fetch|networkerror|load failed|fetch failed/i.test(m) ? "the online server can't be reached — check your internet connection" : m;
}

/* ---------- State ---------- */
let user = read("sgUser", null);
let sessionUser = null;
let scores = {};
let settings = Object.assign({ mode:"dark", accent:"purple", compact:false, motion:true, sound:true, board:"classic", legal:true }, read("sgSettings", {}));
let currentPage = "home", currentFilter = "all", searchText = "", currentGame = null, authMode = "signin", gameCleanup = null;
let pmId = null;
let mpTimer = null;
let adminTimer = null;

function activeUser() { return sessionUser || user; }
function scoresKey() { const u = activeUser(); return u?.id ? "sgScores_" + u.id : "sgScores_guest"; }
function loadScores() {
  const base = { played:0, best:{}, history:[], coins:0, passes:[], inv:{ boost:0, life:0 } };
  scores = Object.assign(base, read(scoresKey(), {}));
  scores.inv = Object.assign({ boost:0, life:0 }, scores.inv);
  // v10: Neon Dash used to score the distance run (thousands of points); now it pays per level, 1,400 at most.
  // A personal best from the old rules could never be beaten again, so it is retired the first time v10 loads a profile.
  if (!scores.dash || typeof scores.dash !== "object") { scores.dash = {}; if (scores.best && scores.best.geometry) scores.best.geometry = 0; }
}
function saveScores() { write(scoresKey(), scores); }
loadScores();
function bestScore(id) { return Math.max(0, Number(scores.best[id]) || 0); }
function overallBest() { return Math.max(0, ...Object.values(scores.best || {}).map(Number)); }
function hasPass(id) { return (scores.passes || []).includes(id); }

/* ---------- Sound ---------- */
const Sound = {
  ctx: null,
  play(f = 440, d = .08, type = "square", g = .05) {
    if (!settings.sound) return;
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === "suspended") this.ctx.resume();
      const o = this.ctx.createOscillator(), gn = this.ctx.createGain();
      o.type = type; o.frequency.value = f;
      gn.gain.setValueAtTime(g, this.ctx.currentTime);
      gn.gain.exponentialRampToValueAtTime(.0001, this.ctx.currentTime + d);
      o.connect(gn).connect(this.ctx.destination); o.start(); o.stop(this.ctx.currentTime + d);
    } catch {}
  },
  win() { this.play(523, .09); setTimeout(() => this.play(784, .14), 90); },
  lose() { this.play(196, .25, "sawtooth", .04); }
};

/* ---------- Toast ---------- */
function toast(msg, ms = 3000) {
  const t = document.createElement("div");
  t.className = "toast"; t.textContent = msg;
  $("#toastContainer").appendChild(t);
  setTimeout(() => { t.style.opacity = "0"; setTimeout(() => t.remove(), 250); }, ms);
}

/* ---------- Avatars ---------- */
function paintAvatar(el) {
  if (!el) return;
  const u = activeUser();
  if (u?.avatar) el.innerHTML = `<img class="avatar-img" src="${escapeHTML(u.avatar)}" alt="Profile picture">`;
  else if (u?.emoji) el.textContent = u.emoji;
  else el.textContent = (u?.name || "S").trim().charAt(0).toUpperCase() || "S";
}
function miniAvatarHTML() {
  const u = activeUser();
  if (u?.avatar) return `<img class="avatar-img" src="${escapeHTML(u.avatar)}" alt="">`;
  if (u?.emoji) return escapeHTML(u.emoji);
  return escapeHTML((u?.name || "S").charAt(0).toUpperCase());
}
 $("#uploadAvatarBtn").addEventListener("click", () => $("#avatarInput").click());
 $("#avatarInput").addEventListener("change", (e) => {
  const file = e.target.files[0]; e.target.value = "";
  if (!file || !file.type.startsWith("image/")) return toast("Choose an image file.");
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const S = 128, cv = document.createElement("canvas");
      cv.width = cv.height = S;
      const side = Math.min(img.width, img.height);
      cv.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
      const u = activeUser() || { id:"local:guest", name:"Guest Player", email:"" };
      u.avatar = cv.toDataURL("image/jpeg", .85); u.emoji = null;
      if (sessionUser) sessionUser = u; else user = u;
      persistUser(); updateAccountUI(); toast("Profile picture updated");
    };
    img.onerror = () => toast("Could not read that image.");
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});
 $("#removeAvatarBtn").addEventListener("click", () => {
  const u = activeUser(); if (!u || (!u.avatar && !u.emoji)) return toast("Nothing to remove.");
  u.avatar = null; u.emoji = null;
  if (sessionUser) sessionUser = u; else user = u;
  persistUser(); updateAccountUI(); toast("Profile picture removed");
});
function persistUser() { if (!sessionUser && user) write("sgUser", user); }
function buildEmojiRow() {
  const row = $("#emojiRow");
  row.innerHTML = AVATAR_EMOJIS.map(em => `<button class="emoji-btn" type="button" data-emoji="${em}" aria-label="Use ${em}">${em}</button>`).join("");
  row.addEventListener("click", (e) => {
    const b = e.target.closest("[data-emoji]"); if (!b) return;
    const u = activeUser() || { id:"local:guest", name:"Guest Player", email:"" };
    u.emoji = b.dataset.emoji; u.avatar = null;
    if (sessionUser) sessionUser = u; else user = u;
    persistUser(); updateAccountUI(); toast("Avatar updated");
  });
}

/* ---------- Accounts, bans, online sync ---------- */
function registerAccount(u) {
  if (!u?.id) return;
  const reg = read("sgAccounts", {});
  reg[u.id] = { name:u.name, email:u.email || "", provider:u.provider || "demo",
    vip:reg[u.id]?.vip || false, joined:reg[u.id]?.joined || Date.now(), lastLogin:Date.now(), updated:Date.now() };
  write("sgAccounts", reg);
}
function isBanned(u) {
  if (!u) return false;
  const bans = read("sgBans", {});
  return !!(bans[u.id] || (u.email && bans[u.email.toLowerCase()]));
}
function pushOnline() {
  if (!sb || !sessionUser) return;
  lbCache.at = 0; // force fresh leaderboard next render
  sb.from("scores").upsert({
    user_id: sessionUser.id, name: sessionUser.name,
    best: scores.best, coins: scores.coins || 0, total_best: overallBest(),
    updated_at: new Date().toISOString()
  }).then(({ error }) => { if (error) console.warn("Online sync failed:", error.message); });
}
function applySession(session) {
  const u = session.user;
  const candidate = {
    id: u.id,
    name: u.user_metadata?.name || u.user_metadata?.full_name || (u.email || "Player").split("@")[0],
    email: u.email || "",
    avatar: u.user_metadata?.avatar_url || null,
    emoji: null,
    provider: u.app_metadata?.provider || "email"
  };
  if (isBanned(candidate)) { toast("Your account is banned from this arcade."); sb.auth.signOut(); return; }
  sessionUser = candidate; user = null; remove("sgUser");
  registerAccount(sessionUser);
  ensureOnlineProfile();
  loadScores(); updateAccountUI(); closeModal("authModal");
  toast(`Welcome, ${sessionUser.name}!`);
}
if (sb) {
  sb.auth.getSession().then(({ data }) => { if (data.session) applySession(data.session); });
  sb.auth.onAuthStateChange((_e, session) => {
    if (session) { if (sessionUser?.id !== session.user.id) applySession(session); }
    else if (sessionUser) { sessionUser = null; loadScores(); updateAccountUI(); }
  });
}

/* ---------- Live presence (admin "who's online") ---------- */
let guestId;
try { guestId = sessionStorage.getItem("sgPresenceId"); } catch {}
// v9: crypto.randomUUID() only exists on https:// and localhost. On a phone that opens Live Server through the
// computer's address (http://192.168.x.x:5500) it is missing, and this line used to stop the whole script — no games at all.
const newVisitId = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
  : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => ((c === "x" ? Math.random() * 16 : 8 + Math.random() * 4) | 0).toString(16));
if (!guestId) { guestId = "visit-" + newVisitId(); try { sessionStorage.setItem("sgPresenceId", guestId); } catch {} }
function presenceId() { return guestId; }
function presencePayload() {
  const u = activeUser();
  return { id: presenceId(), name: u?.name || "Guest",
    user_id: sessionUser?.id || null, emoji: u?.emoji || null,
    page: currentPage, game: currentGame || (currentPage === "chess" ? "chess" : ""), last_seen: new Date().toISOString() };
}
async function heartbeat() {
  if (!sb) return;
  try { await sb.rpc("visitor_heartbeat", { payload: presencePayload() }); } catch {}
}
function presenceLeave() {
  // Heartbeat expiry handles closed tabs without exposing public DELETE access.
}
window.addEventListener("pageshow", () => heartbeat());
window.addEventListener("pagehide", presenceLeave);
window.addEventListener("beforeunload", presenceLeave);
setInterval(heartbeat, 15000);
heartbeat();
async function ensureOnlineProfile() {
  if (!sb || !sessionUser) return;
  try {
    const { data } = await sb.from("scores").select("user_id").eq("user_id", sessionUser.id).maybeSingle();
    if (!data) await sb.from("scores").insert({ user_id: sessionUser.id, name: sessionUser.name, best: {}, coins: 0, total_best: 0 });
  } catch {}
}

/* ---------- Auth UI ---------- */
function setAuthMode(mode) {
  authMode = mode === "signup" ? "signup" : "signin";
  $$(".auth-tab").forEach(b => {
    const on = b.dataset.authMode === authMode;
    b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on));
  });
  const up = authMode === "signup";
  $("#nameField").classList.toggle("hidden", !up);
  $("#authName").required = up;
  $("#authPassword").autocomplete = up ? "new-password" : "current-password";
  $("#authTitle").innerHTML = up ? 'Create your <span class="gradient-text">player card</span>' : 'Ready to <span class="gradient-text">play?</span>';
  $("#authSubmit").textContent = sb ? (up ? "Create account ↗" : "Sign in ↗") : "Start demo session ↗";
  $("#authError").classList.add("hidden");
}
 $$("[data-auth-mode]").forEach(b => b.addEventListener("click", () => setAuthMode(b.dataset.authMode)));
 $("#passwordEye").addEventListener("click", () => {
  const pw = $("#authPassword"), show = pw.type === "password";
  pw.type = show ? "text" : "password";
  $("#passwordEye").textContent = show ? "🙈" : "👁"; pw.focus();
});
async function googleSignIn() {
  if (!sb && libMissing) return toast(offlineWhy("Google sign-in"), 5000);
  if (!sb) return toast("Google sign-in needs your Supabase keys — paste SUPABASE_URL + SUPABASE_ANON_KEY at the top of app.js, then run via Live Server (http://), not file://.");
  const { error } = await sb.auth.signInWithOAuth({ provider: "google" });
  if (error) toast("Google sign-in failed: " + error.message);
}
 $("#googleBtn").addEventListener("click", googleSignIn);
 $("#googleBtn2").addEventListener("click", googleSignIn);

 $("#authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const err = $("#authError");
  const fail = (m) => { err.textContent = m; err.classList.remove("hidden"); };
  const name = $("#authName").value.trim();
  const email = $("#authEmail").value.trim();
  const pass = $("#authPassword").value;
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email address.");
  if (pass.length < 6) return fail("Password must be at least 6 characters.");
  if (authMode === "signup" && name.length < 2) return fail("Enter a player name (2+ characters).");
  if (sb) {
    const { error } = authMode === "signup"
      ? await sb.auth.signUp({ email, password: pass, options: { data: { name } } })
      : await sb.auth.signInWithPassword({ email, password: pass });
    if (error) return fail(error.message.includes("confirmed") ? "Check your inbox — confirm your email first, then sign in." : onlineErr(error).replace(/^t/, "T"));
    $("#authForm").reset();
    if (authMode === "signup") toast("Account created! Check your inbox if email confirmation is on.");
    return;
  }
  const id = "local:" + email.toLowerCase();
  if (isBanned({ id, email })) return fail("This account is banned from the arcade.");
  user = { id, name: authMode === "signup" ? name : (email.split("@")[0] || "Player").slice(0, 24), email, avatar: user?.avatar || null, emoji: user?.emoji || null, provider: "demo" };
  registerAccount(user);
  persistUser(); loadScores(); updateAccountUI();
  $("#authForm").reset(); closeModal("authModal");
  toast(`Welcome, ${user.name}! (demo mode)`);
});
async function signOut() {
  if (!activeUser()) { toast("You are not signed in."); return; }
  if (mp.code) mpTeardown(true);
  presenceLeave();
  if (sb && sessionUser) await sb.auth.signOut();
  sessionUser = null; user = null; remove("sgUser");
  loadScores(); updateAccountUI(); renderAll();
  toast("Signed out. Guest progress is kept.");
}
 $("#signOutBtn").addEventListener("click", signOut);
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-auth-btn]");
  if (!b) return;
  activeUser() ? signOut() : (openModal("authModal"), setAuthMode("signin"));
});

/* ---------- Modals ---------- */
let lastFocus = null;
function openModal(id) {
  lastFocus = document.activeElement;
  const m = document.getElementById(id); if (!m) return;
  m.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  if (id === "gameModal") document.body.classList.add("game-open");      // v10: the page behind stops animating while you play (see style.css)
  m.querySelector(".modal-close")?.focus();
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (!m || m.classList.contains("hidden")) return;
  m.classList.add("hidden");
  if (!$$(".modal-backdrop:not(.hidden)").length) document.body.style.overflow = "";
  if (id === "gameModal") {
    clearTimers(); stopRunner();
    if (gameCleanup) { gameCleanup(); gameCleanup = null; }
    currentGame = null; $("#gameMount").innerHTML = ""; heartbeat();
    document.body.classList.remove("game-open");
  }
  lastFocus?.focus?.(); lastFocus = null;
}
 $$("[data-close-modal]").forEach(b => b.addEventListener("click", () => closeModal(b.dataset.closeModal)));
 $$(".modal-backdrop").forEach(m => m.addEventListener("click", (e) => { if (e.target === m) closeModal(m.id); }));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $$(".modal-backdrop:not(.hidden)").forEach(m => closeModal(m.id));
});
document.addEventListener("keydown", (e) => { // v9: Tab stays inside the open dialog instead of wandering to the page behind it
  if (e.key !== "Tab") return;
  const open = $$(".modal-backdrop:not(.hidden)");
  if (!open.length) return;
  const modal = open[open.length - 1];
  const items = [...modal.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
    .filter(el => el.type !== "hidden" && el.getClientRects().length);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (!modal.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

/* ---------- Admin ---------- */
let adminBuf = "";
document.addEventListener("keydown", (e) => {
  if (e.key.length !== 1) return;
  adminBuf = (adminBuf + e.key).slice(-6);
  if (adminBuf === "/admin") {
    adminBuf = "";
    // v10: "/" jumps to the search box, so the letters "admi" used to land in it and the games list stayed filtered down to nothing
    // after signing in as admin. Take them out again, and do not type the last letter anywhere.
    e.preventDefault();
    const box = $("#searchInput"), typed = /\/?admi$/i.exec(box.value);
    if (typed) { box.value = box.value.slice(0, typed.index); box.dispatchEvent(new Event("input")); }
    if (adminUnlocked) goPage("admin");
    else { $("#adminPass").value = ""; $("#adminError").classList.add("hidden"); openModal("adminModal"); }
  }
});
async function hashPass(pw) {
  try {
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("sg::" + pw));
      return "sha256:" + [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
    }
  } catch {}
  let h = 5381; const s = "sg::" + pw;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return "djb2:" + h.toString(16);
}
// v10: new built-in admin password. Only its two hashes are kept here, so the password itself cannot be read in this file.
// (hashPass() gives "sha256:…" on https and localhost, and "djb2:…" on a plain-http address, so both forms are listed.)
const ADMIN_DEFAULT_HASH = { sha256: "sha256:95eb09644220e064579419fafeddaf47326f16217634d4fae760ccc701e5c4d3", djb2: "djb2:ac5637ac" };
// Once per device: forget any admin password saved by an older version, so the new built-in one applies everywhere.
// A password set afterwards in Admin Control is kept, as before.
if (read("sgAdminPassSet", 0) !== 10) { remove("sgAdminPassHash"); remove("sgAdminPass"); write("sgAdminPassSet", 10); }
 $("#adminForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const typed = await hashPass($("#adminPass").value);
  const ok = typed === (read("sgAdminPassHash", null) || ADMIN_DEFAULT_HASH[typed.split(":")[0]]);
  if (ok) {
    unlockAdmin();
    $("#adminNavBtn").classList.remove("hidden");
    closeModal("adminModal"); goPage("admin"); toast("Admin panel unlocked ⛨");
  } else { $("#adminError").textContent = "Wrong password."; $("#adminError").classList.remove("hidden"); }
});
 $("#adSavePass").addEventListener("click", async () => {
  const v = $("#adNewPass").value.trim();
  if (v.length < 4) return toast("Use at least 4 characters.");
  write("sgAdminPassHash", await hashPass(v)); remove("sgAdminPass");
  $("#adNewPass").value = ""; toast("Admin password updated");
});
function targetScores(id) { return read("sgScores_" + id, {}) || {}; }
function renderAdmin() {
  const reg = read("sgAccounts", {});
  const bans = read("sgBans", {});
  const rows = Object.entries(reg).map(([id, a]) => {
    const s = targetScores(id);
    return { id, ...a, coins: s.coins || 0, played: s.played || 0, best: Math.max(0, ...Object.values(s.best || {}).map(Number)) };
  }).sort((a, b) => b.best - a.best);
  $("#adAccounts").textContent = rows.length;
  $("#adCoins").textContent = rows.reduce((t, r) => t + r.coins, 0).toLocaleString();
  $("#adRounds").textContent = rows.reduce((t, r) => t + r.played, 0);
  $("#adBanned").textContent = Object.keys(bans).length;
  $("#adminRows").innerHTML = rows.length ? rows.map(r => {
    const banned = !!(bans[r.id] || bans[r.email?.toLowerCase?.()]);
    return `<tr data-pid="${r.id}">
      <td><div class="player-cell"><span class="mini-avatar">${escapeHTML((r.name || "?").charAt(0).toUpperCase())}</span>
        <span><strong>${escapeHTML(r.name)}</strong><br><small style="color:var(--muted)">${escapeHTML(r.email || "no email")} · ${escapeHTML(r.provider)}</small></span></div></td>
      <td>${coin(14)} ${r.coins.toLocaleString()} · ${r.played} rounds · best ${r.best.toLocaleString()}</td>
      <td>${banned ? '<span class="status-pill pill-danger">BANNED</span> ' : ""}${r.vip ? '<span class="owned-pill">VIP</span>' : ""}</td>
      <td><button class="btn btn-small btn-primary" data-manage="${r.id}">Manage ▸</button></td></tr>`;
  }).join("") : `<tr><td colspan="4"><div class="empty-state">No accounts yet — sign-ins appear here.</div></td></tr>`;
}
function secondsAgo(iso) {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return s < 60 ? s + "s ago" : Math.floor(s / 60) + " min ago";
}
async function renderLiveUsers() {
  const rowsEl = $("#liveRows"), noteEl = $("#liveNote");
  if (!rowsEl) return;
  if (!sb) {
    $("#adOnline").textContent = "—";
    noteEl.textContent = "Live tracking needs Supabase: paste your keys in app.js and run supabase-setup.sql (see README). Demo accounts below still work on this device.";
    rowsEl.innerHTML = `<tr><td colspan="4"><div class="empty-state">No live data in demo mode.</div></td></tr>`;
    return;
  }
  try {
    const { data: permitted, error: permissionError } = await sb.rpc("is_site_admin");
    if (permissionError || !permitted) throw new Error("Admin authorisation required");
    const since = new Date(Date.now() - 90 * 1000).toISOString();
    const { data, error } = await sb.from("presence").select("*").gte("last_seen", since).order("last_seen", { ascending: false });
    if (error) throw error;
    sb.from("presence").delete().lt("last_seen", new Date(Date.now() - 10 * 60 * 1000).toISOString()).then(() => {}); // tidy stale rows
    const list = data || [];
    $("#adOnline").textContent = list.length;
    noteEl.textContent = `Live — refreshes every 8 seconds. ${list.length} visitor${list.length === 1 ? "" : "s"} online now (signed-in + guests).`;
    rowsEl.innerHTML = list.length ? list.map(p => {
      const g = GAMES.find(x => x.id === p.game);
      const me = p.id === presenceId();
      return `<tr class="${me ? "me-row" : ""}">
        <td><div class="player-cell"><span class="live-dot"></span><span class="mini-avatar">${p.emoji ? escapeHTML(p.emoji) : escapeHTML((p.name || "?").charAt(0).toUpperCase())}</span>
          <span><strong>${escapeHTML(p.name || "Guest")}</strong>${me ? ' <span class="status-pill">YOU</span>' : ""}<br><small style="color:var(--muted)">${p.user_id ? "Signed in" : "Guest"}</small></span></div></td>
        <td>${escapeHTML(PAGE_LABELS[p.page] || p.page || "—")}</td>
        <td>${g ? escapeHTML(g.title) : "—"}</td>
        <td>${secondsAgo(p.last_seen)}</td></tr>`;
    }).join("") : `<tr><td colspan="4"><div class="empty-state">Nobody online right now — open the site in another tab or device to test.</div></td></tr>`;
  } catch (err) {
    noteEl.textContent = "Live view requires Supabase sign-in with an authorised admin account. See SETUP.md; also check the SQL is installed.";
    rowsEl.innerHTML = `<tr><td colspan="4"><div class="empty-state">Live data unavailable.</div></td></tr>`;
  }
}
async function renderGlobalPlayers() {
  const rowsEl = $("#globalRows"), noteEl = $("#globalNote");
  if (!rowsEl) return;
  if (!sb) { noteEl.textContent = "Global player list needs Supabase (see README)."; rowsEl.innerHTML = `<tr><td colspan="5"><div class="empty-state">Demo mode — no global data.</div></td></tr>`; return; }
  try {
    const { data, error } = await sb.from("scores").select("name,coins,total_best,updated_at").order("total_best", { ascending: false }).limit(50);
    if (error) throw error;
    noteEl.textContent = "Every signed-in player whose scores synced to Supabase, ranked by best score.";
    rowsEl.innerHTML = (data && data.length) ? data.map((p, i) =>
      `<tr><td class="rank-tag">#${i + 1}</td><td><div class="player-cell"><span class="mini-avatar">${escapeHTML((p.name || "?").charAt(0).toUpperCase())}</span><strong>${escapeHTML(p.name || "Player")}</strong></div></td>
       <td>${coin(14)} ${(p.coins || 0).toLocaleString()}</td><td><strong>${(p.total_best || 0).toLocaleString()}</strong></td>
       <td>${p.updated_at ? timeAgo(new Date(p.updated_at).getTime()) : "—"}</td></tr>`).join("")
      : `<tr><td colspan="5"><div class="empty-state">No synced players yet — sign in and finish a game.</div></td></tr>`;
  } catch {
    noteEl.textContent = "Could not load global players — run supabase-setup.sql.";
    rowsEl.innerHTML = `<tr><td colspan="5"><div class="empty-state">Global data unavailable.</div></td></tr>`;
  }
}
function openPlayerModal(id) {
  pmId = id;
  const reg = read("sgAccounts", {}), acc = reg[id] || {};
  const bans = read("sgBans", {});
  const s = targetScores(id);
  const banned = !!(bans[id] || bans[acc.email?.toLowerCase?.()]);
  $("#pmAvatar").textContent = (acc.name || "?").charAt(0).toUpperCase();
  $("#pmName").textContent = acc.name || "Unknown";
  $("#pmMeta").textContent = `${acc.email || "no email"} · ${acc.provider || "demo"} · joined ${acc.joined ? new Date(acc.joined).toLocaleDateString() : "unknown"}`;
  $("#pmFlags").innerHTML = (banned ? '<span class="status-pill pill-danger">BANNED</span> ' : "") + (acc.vip ? '<span class="owned-pill">VIP</span>' : "") + ` <small style="color:var(--muted)">Last login: ${timeAgo(acc.lastLogin)}</small>`;
  $("#pmCoins").innerHTML = `${coin(15)} ${(s.coins || 0).toLocaleString()}`;
  $("#pmBest").textContent = Math.max(0, ...Object.values(s.best || {}).map(Number)).toLocaleString();
  $("#pmPlayed").textContent = s.played || 0;
  $("#pmSeen").textContent = timeAgo(s.history?.[0]?.date || acc.lastLogin);
  $("#pmPassSel").innerHTML = SHOP.passes.map(p => `<option value="${p.id}">${p.icon} ${p.name}</option>`).join("");
  $("#pmVip").textContent = acc.vip ? "Remove VIP" : "Make VIP";
  $("#pmBan").textContent = banned ? "Unban" : "Ban";
  openModal("playerModal");
}
function mutateTarget(fn) {
  const s = targetScores(pmId); fn(s); write("sgScores_" + pmId, s);
  if (activeUser()?.id === pmId) { loadScores(); renderAll(); }
  renderAdmin(); openPlayerModal(pmId);
}
 $("#adminRows").addEventListener("click", (e) => {
  const m = e.target.closest("[data-manage]");
  const row = e.target.closest("tr[data-pid]");
  if (m) return openPlayerModal(m.dataset.manage);
  if (row) openPlayerModal(row.dataset.pid);
});
 $("#pmGift").addEventListener("click", () => {
  const amt = Math.max(1, Math.round(Number($("#pmGiftAmt").value) || 0));
  mutateTarget((s) => { s.coins = (s.coins || 0) + amt; });
  toast(`Gift sent: ${amt} SI Coins`);
});
 $("#pmGrant").addEventListener("click", () => {
  const pass = $("#pmPassSel").value;
  mutateTarget((s) => { s.passes = s.passes || []; if (!s.passes.includes(pass)) s.passes.push(pass); });
  toast("Game pass granted 🎁");
});
 $("#pmRevoke").addEventListener("click", () => {
  const pass = $("#pmPassSel").value;
  mutateTarget((s) => { s.passes = (s.passes || []).filter(p => p !== pass); });
  toast("Pass revoked");
});
 $("#pmVip").addEventListener("click", () => {
  const reg = read("sgAccounts", {});
  if (reg[pmId]) { reg[pmId].vip = !reg[pmId].vip; write("sgAccounts", reg); toast(reg[pmId].vip ? "VIP granted ⭐" : "VIP removed"); renderAdmin(); openPlayerModal(pmId); }
});
 $("#pmBan").addEventListener("click", () => {
  const reg = read("sgAccounts", {}), bans = read("sgBans", {});
  const banned = !!(bans[pmId] || bans[reg[pmId]?.email?.toLowerCase?.()]);
  if (banned) {
    delete bans[pmId]; if (reg[pmId]) delete bans[reg[pmId].email.toLowerCase()];
    write("sgBans", bans); toast("Player unbanned");
  } else {
    bans[pmId] = true; if (reg[pmId]?.email) bans[reg[pmId].email.toLowerCase()] = true;
    write("sgBans", bans);
    if (activeUser()?.id === pmId) signOut();
    toast("Player banned 🚫");
  }
  renderAdmin(); openPlayerModal(pmId);
});
if (adminUnlocked) $("#adminNavBtn").classList.remove("hidden");

/* ============================================================
   MULTIPLAYER — Supabase Realtime rooms
   ============================================================ */
let mp = { code:null, ch:null, host:false, name:"", key:"", players:[], roster:[], game:null, chosen:null, oppName:"" };
let mpRound = 0, mpMine = 0, mpOpp = 0, mpMsg = null, mpPicks = {}, mpGoAt = 0;

function mpTeardown(notify) {
  if (notify && mp.code) sendRaw("leave", { name: mp.name }); // v9: say goodbye while the channel is still joined
  // v9: Supabase query builders are lazy — without .then() this DELETE was never sent and dead servers stayed listed.
  if (mp.code && mp.host && sb) sb.from("rooms").delete().eq("code", mp.code).then(() => {});
  if (mp.ch) { try { mp.ch.untrack(); sb?.removeChannel(mp.ch); } catch {} }
  mp = { code:null, ch:null, host:false, name:"", key:"", players:[], roster:[], game:null, chosen:null, oppName:"" };
  mpRound = 0; mpMine = 0; mpOpp = 0; mpPicks = {};
  if (currentPage === "multi") renderMultiPage();
}
function sendRaw(type, data = {}) {
  try { mp.ch?.send({ type:"broadcast", event:"msg", payload:{ type, ...data } }); } catch {}
}
function mpUpdateRow(fields) {
  if (sb && mp.code) sb.from("rooms").update(fields).eq("code", mp.code).then(() => refreshServerList());
}
function createRoom() {
  if (!sb) return toast(libMissing ? offlineWhy("Multiplayer") : "Multiplayer needs your Supabase keys in app.js + the rooms SQL.", 5000);
  const code = Array.from({ length:4 }, () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[rand(0, 30)]).join("");
  const name = activeUser()?.name || "Guest";
  sb.from("rooms").delete().lt("created_at", new Date(Date.now() - 2 * 3600 * 1000).toISOString()).then(() => {});
  sb.from("rooms").insert({ code, host:name, players:1, status:"lobby" }).then(({ error }) => {
    if (error) return toast("Could not create server: " + onlineErr(error));
    joinRoom(code, true);
  });
}
async function joinRoom(code, isHost = false) {
  code = (code || "").toUpperCase().trim();
  if (!sb) return toast(libMissing ? offlineWhy("Multiplayer") : "Multiplayer needs your Supabase keys in app.js + the rooms SQL.", 5000);
  if (!code) return toast("Enter a server code first.");
  if (!isHost) { // v9: look the code up first — a typo or a full server no longer drops you into an empty room
    const { data, error } = await sb.from("rooms").select("code,players,status").eq("code", code).maybeSingle();
    if (error) return toast("Could not check that server: " + onlineErr(error));
    if (!data) return toast(`No server with the code ${code} — check it and try again.`);
    if ((data.players || 0) >= 2 || data.status === "playing") return toast(`Server ${code} is full.`);
  }
  if (mp.code) mpTeardown(false);
  const name = activeUser()?.name || "Guest";
  const key = name + "-" + rand(1000, 9999);
  mp = { code, ch:null, host:isHost, name, key, players:[], roster:[], game:null, chosen:null, oppName:"" };
  const ch = sb.channel("sg-room-" + code, { config:{ broadcast:{ self:false }, presence:{ key } } });
  mp.ch = ch;
  ch.on("presence", { event:"sync" }, () => {
      if (mp.ch !== ch) return; // late event from a room we already left
      // v9: presenceState() is { presenceKey: [meta] }. The key is the property NAME — it is not copied into the
      // meta, so the old "p.key" check saw undefined for everyone and the room never counted a second player.
      const state = ch.presenceState();
      mp.roster = Object.keys(state).map(k => ({ key:k, name:state[k][0]?.name, host:!!state[k][0]?.host })).filter(p => p.name);
      mp.players = mp.roster.map(p => p.name);
      const opp = mp.roster.find(p => p.key !== mp.key);
      if (opp) mp.oppName = opp.name;
      mpUpdateRow({ players: mp.players.length });
      renderRoomUI();
      // v9: the other player's tab closed in the middle of a match — say so instead of waiting silently forever
      if (mp.game && !opp && mp.roster.length && $("#mpStatus")) $("#mpStatus").textContent = `${mp.oppName || "Your opponent"} disconnected — press “Leave server” to go back to the lobby.`;
    })
    .on("broadcast", { event:"msg" }, ({ payload }) => { if (mp.ch === ch) handleMpMsg(payload); })
    .subscribe((status) => {
      if (mp.ch !== ch || status !== "SUBSCRIBED") return;
      ch.track({ name, host:isHost });
      toast(isHost ? `Server ${code} created — share the code!` : `Joined server ${code}!`);
      renderRoomUI();
    });
  renderMultiPage();
}
function startMpGame(game) {
  if (!mp.host) return;
  mp.game = game; mpRound = 1; mpMine = 0; mpOpp = 0; mpPicks = {};
  mpUpdateRow({ status:"playing" });
  sendRaw("start", { game });
  renderMpGame();
}
function endMpGame() {
  mp.game = null; mpPicks = {};
  mpUpdateRow({ status:"lobby" });
  $("#mpHostControls")?.classList.remove("hidden");
  $("#mpWaiting")?.classList.remove("hidden");
  if ($("#mpStage")) $("#mpStage").innerHTML = "";
  renderRoomUI();
}
function handleMpMsg(m) {
  switch (m.type) {
    case "start":
      mp.game = m.game; mpRound = 1; mpMine = 0; mpOpp = 0; mpPicks = {};
      renderMpGame(); break;
    case "end": endMpGame(); break;
    case "leave": toast(`${m.name || "Your opponent"} left the server.`); mpTeardown(false); break;
    case "ttt": mpTTTRemote(m.i); break;
    case "rps": mpPicks[m.host ? "host" : "guest"] = m.pick; mpRPSResolve(); break;
    case "go": mpGoAt = performance.now(); mpReactionShowGo(); break;
    case "ms": mpPicks[m.host ? "host" : "guest"] = m.ms; mpReactionResolve(); break;
    case "atk": mpPicks.atk = m; mpBLResolve(); break;
    case "dive": mpPicks.dive = m; mpBLResolve(); break;
  }
}
function renderRoomUI() {
  if (!mp.code) return;
  $("#mpCodeBox").textContent = mp.code;
  const chips = mp.roster.map(p =>
    `<span class="pchip"><span class="dot"></span>${p.host ? "👑 " : ""}${escapeHTML(p.name)}${p.key === mp.key ? ' <span class="crown">(you)</span>' : ""}</span>`).join("");
  $("#mpPlayers").innerHTML = chips || '<span class="empty-state">Connecting…</span>';
  const hostCtl = $("#mpHostControls"), waiting = $("#mpWaiting");
  if (mp.game) { hostCtl?.classList.add("hidden"); waiting?.classList.add("hidden"); }
  else if (mp.host) { hostCtl?.classList.remove("hidden"); waiting?.classList.add("hidden"); }
  else { hostCtl?.classList.add("hidden"); waiting?.classList.remove("hidden"); }
  if (waiting) waiting.textContent = mp.roster.length && !mp.roster.some(p => p.host) // v9: the host's tab is gone
    ? "The host has left this server — press “Leave server” and create or join another one." : "Waiting for the host to start a game…";
  $$("#mpGamePick [data-mpgame]").forEach(x => x.classList.toggle("active", x.dataset.mpgame === mp.chosen)); // v9: highlight follows the state (no stale pick in a new server)
  const startBtn = $("#mpStart");
  if (startBtn) startBtn.disabled = !(mp.players.length >= 2 && mp.chosen);
}
function renderMultiPage() {
  const setup = $("#mpSetup"), lobby = $("#mpLobby"), room = $("#mpRoom");
  if (!setup) return;
  if (!sb) {
    if (libMissing) {                     // v10: a missing connection is not a setup step
      setup.querySelector("h3").textContent = BOXED ? "🔌 Multiplayer is switched off in this preview window" : "🔌 Multiplayer needs the internet";
      setup.querySelector("p").textContent = BOXED
        ? "A preview window has no internet connection. Open the site in your own browser to create or join a server. Solo Arcade and Chess Arena work here."
        : "The online library could not load, so you look offline. Reconnect and reload the page. Solo Arcade and Chess Arena work without internet.";
    }
    setup.classList.remove("hidden"); lobby.classList.add("hidden"); room.classList.add("hidden"); return;
  }
  setup.classList.add("hidden");
  if (mp.code) { lobby.classList.add("hidden"); room.classList.remove("hidden"); renderRoomUI(); }
  else { lobby.classList.remove("hidden"); room.classList.add("hidden"); refreshServerList(); }
}
async function refreshServerList() {
  const box = $("#serverList");
  if (!box || !sb || mp.code) return;
  const { data, error } = await sb.from("rooms").select("*").order("created_at", { ascending:false }).limit(20);
  if (error) { // v9: tell a connection problem apart from a missing table
    const down = onlineErr(error) !== String(error.message || "");
    box.innerHTML = `<div class="server-empty">${down ? "Can't reach the online server — check your internet connection, then press Refresh." : "Could not load servers — check the rooms SQL."}</div>`;
    return;
  }
  const fresh = (data || []).filter(r => Date.now() - new Date(r.created_at).getTime() < 2 * 3600 * 1000);
  box.innerHTML = fresh.length ? fresh.map(r =>
    `<div class="server-row">
      <div><span class="server-code">${escapeHTML(r.code)}</span> <span class="server-meta">host ${escapeHTML(r.host || "?")} · ${r.players || 1}/2 · ${escapeHTML(r.status || "lobby")}</span></div>
      <button class="btn btn-small ${r.players >= 2 || r.status === "playing" ? "" : "btn-primary"}" data-joinroom="${escapeHTML(r.code)}" ${r.players >= 2 || r.status === "playing" ? "disabled" : ""}>${r.players >= 2 ? "FULL" : r.status === "playing" ? "IN GAME" : "Join ▸"}</button>
    </div>`).join("") : '<div class="server-empty">No open servers right now — create one!</div>';
}
 $("#mpCreate").addEventListener("click", createRoom);
 $("#mpJoinBtn").addEventListener("click", () => joinRoom($("#mpJoinCode").value, false));
 $("#mpJoinCode").addEventListener("keydown", (e) => { if (e.key === "Enter") joinRoom($("#mpJoinCode").value, false); });
 $("#serverRefresh").addEventListener("click", refreshServerList);
 $("#serverList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-joinroom]");
  if (b) joinRoom(b.dataset.joinroom, false);
});
 $("#mpLeave").addEventListener("click", () => mpTeardown(true));
 $("#mpGamePick").addEventListener("click", (e) => {
  const b = e.target.closest("[data-mpgame]");
  if (!b) return;
  mp.chosen = b.dataset.mpgame;
  $$("#mpGamePick .filter-btn").forEach(x => x.classList.toggle("active", x === b));
  renderRoomUI();
});
 $("#mpStart").addEventListener("click", () => { if (mp.chosen) startMpGame(mp.chosen); });

/* ----- MP game: Tic-Tac-Toe ----- */
let ttt = null;
function renderMpGame() {
  const stage = $("#mpStage");
  if (!stage) return;
  renderRoomUI(); // v9: hide "Pick a game & start" / "Waiting for the host…" while a match is on (they used to stay on screen)
  if (mp.game === "ttt") return mpTTTInit(stage);
  if (mp.game === "rps") return mpRPSInit(stage);
  if (mp.game === "reaction") return mpReactionInit(stage);
  if (mp.game === "bluelock") return mpBLInit(stage);
}
function mpFrame(title, inner) {
  return `<div class="panel"><div class="setting-name" style="text-align:center;font-size:15px;margin-bottom:4px">${title}</div>
    <div class="mp-status" id="mpStatus"></div>${inner}
    <p class="game-status" style="text-align:center;margin-top:10px">You: <b>${escapeHTML(mp.name)}</b>${mp.oppName ? ` · Opponent: <b>${escapeHTML(mp.oppName)}</b>` : ""}</p></div>`;
}
function mpTTTInit(stage) {
  ttt = { b:Array(9).fill(""), turn:"X", done:false, my:mp.host ? "X" : "O", line:null };
  stage.innerHTML = mpFrame("❌ Tic-Tac-Toe Duel — you are <b>" + ttt.my + "</b>", `
    <div class="mp-ttt" id="mpTTT"></div>
    <div class="game-controls hidden" id="mpAgain"><button class="btn btn-primary" id="mpEndBtn">Back to lobby ↩</button></div>`);
  mpTTTDraw();
  $("#mpEndBtn").addEventListener("click", () => { if (mp.host) { sendRaw("end"); endMpGame(); } });
}
function mpTTTDraw() {
  const st = $("#mpStatus");
  const myTurn = ttt.turn === ttt.my && !ttt.done;
  st.innerHTML = ttt.done ? (ttt.msg || "") : myTurn ? "Your turn — you are " + ttt.my : "Waiting for " + escapeHTML(mp.oppName || "opponent") + "…";
  $("#mpTTT").innerHTML = ttt.b.map((v, i) =>
    `<button class="board-cell${ttt.line?.includes(i) ? " win-cell" : ""}" data-i="${i}" ${v || ttt.done || !myTurn ? "disabled" : ""}>${v}</button>`).join("");
}
function mpTTTLine(bd) {
  const L = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const l of L) { const [x,y,z] = l; if (bd[x] && bd[x] === bd[y] && bd[x] === bd[z]) return { p:bd[x], line:l }; }
  return bd.every(Boolean) ? { p:"draw", line:[] } : null;
}
function mpTTTEnd(w) {
  ttt.done = true; ttt.line = w.line || [];
  const meWon = w.p === ttt.my, draw = w.p === "draw";
  ttt.msg = draw ? "🤝 Draw!" : meWon ? `🏆 You win vs ${escapeHTML(mp.oppName)}!` : `💀 ${escapeHTML(mp.oppName)} wins!`;
  meWon ? Sound.win() : draw ? Sound.play(440, .15) : Sound.lose();
  recordScore("tictactoe", draw ? 30 : meWon ? 100 : 0, draw ? `PvP draw vs ${mp.oppName}` : meWon ? `PvP win vs ${mp.oppName}` : `PvP loss vs ${mp.oppName}`);
  if (mp.host) $("#mpAgain").classList.remove("hidden");
  mpTTTDraw();
}
function mpTTTClick(i) {
  if (ttt.done || ttt.b[i] || ttt.turn !== ttt.my) return;
  ttt.b[i] = ttt.my; Sound.play(520, .06);
  sendRaw("ttt", { i });
  const w = mpTTTLine(ttt.b);
  if (w) return mpTTTEnd(w);
  ttt.turn = ttt.turn === "X" ? "O" : "X";
  mpTTTDraw();
}
function mpTTTRemote(i) {
  if (!ttt || ttt.done || ttt.b[i]) return;
  ttt.b[i] = ttt.my === "X" ? "O" : "X"; Sound.play(390, .06);
  const w = mpTTTLine(ttt.b);
  if (w) return mpTTTEnd(w);
  ttt.turn = ttt.my;
  mpTTTDraw();
}
document.addEventListener("click", (e) => {
  if (mp.game !== "ttt") return;
  const c = e.target.closest("#mpTTT [data-i]");
  if (c) mpTTTClick(Number(c.dataset.i));
});

/* ----- MP game: RPS ----- */
function mpRPSInit(stage) {
  mpPicks = {};
  stage.innerHTML = mpFrame("✊ RPS Duel — best of 5", `
    <div class="mp-bigscore">YOU <b id="mpRPSme">0</b><span>—</span><b id="mpRPSopp">0</b> ${escapeHTML(mp.oppName)}</div>
    <div class="mp-picks">
      <button class="mp-pick" data-rpsm="rock">✊</button>
      <button class="mp-pick" data-rpsm="paper">✋</button>
      <button class="mp-pick" data-rpsm="scissors">✌</button>
    </div>
    <div class="mp-reveal" id="mpRPSRev"></div>
    <div class="game-controls hidden" id="mpAgain"><button class="btn btn-primary" id="mpEndBtn">Back to lobby ↩</button></div>`);
  $("#mpStatus").textContent = "Round " + mpRound + " of 5 — pick your move!";
  $("#mpEndBtn").addEventListener("click", () => { if (mp.host) { sendRaw("end"); endMpGame(); } });
}
function mpRPSResolve() {
  if (mp.game !== "rps" || !mpPicks.host || !mpPicks.guest) return;
  const h = mpPicks.host, g = mpPicks.guest;
  const beats = (a, b) => (a === "rock" && b === "scissors") || (a === "paper" && b === "rock") || (a === "scissors" && b === "paper");
  const mine = mp.host ? h : g, theirs = mp.host ? g : h;
  const emoji = { rock:"✊", paper:"✋", scissors:"✌" };
  $("#mpRPSRev").innerHTML = `<span>${emoji[mine]}</span><small style="font-size:14px;align-self:center">vs</small><span>${emoji[theirs]}</span>`;
  if (mine === theirs) { $("#mpStatus").textContent = "Draw this round!"; Sound.play(440, .1); }
  else if (beats(mine, theirs)) { mpMine++; Sound.win(); $("#mpStatus").textContent = "You win the round!"; }
  else { mpOpp++; Sound.lose(); $("#mpStatus").textContent = "They win the round!"; }
  $("#mpRPSme").textContent = mpMine; $("#mpRPSopp").textContent = mpOpp;
  mpPicks = {};
  mpRound++;
  if (mpRound > 5) {
    const meWon = mpMine > mpOpp, draw = mpMine === mpOpp;
    $("#mpStatus").innerHTML = draw ? "🤝 Match drawn!" : meWon ? `🏆 You win the match ${mpMine}-${mpOpp}!` : `💀 They win ${mpOpp}-${mpMine}.`;
    recordScore("rps", meWon ? 80 : draw ? 40 : 20, `PvP ${mpMine}-${mpOpp} vs ${mp.oppName}`);
    if (mp.host) $("#mpAgain").classList.remove("hidden");
  } else {
    const shown = mpRound;
    setTimeout(() => {
      // v9: quick players could finish the next round before this fired — it then wiped the new reveal and
      // replaced the final result with "Round 6 of 5". Only tidy up while still waiting in the same round.
      if (mp.game !== "rps" || mpRound !== shown || !$("#mpRPSRev")) return;
      $("#mpRPSRev").innerHTML = "";
      if (!mpPicks[mp.host ? "host" : "guest"]) $("#mpStatus").textContent = "Round " + mpRound + " of 5 — pick your move!";
    }, 1300);
  }
}
document.addEventListener("click", (e) => {
  if (mp.game !== "rps") return;
  const b = e.target.closest("[data-rpsm]");
  if (!b || mpPicks[mp.host ? "host" : "guest"]) return;
  sendRaw("rps", { pick: b.dataset.rpsm, host: mp.host });
  mpPicks[mp.host ? "host" : "guest"] = b.dataset.rpsm;
  $("#mpStatus").textContent = "Locked in! Waiting for " + escapeHTML(mp.oppName) + "…";
  mpRPSResolve();
});

/* ----- MP game: Reaction Duel ----- */
/* v9 rewrite: one click handler driven by data-phase (idle → armed → go → sent). The host now gets GO
   as well (broadcasts are not echoed back to the sender), the duel really ends after 3 rounds, and the
   host gets the "Back to lobby" button. */
function mpReactionInit(stage) {
  mpPicks = {};
  stage.innerHTML = mpFrame("⚡ Reaction Duel — 3 rounds, lowest ms wins", `
    <div class="mp-bigscore">YOU <b id="mpRTme">0</b><span>—</span><b id="mpRTopp">0</b> ${escapeHTML(mp.oppName)}</div>
    <div class="game-controls"><button class="btn btn-primary mp-go-btn" id="mpGoBtn" data-phase="idle">${mp.host ? "Start the round ⚡" : "Waiting for host…"}</button></div>
    <p class="game-result" id="mpRTResult" aria-live="polite"></p>
    <div class="game-controls hidden" id="mpAgain"><button class="btn btn-primary" id="mpEndBtn">Back to lobby ↩</button></div>`);
  const btn = $("#mpGoBtn");
  btn.disabled = !mp.host;
  btn.addEventListener("click", () => {
    if (btn.dataset.phase === "go") {
      const ms = Math.max(1, Math.round(performance.now() - mpGoAt));
      btn.dataset.phase = "sent"; btn.disabled = true; btn.style.background = ""; btn.textContent = `${ms} ms — sent`;
      sendRaw("ms", { ms, host: mp.host });
      mpPicks[mp.host ? "host" : "guest"] = ms;
      mpReactionResolve();
    } else if (btn.dataset.phase === "idle" && mp.host) {
      btn.dataset.phase = "armed"; btn.disabled = true; btn.textContent = "Get ready…";
      setTimeout(mpReactionGo, rand(1500, 4000));
    }
  });
  $("#mpEndBtn").addEventListener("click", () => { if (mp.host) { sendRaw("end"); endMpGame(); } });
  $("#mpStatus").textContent = `Round ${mpRound} of 3 — click the big button the instant it flashes GO!`;
}
function mpReactionGo() { // host only: tell the guest, then show GO on this screen too
  if (mp.game !== "reaction" || $("#mpGoBtn")?.dataset.phase !== "armed") return;
  sendRaw("go", {});
  mpGoAt = performance.now();
  mpReactionShowGo();
}
function mpReactionShowGo() {
  const btn = $("#mpGoBtn");
  if (!btn) return;
  btn.dataset.phase = "go";
  btn.disabled = false;
  btn.textContent = "GO! CLICK!";
  btn.style.background = "linear-gradient(115deg,#4ade80,#22d3ee)";
  Sound.play(880, .1);
  $("#mpStatus").textContent = "NOW! Click!";
}
function mpReactionResolve() {
  if (mp.game !== "reaction" || mpPicks.host === undefined || mpPicks.guest === undefined) return;
  const h = mpPicks.host, g = mpPicks.guest;
  const mine = mp.host ? h : g, theirs = mp.host ? g : h;
  let pts;
  if (mine < theirs) { mpMine++; pts = 40; $("#mpRTResult").textContent = `You reacted in ${mine} ms vs ${theirs} ms — round won! +40 SI base`; Sound.win(); }
  else if (mine > theirs) { mpOpp++; pts = 10; $("#mpRTResult").textContent = `${theirs} ms vs your ${mine} ms — they were faster. +10 SI base`; Sound.lose(); }
  else { pts = 20; $("#mpRTResult").textContent = "Perfect tie! +20 SI base"; Sound.play(440, .15); }
  $("#mpRTme").textContent = mpMine; $("#mpRTopp").textContent = mpOpp;
  recordScore("reaction", pts, `Duel ${mine}ms vs ${mp.oppName} (${theirs}ms)`);
  mpPicks = {};
  const btn = $("#mpGoBtn");
  btn.style.background = "";
  if (mpRound >= 3) {
    const meWon = mpMine > mpOpp, draw = mpMine === mpOpp;
    btn.dataset.phase = "done"; btn.disabled = true; btn.textContent = "Duel over";
    $("#mpStatus").textContent = draw ? "🤝 Duel drawn!" : meWon ? `🏆 You win the duel ${mpMine}-${mpOpp}!` : `💀 They win the duel ${mpOpp}-${mpMine}.`;
    if (mp.host) $("#mpAgain").classList.remove("hidden");
  } else {
    mpRound++;
    btn.dataset.phase = "idle"; btn.disabled = !mp.host; btn.textContent = mp.host ? "Next round ▸" : "Waiting for host…";
    $("#mpStatus").textContent = `Round ${mpRound} of 3 — get ready!`;
  }
}

/* ----- MP game: Blue Lock Penalty Duel ----- */
function mpBLInit(stage) {
  mpPicks = {};
  stage.innerHTML = mpFrame("⚽ Penalty Duel vs " + escapeHTML(mp.oppName) + " — 5 rounds, roles swap", `
    <div class="mp-bigscore">YOU <b id="mpBLme">0</b><span>—</span><b id="mpBLopp">0</b> ${escapeHTML(mp.oppName)}</div>
    <div id="mpBLBody"></div>
    <p class="game-result" id="mpBLResult" aria-live="polite"></p>
    <div class="game-controls hidden" id="mpAgain"><button class="btn btn-primary" id="mpEndBtn">Back to lobby ↩</button></div>`);
  mpBLRound();
  $("#mpEndBtn").addEventListener("click", () => { if (mp.host) { sendRaw("end"); endMpGame(); } });
}
function mpBLRound() {
  mpPicks = {};
  const attackerIsHost = mpRound % 2 === 1;
  const iAttack = attackerIsHost === mp.host;
  $("#mpStatus").innerHTML = `Round ${mpRound}/5 — <b>${iAttack ? "you SHOOT" : "you DEFEND"}</b>`;
  const body = $("#mpBLBody");
  if (iAttack) {
    body.innerHTML = `<p class="game-status" style="text-align:center">Pick a corner, then stop the meter in the green.</p>
      <div class="zone-row">${["left","centre","right"].map(z => `<button class="zone-btn" data-blzone="${z}">${z.toUpperCase()}</button>`).join("")}</div>
      <div class="meter hidden" id="blMeter"><span class="m-green" id="mGreen"></span><span class="m-needle" id="mNeedle" style="left:0%"></span></div>
      <div class="game-controls hidden" id="mStopWrap"><button class="btn btn-primary" id="mStop">⚡ STRIKE!</button></div>`;
    body.querySelectorAll("[data-blzone]").forEach(b => b.addEventListener("click", () => {
      body.querySelectorAll("[data-blzone]").forEach(x => (x.disabled = true));
      const meter = $("#blMeter"); meter.classList.remove("hidden");
      $("#mStopWrap").classList.remove("hidden");
      const g = $("#mGreen");
      g.style.left = "58%"; g.style.width = "28%";
      let pos = 0, dir = 1, raf = 0;
      (function step() {
        if (mp.game !== "bluelock") return cancelAnimationFrame(raf);
        pos += dir * 1.05;
        if (pos >= 100) { pos = 100; dir = -1; } if (pos <= 0) { pos = 0; dir = 1; }
        $("#mNeedle").style.left = pos + "%";
        raf = requestAnimationFrame(step);
      })();
      $("#mStop").addEventListener("click", () => {
        cancelAnimationFrame(raf);
        const perfect = Math.abs(pos - 72) <= 14;
        $("#mStopWrap").classList.add("hidden");
        $("#mpStatus").textContent = "Shot taken — waiting for the keeper…";
        sendRaw("atk", { zone: b.dataset.blzone, perfect, host: mp.host });
        mpPicks.atk = { zone: b.dataset.blzone, perfect, host: mp.host };
        mpBLResolve();
      }, { once:true });
    }));
  } else {
    body.innerHTML = `<p class="game-status" style="text-align:center">${escapeHTML(mp.oppName)} shoots — pick your dive!</p>
      <div class="zone-row">${["left","centre","right"].map(z => `<button class="zone-btn" data-bldive="${z}">${z.toUpperCase()}</button>`).join("")}</div>`;
    body.querySelectorAll("[data-bldive]").forEach(b => b.addEventListener("click", () => {
      body.querySelectorAll("[data-bldive]").forEach(x => (x.disabled = true));
      $("#mpStatus").textContent = "Dive locked — waiting for the shot…";
      sendRaw("dive", { zone: b.dataset.bldive, host: mp.host });
      mpPicks.dive = { zone: b.dataset.bldive, host: mp.host };
      mpBLResolve();
    }, { once:true }));
  }
}
function mpBLResolve() {
  if (mp.game !== "bluelock" || !mpPicks.atk || !mpPicks.dive) return;
  const { atk, dive } = mpPicks;
  const iWasAttacker = atk.host === mp.host;
  const goal = atk.perfect && atk.zone !== dive.zone;
  const L = { left:"⬅ LEFT", centre:"⬆ CENTRE", right:"RIGHT ➡" };
  const res = $("#mpBLResult");
  if (goal) {
    if (iWasAttacker) { mpMine++; res.textContent = `⚽ GOAL! Your perfect ${L[atk.zone]} beat their dive. +60 SI base`; recordScore("bluelock", 60, `PvP goal vs ${mp.oppName}`); }
    else { mpOpp++; res.textContent = `💀 They scored past your ${L[dive.zone]} dive.`; recordScore("bluelock", 0, `Conceded vs ${mp.oppName}`); }
    Sound.win();
  } else {
    if (iWasAttacker) { mpOpp++; res.textContent = atk.perfect ? `🧤 SAVED! They read your ${L[atk.zone]}.` : `😬 Off target!`; recordScore("bluelock", 0, `Missed vs ${mp.oppName}`); }
    else { mpMine++; res.textContent = `🧤 WHAT A SAVE! You read their ${L[atk.zone]} shot. +45 SI base`; recordScore("bluelock", 45, `Save vs ${mp.oppName}`); }
    Sound.play(goal ? 660 : 300, .12);
  }
  $("#mpBLme").textContent = mpMine; $("#mpBLopp").textContent = mpOpp;
  mpPicks = {};
  setTimeout(() => {
    if (mp.game !== "bluelock" || !$("#mpBLResult")) return;
    if (mpRound >= 5) {
      const meWon = mpMine > mpOpp, draw = mpMine === mpOpp;
      $("#mpBLResult").innerHTML = draw ? "🤝 Full time: draw!" : meWon ? `🏆 Full time: you win ${mpMine}-${mpOpp}! +100 SI base` : `💀 Full time: they win ${mpOpp}-${mpMine}.`;
      recordScore("bluelock", meWon ? 100 : draw ? 40 : 0, `PvP ${mpMine}-${mpOpp} vs ${mp.oppName}`);
      if (mp.host) $("#mpAgain").classList.remove("hidden");
    } else { mpRound++; mpBLRound(); }
  }, 1500);
}

/* ---------- Navigation ---------- */
/* v9: the address bar follows the page (index.html#chess), so a refresh, Back/Forward and shared links land on
   the right section. Hashes that are not ours (for example a Supabase sign-in redirect) are never touched. */
function hashPage() {
  const raw = location.hash.replace(/^#\/?/, "");
  return raw === "" ? "home" : has(PAGE_LABELS, raw) ? raw : null;
}
function syncHash(name) {
  const raw = location.hash.replace(/^#\/?/, "");
  if (raw === name || (raw && !has(PAGE_LABELS, raw)) || (!raw && name === "home")) return;
  try { location.hash = name; } catch {}
}
window.addEventListener("hashchange", () => { const p = hashPage(); if (p && p !== currentPage) goPage(p); });
function goPage(name) {
  if (!has(PAGE_LABELS, name)) return;
  if (name === "admin" && !adminUnlocked) return goPage("home");
  if (currentPage === "multi" && name !== "multi" && mp.code) { sendRaw("leave", { name: mp.name }); mpTeardown(false); }
  if (mpTimer) { clearInterval(mpTimer); mpTimer = null; }
  if (adminTimer) { clearInterval(adminTimer); adminTimer = null; }
  currentPage = name;
  syncHash(name);
  heartbeat();
  $$(".page").forEach(p => p.classList.toggle("active", p.id === "page-" + name));
  $$(".nav-btn[data-page]").forEach(b => {
    const on = b.dataset.page === name;
    b.classList.toggle("active", on);
    if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  $("#breadcrumb").textContent = PAGE_LABELS[name];
  if (name === "games") renderGames();
  if (name === "chess") chessOpen();
  if (name === "profile") renderProfile();
  if (name === "shop") renderShop();
  if (name === "admin") { renderAdmin(); renderLiveUsers(); renderGlobalPlayers(); adminTimer = setInterval(() => { if (currentPage === "admin") renderLiveUsers(); }, 8000); }
  if (name === "leaderboard") renderLeaderboard();
  if (name === "multi") {
    renderMultiPage();
    mpTimer = setInterval(() => { if (currentPage === "multi" && !mp.code) refreshServerList(); }, 6000);
  }
  if (window.matchMedia("(max-width:720px)").matches) setDrawer(false);
  window.scrollTo({ top: 0, behavior: settings.motion ? "smooth" : "auto" });
}
document.addEventListener("click", (e) => {
  const p = e.target.closest("[data-page]");
  if (p) { e.preventDefault(); goPage(p.dataset.page); return; }
  const play = e.target.closest("[data-play]");
  if (play) openGame(play.dataset.play);
});
function setCollapsed(c) { document.body.classList.toggle("collapsed", c); $("#collapseBtn").textContent = c ? "›" : "‹"; write("sgCollapsed", c); }
 $("#collapseBtn").addEventListener("click", () => setCollapsed(!document.body.classList.contains("collapsed")));
if (read("sgCollapsed", false)) setCollapsed(true);
function setDrawer(open) {
  $("#sidebar").classList.toggle("open", open);
  $("#sidebarBackdrop").classList.toggle("hidden", !open);
  $("#menuBtn").setAttribute("aria-expanded", String(open));
}
 $("#menuBtn").addEventListener("click", () => setDrawer(!$("#sidebar").classList.contains("open")));
 $("#sidebarBackdrop").addEventListener("click", () => setDrawer(false));

/* ---------- Cards / search ---------- */
function cardHTML(g, i) {
  const rare = g.id === "chess" ? "NEW" : g.id === "bluelock" ? "S TIER" : (["geometry", "flappy", "merge2048"].includes(g.id) ? "HOT" : "");
  return `<article class="game-card" style="animation-delay:${i * 40}ms">
    <div class="card-art" style="--art1:${g.a};--art2:${g.b};--glow:${g.glow}">
      <span class="card-float" style="top:16%;left:12%">${g.d1}</span>
      <span class="card-float" style="bottom:18%;right:14%;animation-delay:${(i % 3) * .8}s">${g.d2}</span>
      <span class="card-tag">${escapeHTML(g.tag)}</span>
      ${rare ? `<span class="card-rarity">${rare}</span>` : ""}
      <span class="card-symbol">${escapeHTML(g.symbol)}</span>
      <span class="card-number">${String(i + 1).padStart(2, "0")}</span>
      <span class="card-shine"></span>
    </div>
    <div class="card-body">
      <div class="card-title-line"><h3>${escapeHTML(g.title)}</h3><span class="category-pill">${escapeHTML(g.category)}</span></div>
      <p>${escapeHTML(g.description)}</p>
      <div class="card-footer">
        <div><span class="best-label">PERSONAL BEST</span><span class="best-score">${bestScore(g.id).toLocaleString()}</span></div>
        <button class="play-btn" data-play="${g.id}">PLAY ↗</button>
      </div>
    </div></article>`;
}
function renderGames() {
  const q = searchText.trim().toLowerCase();
  const list = GAMES.filter(g => (currentFilter === "all" || g.category === currentFilter) &&
    (!q || `${g.title} ${g.description} ${g.category} ${g.tag}`.toLowerCase().includes(q)));
  $("#allGames").innerHTML = list.map(cardHTML).join("");
  $("#noGames").classList.toggle("hidden", list.length > 0);
  $$(".filter-btn[data-filter]").forEach(b => b.classList.toggle("active", b.dataset.filter === currentFilter));
}
function renderFeatured() {
  $("#featuredGrid").innerHTML = GAMES.filter(g => ["bluelock", "chess", "merge2048", "flappy"].includes(g.id)).map(cardHTML).join("");
}
 $("#searchInput").addEventListener("input", (e) => {
  searchText = e.target.value;
  if (searchText && currentPage !== "games") goPage("games"); else renderGames();
});
 // v9: only the five category buttons. This used to bind every .filter-btn on the site, so choosing a game in the
 // Multiplayer room set the category to "undefined" and the Solo Arcade then showed no games at all.
 $$(".filter-btn[data-filter]").forEach(b => b.addEventListener("click", () => { currentFilter = b.dataset.filter; renderGames(); }));
document.addEventListener("keydown", (e) => {
  const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
  if (e.key === "/" && !typing) { e.preventDefault(); $("#searchInput").focus(); }
});

/* ---------- Coins / scores ---------- */
function recordScore(id, points, result, again, late) {   // again = what "Play again" on the round card does; late = show the card after the win animation
  const game = GAMES.find(g => g.id === id); if (!game) return;
  const pts = Math.max(0, Math.round(Number(points) || 0));
  const isPB = pts > bestScore(id);
  let mult = hasPass("double") ? 2 : 1, surge = false;
  if (pts > 0 && scores.inv.boost > 0) { scores.inv.boost--; mult *= 2; surge = true; }
  const earned = pts * mult;
  scores.played = (scores.played || 0) + 1;
  scores.best[id] = Math.max(bestScore(id), pts);
  scores.coins = (scores.coins || 0) + earned;
  scores.history.unshift({ id, title: game.title, points: pts, coins: earned, result: String(result || "Round completed"), date: Date.now() });
  scores.history = scores.history.slice(0, 30);
  saveScores(); pushOnline(); renderAll();
  if (isPB && pts > 0) Sound.win(); else Sound.play(600, .06);
  toast(`${game.title}: +${earned.toLocaleString()} SI Coins${isPB && pts > 0 ? " · 🏆 NEW BEST!" : ""}${surge ? " (Coin Surge used)" : ""}`);
  showRoundCard({ id, pts, earned, best: bestScore(id), isPB: isPB && pts > 0, surge, twice: hasPass("double"), result: String(result || ""), again, late });
}
function awardCoins(points, id, title, result) { // v9: bonus coins that are not a game round — no personal best, no "rounds played", Coin Surge is not used up
  const pts = Math.max(0, Math.round(Number(points) || 0));
  const earned = pts * (hasPass("double") ? 2 : 1);
  scores.coins = (scores.coins || 0) + earned;
  scores.history.unshift({ id, title, points: pts, coins: earned, result: String(result || ""), date: Date.now() });
  scores.history = scores.history.slice(0, 30);
  saveScores(); pushOnline(); renderAll();
  Sound.win();
  toast(`${title}: +${earned.toLocaleString()} SI Coins`);
  return earned;
}
function activityHTML() {
  if (!scores.history.length)
    return `<div class="activity-row"><div class="activity-icon">✦</div><div class="activity-details"><strong>No games played yet</strong><span>Pick a game to start earning SI Coins.</span></div></div>`;
  return scores.history.slice(0, 6).map(it =>
    `<div class="activity-row"><div class="activity-icon">${escapeHTML(GAME_SYMBOLS[it.id] || "✦")}</div>
     <div class="activity-details"><strong>${escapeHTML(it.title)}</strong><span>${escapeHTML(it.result)} · ${new Date(it.date).toLocaleDateString()}</span></div>
     <div class="activity-score">+${Number(it.coins ?? it.points) || 0} SI</div></div>`).join("");
}
function renderAll() {
  renderFeatured(); renderGames(); renderShop();
  $("#statCoins").innerHTML = `${coin(20)} ${(scores.coins || 0).toLocaleString()}`;
  $("#statBest").textContent = overallBest().toLocaleString();
  $("#statGames").textContent = GAMES.length;
  $("#topCoins").innerHTML = `${coin(17)} ${(scores.coins || 0).toLocaleString()} SI`;
  $("#homeActivity").innerHTML = activityHTML();
  renderProfile(); renderLeaderboard(); renderChessStats();
}
function renderProfile() {
  const u = activeUser();
  $("#profileName").textContent = u ? u.name : "Guest Player";
  $("#profileEmail").textContent = u ? `${u.email || "local profile"} · ${u.provider === "google" ? "Google sign-in" : u.provider === "demo" ? "demo profile" : "email account"}` : "You are playing as a guest.";
  $("#profileCoins").innerHTML = `${coin(20)} ${(scores.coins || 0).toLocaleString()}`;
  $("#profileBest").textContent = overallBest().toLocaleString();
  $("#profilePlayed").textContent = scores.played || 0;
  $("#profileActivity").innerHTML = activityHTML();
  ["topAvatar", "profileAvatar", "editorAvatar", "sidebarAvatar"].forEach(id => paintAvatar(document.getElementById(id)));
  $("#sidebarPlayerName").textContent = u ? u.name : "Guest Player";
  $("#sidebarPlayerStatus").textContent = u ? `${(scores.coins || 0).toLocaleString()} SI Coins · ${u.name}'s card` : "Earn SI Coins, buy passes, climb the board.";
}
let lbCache = { at: 0, data: null };
async function renderLeaderboard() {
  const reg = read("sgAccounts", {});
  let rows = [
    { name:"NovaPlayer", score:1260, status:"TOP PLAYER" },
    { name:"PixelFox",   score:1010, status:"ON A STREAK" },
    { name:"NeonWolf",   score:875,  status:"RISING STAR" },
    { name:"ByteKnight", score:740,  status:"PLAYER" }
  ];
  let online = false;
  if (sb && sessionUser) {
    try {
      let data = lbCache.data;
      if (!data || Date.now() - lbCache.at > 20000) {
        const res = await sb.from("scores").select("user_id,name,total_best,coins").order("total_best", { ascending: false }).limit(12);
        data = res.error ? null : res.data;
        lbCache = { at: Date.now(), data };
      }
      if (data && data.length) {
        online = true;
        rows = data.map(d => ({ uid: d.user_id, name: d.name || "Player", score: d.total_best || 0, status: `${(d.coins || 0).toLocaleString()} SI` }));
      }
    } catch {}
  }
  const me = activeUser();
  const mine = online && sessionUser ? rows.find(r => r.uid === sessionUser.id) : null;
  if (mine) Object.assign(mine, { me: true, name: me.name, score: Math.max(mine.score, overallBest()), vip: reg[me.id]?.vip }); // v9: no duplicate "YOU" row
  else if (me && overallBest() > 0) rows.push({ name: me.name, score: overallBest(), me: true, vip: reg[me.id]?.vip, status: "YOU" });
  rows.sort((a, b) => b.score - a.score);
  $("#lbSub").textContent = online ? "LIVE global leaderboard — synced via Supabase." : "Example players — sign in with Supabase keys added to go live.";
  $("#lbNote").textContent = online ? "Scores upload automatically when you finish a game." : "Named entries are examples until online sync is configured.";
  $("#leaderRows").innerHTML = rows.map((p, i) =>
    `<tr class="${p.me ? "me-row" : ""}">
      <td class="rank-tag">#${i + 1}</td>
      <td><div class="player-cell"><span class="mini-avatar">${p.me ? miniAvatarHTML() : escapeHTML(p.name.charAt(0).toUpperCase())}</span><strong>${escapeHTML(p.name)}</strong>${p.vip ? ' <span class="owned-pill">VIP</span>' : ""}</div></td>
      <td><strong>${p.score.toLocaleString()}</strong></td>
      <td>${p.me ? '<span class="status-pill">YOU</span>' : escapeHTML(p.status || "")}</td>
    </tr>`).join("");
}

/* ---------- Shop ---------- */
function renderShop() {
  $("#shopCoins").innerHTML = `${coin(20)} ${(scores.coins || 0).toLocaleString()}`;
  $("#shopPasses").textContent = (scores.passes || []).length;
  $("#shopPlayed").textContent = scores.played || 0;
  const item = (it, kind) => {
    const ownedPass = kind === "pass" && hasPass(it.id);
    const count = kind === "consumable" ? (scores.inv[it.id] || 0) : 0;
    return `<div class="shop-item">
      <span class="si-icon">${it.icon}</span>
      <span class="si-name">${escapeHTML(it.name)}</span>
      <span class="si-desc">${escapeHTML(it.desc)}</span>
      <span class="si-foot">
        ${ownedPass ? '<span class="owned-pill">OWNED</span>' : count > 0 ? `<span class="count-pill">×${count}</span>` : `<span class="price">${coin(14)} ${it.price}</span>`}
        <button class="btn btn-small ${ownedPass ? "" : "btn-primary"}" data-buy="${it.id}" data-kind="${kind}" ${ownedPass ? "disabled" : ""}>${ownedPass ? "Active" : "Buy"}</button>
      </span></div>`;
  };
  $("#shopGrid").innerHTML =
    `<h3 style="grid-column:1/-1;margin:4px 0 0">Game passes <small style="color:var(--muted);font-weight:600">(permanent)</small></h3>` +
    SHOP.passes.map(it => item(it, "pass")).join("") +
    `<h3 style="grid-column:1/-1;margin:8px 0 0">Consumables <small style="color:var(--muted);font-weight:600">(used automatically)</small></h3>` +
    SHOP.consumables.map(it => item(it, "consumable")).join("");
}
 $("#shopGrid").addEventListener("click", (e) => {
  const b = e.target.closest("[data-buy]"); if (!b) return;
  const kind = b.dataset.kind;
  const it = (kind === "pass" ? SHOP.passes : SHOP.consumables).find(x => x.id === b.dataset.buy);
  if (!it) return;
  if (kind === "pass" && hasPass(it.id)) return;
  if ((scores.coins || 0) < it.price) { Sound.lose(); return toast(`Not enough SI Coins — you need ${it.price}.`); }
  scores.coins -= it.price;
  if (kind === "pass") { scores.passes.push(it.id); toast(`${it.icon} ${it.name} unlocked — permanent!`); }
  else { scores.inv[it.id] = (scores.inv[it.id] || 0) + 1; toast(`${it.icon} ${it.name} added to your inventory.`); }
  Sound.win(); saveScores(); pushOnline(); renderAll();
});

/* ---------- Settings / themes ---------- */
const mq = window.matchMedia("(prefers-color-scheme: dark)");
mq.addEventListener("change", () => { if (settings.mode === "system") applySettings(); });
function applySettings() {
  const light = settings.mode === "light" || (settings.mode === "system" && !mq.matches);
  document.body.classList.toggle("light", light);
  document.body.classList.toggle("compact", settings.compact);
  document.body.classList.toggle("no-motion", !settings.motion);
  const a = ACCENTS[settings.accent] || ACCENTS.purple;
  document.documentElement.style.setProperty("--accent", a[0]);
  document.documentElement.style.setProperty("--accent-rgb", a[1]);
  document.documentElement.style.setProperty("--accent2", settings.accent === "cyan" ? "#a78bfa" : "#22d3ee");
  $$(".seg-btn[data-mode]").forEach(b => b.classList.toggle("active", b.dataset.mode === settings.mode));
  // v9: quick theme switch in the top bar, browser chrome colour, chess board theme
  const themeBtn = $("#themeBtn"), themeTip = light ? "Switch to dark mode" : "Switch to light mode";
  themeBtn.textContent = light ? "🌙" : "☀️";
  themeBtn.title = themeTip; themeBtn.setAttribute("aria-label", themeTip);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#f1f3fa" : "#090b14");
  const boardId = has(CHESS_BOARDS, settings.board) ? settings.board : "classic";
  document.documentElement.style.setProperty("--sq-light", CHESS_BOARDS[boardId].light);
  document.documentElement.style.setProperty("--sq-dark", CHESS_BOARDS[boardId].dark);
  document.body.classList.toggle("no-legal-dots", settings.legal === false);
  $$("#boardThemes [data-board]").forEach(b => { const on = b.dataset.board === boardId; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); });
  $("#legalToggle").checked = settings.legal !== false;
  $("#compactToggle").checked = settings.compact;
  $("#motionToggle").checked = settings.motion;
  $("#soundToggle").checked = settings.sound;
  $$(".accent-choice").forEach(b => b.classList.toggle("active", b.dataset.color === settings.accent));
}
function saveSettings() { write("sgSettings", settings); applySettings(); }
 $$(".seg-btn[data-mode]").forEach(b => b.addEventListener("click", () => { settings.mode = b.dataset.mode; saveSettings(); }));
 $("#themeBtn").addEventListener("click", () => { settings.mode = document.body.classList.contains("light") ? "dark" : "light"; saveSettings(); });
 $("#compactToggle").addEventListener("change", (e) => { settings.compact = e.target.checked; saveSettings(); });
 $("#motionToggle").addEventListener("change", (e) => { settings.motion = e.target.checked; saveSettings(); });
 $("#soundToggle").addEventListener("change", (e) => { settings.sound = e.target.checked; saveSettings(); if (settings.sound) Sound.play(660, .1); });
 $("#testSound").addEventListener("click", () => Sound.win());
 $$(".accent-choice").forEach(b => b.addEventListener("click", () => { settings.accent = b.dataset.color; saveSettings(); toast("Accent colour updated"); }));
 $("#resetAppearance").addEventListener("click", () => {
  settings = { mode:"dark", accent:"purple", compact:false, motion:true, sound:true, board:"classic", legal:true };
  saveSettings(); toast("Default appearance restored");
});
 // v10: Reset asks twice on the button itself, because a browser pop-up question does not appear inside a preview frame.
 // The second click counts only after 0.7 s (so a double-click cannot erase anything) and within 5 s.
 let resetArmed = 0, resetTimer = 0;
 $("#resetScores").addEventListener("click", (e) => {
  const b = e.currentTarget, now = performance.now();
  if (!resetArmed) {
    resetArmed = now; b.textContent = "Sure? Click again to erase";
    toast("Click again within 5 seconds to erase this profile's SI Coins, passes and scores.", 5000);
    resetTimer = setTimeout(() => { resetArmed = 0; b.textContent = "Reset"; }, 5000);
    return;
  }
  if (now - resetArmed < 700) return;
  clearTimeout(resetTimer); resetArmed = 0; b.textContent = "Reset";
  scores = { played:0, best:{}, history:[], coins:0, passes:[], inv:{ boost:0, life:0 } };
  saveScores(); pushOnline(); renderAll(); toast("Progress reset");
});
 $("#exportBtn").addEventListener("click", () => {
  if (BOXED && self.origin === "null") return toast("A file cannot be downloaded from inside this preview window. Open the site in your own browser to export.", 5000);   // a sandboxed frame blocks downloads without a word
  const data = JSON.stringify({ app:"solli-games", version:9, scores, settings, user: activeUser() }, null, 2);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  a.download = "solli-games-progress.json"; a.click();
  URL.revokeObjectURL(a.href);
  toast("Progress exported ⬇");
});
 $("#importBtn").addEventListener("click", () => $("#importInput").click());
 $("#importInput").addEventListener("change", (e) => {
  const file = e.target.files[0]; e.target.value = "";
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const d = JSON.parse(reader.result);
      // v9: profile first. Scores are stored per profile, so saving them before switching put the imported
      // progress on the previous profile (usually Guest) and the imported player showed 0 coins.
      if (d.user && typeof d.user === "object" && d.user.id && !sessionUser) { user = d.user; persistUser(); }
      if (d.scores && typeof d.scores === "object") { scores = d.scores; saveScores(); }
      if (d.settings && typeof d.settings === "object") { settings = Object.assign(settings, d.settings); saveSettings(); }
      loadScores(); applySettings(); updateAccountUI(); renderAll();
      toast("Progress imported ✔");
    } catch { toast("That file could not be read."); }
  };
  reader.readAsText(file);
});

/* ---------- Solo game registry ---------- */
const RUNNERS = { bluelock:gameBlueLock, geometry:gameGeometry, snake:gameSnake, simon:gameSimon, memory:gameMemory, reaction:gameReaction, number:gameNumber, math:gameMath, rps:gameRPS, tictactoe:gameTicTacToe, scramble:gameScramble, merge2048:game2048, flappy:gameFlappy, mole:gameMole };
function openGame(id) {
  if (id === "chess") return goPage("chess"); // v9: chess has its own page — every chess card links there
  const g = GAMES.find(x => x.id === id);
  if (!g || !RUNNERS[id]) return;
  clearTimers();
  if (gameCleanup) { gameCleanup(); gameCleanup = null; }
  currentGame = id;
  heartbeat();
  $("#modalTitle").textContent = g.title;
  $("#modalIntro").textContent = g.description;
  $("#gameMount").innerHTML = "";
  $("#gameModal .modal").classList.toggle("wide", id === "bluelock" || id === "geometry");   // v10: the two action games get a wider window
  openModal("gameModal");
  RUNNERS[id]();
}

/* ---------- v10: helpers shared by the solo games ---------- */
function crispCanvas(cv, w, h) {            // sharp drawing on high-density screens; the context keeps working in w × h units
  const k = Math.min(2, window.devicePixelRatio || 1), ctx = cv.getContext("2d");
  cv.width = Math.round(w * k); cv.height = Math.round(h * k); ctx.setTransform(k, 0, 0, k, 0, 0);
  return ctx;
}
const hasTouch = () => matchMedia("(any-pointer:coarse)").matches;      // a touch screen: the on-screen arrow pad is shown (see style.css) and the hints talk about fingers
function onSwipe(el, fn, signal, once) {    // finger (or mouse) swipes on an element → fn("up" | "down" | "left" | "right")
  let s = null;                              // once = one call per swipe (2048); otherwise a long drag can turn several times (Serpentix)
  el.addEventListener("pointerdown", (e) => { s = [e.clientX, e.clientY]; }, { signal });
  el.addEventListener("pointermove", (e) => {
    if (!s) return;
    const dx = e.clientX - s[0], dy = e.clientY - s[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    s = once ? null : [e.clientX, e.clientY];
    fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
  }, { signal });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(ev, () => { s = null; }, { signal });
}
// One end-of-round card for every solo game: coins earned, score, personal best and "Play again".
let roundAgain = null;
function hideRoundCard() { document.getElementById("roundCard")?.remove(); roundAgain = null; }
function showRoundCard(r) {
  hideRoundCard();
  const mount = document.getElementById("gameMount");
  if (currentGame !== r.id || !mount) return;                       // only while that game is open in the game window
  const stage = mount.querySelector(".runner-wrap, .bl-stage");      // canvas games: the card sits on top of the stage
  const card = document.createElement("div");
  card.id = "roundCard"; card.setAttribute("role", "status");
  card.className = "round-card" + (stage ? " over" : "") + (r.isPB ? " pb" : "") + (r.late ? " late" : "");
  const boosts = [r.twice ? "Golden Multiplier ×2" : "", r.surge ? "Coin Surge ×2" : ""].filter(Boolean).join(" · ");
  card.innerHTML = `
    <div class="rc-tag">${r.isPB ? "🏆 NEW PERSONAL BEST" : r.pts > 0 ? "ROUND COMPLETE" : "ROUND OVER"}</div>
    <div class="rc-coins">${coin(22)}<b>+${r.earned.toLocaleString()}</b><span>SI Coins</span></div>
    <p class="rc-result">${escapeHTML(r.result)}</p>
    <div class="rc-stats"><span>Score <b>${r.pts.toLocaleString()}</b></span><span>Best <b>${r.best.toLocaleString()}</b></span>${boosts ? `<span>${boosts}</span>` : ""}</div>
    <div class="game-controls"><button class="btn btn-primary" id="roundAgain">Play again ↻</button><button class="btn" id="roundClose">Close</button></div>`;
  (stage || mount).appendChild(card);
  roundAgain = typeof r.again === "function" ? r.again : () => RUNNERS[r.id]?.();
  card.querySelector("#roundAgain").addEventListener("click", () => { const go = roundAgain; hideRoundCard(); go?.(); });
  card.querySelector("#roundClose").addEventListener("click", () => closeModal("gameModal"));
  if (!stage) {
    card.scrollIntoView({ block: "nearest" });
    // "Play again" takes the keyboard focus a moment later. If it took it at once, the very press that ended the round could land on it and restart.
    const btn = card.querySelector("#roundAgain");
    setTimeout(() => { if (btn.isConnected) btn.focus({ preventScroll: true }); }, 400);
  }
}

/* ---------- Grandmaster Chess (full rules + engine AI) ---------- */
/* Board model: 64 squares, index 0 = a8 (top-left from White), 63 = h1.
   Pieces: "PNBRQK" = White, "pnbrqk" = Black, null = empty. */
const CHESS_VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const CHESS_PST = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]
};
const chRow = (sq) => Math.floor(sq / 8), chCol = (sq) => sq % 8;
const chName = (sq) => "abcdefgh"[chCol(sq)] + (8 - chRow(sq));
const chColor = (p) => (p ? (p === p.toUpperCase() ? "w" : "b") : null);
const chOpp = (c) => (c === "w" ? "b" : "w");
const chType = (p) => p.toLowerCase();

function chessStartState() {
  const b = Array(64).fill(null);
  const back = ["r", "n", "b", "q", "k", "b", "n", "r"];
  for (let c = 0; c < 8; c++) { b[c] = back[c]; b[8 + c] = "p"; b[48 + c] = "P"; b[56 + c] = back[c].toUpperCase(); }
  return { b, turn: "w", castle: { K: true, Q: true, k: true, q: true }, ep: -1, half: 0, full: 1 };
}
function chKingSq(b, color) {
  const k = color === "w" ? "K" : "k";
  for (let i = 0; i < 64; i++) if (b[i] === k) return i;
  return -1;
}
function chAttacked(b, sq, by) {
  const r = chRow(sq), c = chCol(sq);
  const pawn = by === "w" ? "P" : "p";
  const pr = by === "w" ? r + 1 : r - 1; // white pawns attack upward (row-1), so a white attacker sits one row below the target
  for (const dc of [-1, 1]) { const cc = c + dc; if (pr >= 0 && pr < 8 && cc >= 0 && cc < 8 && b[pr * 8 + cc] === pawn) return true; }
  const knight = by === "w" ? "N" : "n";
  for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === knight) return true;
  }
  const king = by === "w" ? "K" : "k";
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === king) return true;
  }
  const diag = by === "w" ? ["B", "Q"] : ["b", "q"], ortho = by === "w" ? ["R", "Q"] : ["r", "q"];
  for (const [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
    let rr = r + dr, cc = c + dc;
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
      const p = b[rr * 8 + cc];
      if (p) { if (diag.includes(p)) return true; break; }
      rr += dr; cc += dc;
    }
  }
  for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
    let rr = r + dr, cc = c + dc;
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
      const p = b[rr * 8 + cc];
      if (p) { if (ortho.includes(p)) return true; break; }
      rr += dr; cc += dc;
    }
  }
  return false;
}
const chInCheck = (st, color) => chAttacked(st.b, chKingSq(st.b, color), chOpp(color));

function chPseudoMoves(st) {
  const moves = [], b = st.b, me = st.turn, foe = chOpp(me);
  const add = (from, to, extra) => moves.push(Object.assign({ from, to, piece: b[from], captured: b[to] || null }, extra || {}));
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (!p || chColor(p) !== me) continue;
    const r = chRow(sq), c = chCol(sq), t = chType(p);
    if (t === "p") {
      const dir = me === "w" ? -1 : 1, startRow = me === "w" ? 6 : 1, promoRow = me === "w" ? 0 : 7;
      const oneR = r + dir;
      if (oneR >= 0 && oneR < 8 && !b[oneR * 8 + c]) {
        const to = oneR * 8 + c;
        if (oneR === promoRow) for (const pr of ["q", "r", "b", "n"]) add(sq, to, { promo: me === "w" ? pr.toUpperCase() : pr });
        else add(sq, to);
        const twoR = r + dir * 2;
        if (r === startRow && !b[twoR * 8 + c]) add(sq, twoR * 8 + c, { double: true });
      }
      for (const dc of [-1, 1]) {
        const cc = c + dc, rr = r + dir;
        if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
        const to = rr * 8 + cc, target = b[to];
        if (target && chColor(target) === foe) {
          if (rr === promoRow) for (const pr of ["q", "r", "b", "n"]) add(sq, to, { promo: me === "w" ? pr.toUpperCase() : pr });
          else add(sq, to);
        } else if (to === st.ep) add(sq, to, { ep: true, captured: me === "w" ? "p" : "P" });
      }
    } else if (t === "n" || t === "k") {
      const offs = t === "n" ? [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]] : [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
      for (const [dr, dc] of offs) {
        const rr = r + dr, cc = c + dc;
        if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
        const to = rr * 8 + cc;
        if (!b[to] || chColor(b[to]) === foe) add(sq, to);
      }
      if (t === "k") {
        const home = me === "w" ? 60 : 4, enemy = foe;
        if (sq === home && !chInCheck(st, me)) {
          const kSide = me === "w" ? "K" : "k", qSide = me === "w" ? "Q" : "q";
          const rookK = me === "w" ? "R" : "r";
          if (st.castle[kSide] && b[home + 3] === rookK && !b[home + 1] && !b[home + 2] &&
              !chAttacked(b, home + 1, enemy) && !chAttacked(b, home + 2, enemy)) add(sq, home + 2, { castle: "K" });
          if (st.castle[qSide] && b[home - 4] === rookK && !b[home - 1] && !b[home - 2] && !b[home - 3] &&
              !chAttacked(b, home - 1, enemy) && !chAttacked(b, home - 2, enemy)) add(sq, home - 2, { castle: "Q" });
        }
      }
    } else {
      const dirs = t === "b" ? [[-1,-1],[-1,1],[1,-1],[1,1]] : t === "r" ? [[-1,0],[1,0],[0,-1],[0,1]] : [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const to = rr * 8 + cc;
          if (!b[to]) add(sq, to);
          else { if (chColor(b[to]) === foe) add(sq, to); break; }
          rr += dr; cc += dc;
        }
      }
    }
  }
  return moves;
}
function chMake(st, m) {
  const b = st.b.slice();
  const piece = b[m.from];
  b[m.from] = null;
  if (m.ep) b[chRow(m.from) * 8 + chCol(m.to)] = null;
  b[m.to] = m.promo || piece;
  if (m.castle === "K") { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = null; }
  if (m.castle === "Q") { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = null; }
  const castle = Object.assign({}, st.castle);
  if (piece === "K") { castle.K = false; castle.Q = false; }
  if (piece === "k") { castle.k = false; castle.q = false; }
  if (m.from === 63 || m.to === 63) castle.K = false;
  if (m.from === 56 || m.to === 56) castle.Q = false;
  if (m.from === 7 || m.to === 7) castle.k = false;
  if (m.from === 0 || m.to === 0) castle.q = false;
  const isPawn = chType(piece) === "p";
  return {
    b, turn: chOpp(st.turn), castle,
    ep: m.double ? (m.from + m.to) / 2 : -1,
    half: (isPawn || m.captured) ? 0 : st.half + 1,
    full: st.turn === "b" ? st.full + 1 : st.full
  };
}
function chLegal(st) {
  return chPseudoMoves(st).filter((m) => {
    const ns = chMake(st, m);
    return !chAttacked(ns.b, chKingSq(ns.b, st.turn), ns.turn);
  });
}
function chEval(st) { // from White's perspective
  let score = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = st.b[sq];
    if (!p) continue;
    const t = chType(p), r = chRow(sq);
    const pst = chColor(p) === "w" ? CHESS_PST[t][sq] : CHESS_PST[t][(7 - r) * 8 + chCol(sq)];
    const v = CHESS_VAL[t] + pst;
    score += chColor(p) === "w" ? v : -v;
  }
  return score;
}
function chSearch(st, depth, alpha, beta, ply) {
  if (depth === 0) return st.turn === "w" ? chEval(st) : -chEval(st);
  const moves = chLegal(st);
  if (!moves.length) return chInCheck(st, st.turn) ? -100000 + ply : 0;
  if (st.half >= 100) return 0;
  moves.sort((a, b2) => ((b2.captured ? CHESS_VAL[chType(b2.captured)] : 0) - (a.captured ? CHESS_VAL[chType(a.captured)] : 0)));
  let best = -Infinity;
  for (const m of moves) {
    const score = -chSearch(chMake(st, m), depth - 1, -beta, -alpha, ply + 1);
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}
function chBestMove(st, difficulty) {
  const moves = chLegal(st);
  if (!moves.length) return null;
  const depth = difficulty === "hard" ? 3 : difficulty === "medium" ? 2 : 1;
  const scored = moves.map((m) => ({ m, s: -chSearch(chMake(st, m), depth - 1, -Infinity, Infinity, 1) + Math.random() * 4 }));
  scored.sort((a, b2) => b2.s - a.s);
  if (difficulty === "easy" && scored.length > 1 && Math.random() < 0.55) {
    const pool = scored.slice(0, Math.min(5, scored.length));
    return pool[rand(0, pool.length - 1)].m;
  }
  return scored[0].m;
}
function chSAN(st, move, legalBefore) {
  let san = "";
  if (move.castle === "K") san = "O-O";
  else if (move.castle === "Q") san = "O-O-O";
  else {
    const t = chType(move.piece);
    const dest = chName(move.to);
    if (t === "p") {
      san = move.captured ? "abcdefgh"[chCol(move.from)] + "x" + dest : dest;
      if (move.promo) san += "=" + chType(move.promo).toUpperCase();
    } else {
      const others = legalBefore.filter((x) => x.to === move.to && x.from !== move.from && chType(x.piece) === t);
      let dis = "";
      if (others.length) {
        const sameFile = others.some((x) => chCol(x.from) === chCol(move.from));
        const sameRank = others.some((x) => chRow(x.from) === chRow(move.from));
        if (!sameFile) dis = "abcdefgh"[chCol(move.from)];
        else if (!sameRank) dis = String(8 - chRow(move.from));
        else dis = chName(move.from);
      }
      san = t.toUpperCase() + dis + (move.captured ? "x" : "") + dest;
    }
  }
  const ns = chMake(st, move);
  if (chInCheck(ns, ns.turn)) san += chLegal(ns).length ? "+" : "#";
  return san;
}
function chInsufficient(st) {
  const rest = st.b.filter((p) => p && chType(p) !== "k");
  if (!rest.length) return true;
  if (rest.length === 1 && ["b", "n"].includes(chType(rest[0]))) return true;
  return false;
}
function chPosKey(st) {
  return st.b.map((p) => p || ".").join("") + st.turn + (st.castle.K ? "K" : "") + (st.castle.Q ? "Q" : "") + (st.castle.k ? "k" : "") + (st.castle.q ? "q" : "") + st.ep;
}

/* --- v9 chess extras: FEN loader, move strings, mate finder (puzzles) and opening book --- */
const chSq = (name) => "abcdefgh".indexOf(name[0]) + (8 - Number(name[1])) * 8;
const chMoveStr = (m) => chName(m.from) + chName(m.to) + (m.promo ? chType(m.promo) : "");
function chFindMove(st, str) { // "e2e4" / "e7e8q" -> matching legal move, or null
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(str || "")) return null;
  const from = chSq(str.slice(0, 2)), to = chSq(str.slice(2, 4)), promo = str[4] || "q";
  return chLegal(st).find((m) => m.from === from && m.to === to && (!m.promo || chType(m.promo) === promo)) || null;
}
function chessFromFEN(fen) {
  const parts = String(fen).trim().split(/\s+/);
  const b = Array(64).fill(null);
  let sq = 0;
  for (const ch of parts[0]) {
    if (ch === "/") continue;
    if (ch >= "1" && ch <= "8") sq += Number(ch); else b[sq++] = ch;
  }
  const c = parts[2] || "-", ep = parts[3] || "-";
  return { b, turn: parts[1] === "b" ? "b" : "w",
    castle: { K: c.includes("K"), Q: c.includes("Q"), k: c.includes("k"), q: c.includes("q") },
    ep: ep !== "-" ? chSq(ep) : -1, half: Number(parts[4]) || 0, full: Number(parts[5]) || 1 };
}
function chMateIn(st, n) { // a move that forces checkmate within n moves for the side to move, or null
  for (const m of chLegal(st)) {
    const ns = chMake(st, m), replies = chLegal(ns);
    if (!replies.length) { if (chInCheck(ns, ns.turn)) return m; continue; } // mate now (stalemate does not count)
    if (n > 1 && replies.every((r) => chMateIn(chMake(ns, r), n - 1))) return m;
  }
  return null;
}
/* Opening book: main lines in coordinate notation. The computer follows a random matching line
   for the first few moves so games open differently every time. */
const CHESS_BOOK = [
  "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7", // Ruy Lopez
  "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6", // Italian Game
  "e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 e1g1 d7d6", // Two Knights (quiet)
  "e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 b1c3 f8b4", // Scotch Game
  "e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4 d6d5", // Petrov Defence
  "e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6", // Sicilian Najdorf
  "e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5", // Sicilian Sveshnikov
  "e2e4 c7c5 g1f3 e7e6 d2d4 c5d4 f3d4 b8c6 b1c3 d8c7", // Sicilian Taimanov
  "e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7 e4e5 f6d7", // French Classical
  "e2e4 e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3 d8b6", // French Advance
  "e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6", // Caro-Kann Classical
  "e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3 e7e6 f1e2 c6c5", // Caro-Kann Advance
  "e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6 g1f3 c7c6", // Scandinavian
  "d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8", // Queen's Gambit Declined
  "d2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 e7e6 e2e3 b8d7", // Semi-Slav
  "d2d4 d7d5 c2c4 d5c4 g1f3 g8f6 e2e3 e7e6 f1c4 c7c5", // Queen's Gambit Accepted
  "d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8", // King's Indian
  "d2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8 f1d3 d7d5", // Nimzo-Indian
  "d2d4 g8f6 c2c4 e7e6 g1f3 b7b6 g2g3 c8b7 f1g2 f8e7", // Queen's Indian
  "d2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 c7c5 c2c3 b8c6", // London System
  "d2d4 g8f6 g1f3 g7g6 c1f4 f8g7 e2e3 e8g8 f1e2 d7d6", // London vs King's Indian
  "c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5 c4d5 f6d5", // English Four Knights
  "c2c4 g8f6 b1c3 e7e6 g1f3 d7d5 d2d4 f8e7 c1g5 e8g8", // English -> QGD
  "g1f3 d7d5 d2d4 g8f6 c2c4 e7e6 b1c3 f8e7 c1g5 e8g8", // Reti -> QGD
  "g1f3 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 d2d4 e8g8"  // Reti -> King's Indian
];
function chBookMove(st, played) { // played: move strings so far, from the standard start position
  const prefix = played.join(" ");
  const options = [];
  for (const line of CHESS_BOOK) {
    if (played.length && line !== prefix && !line.startsWith(prefix + " ")) continue;
    const next = line.split(" ")[played.length];
    if (next) options.push(next);
  }
  return options.length ? chFindMove(st, options[rand(0, options.length - 1)]) : null;
}

/* ---------- Grandmaster Chess (UI) ---------- */
/* v9: chess lives on its own page (Chess Arena) instead of the game modal. One controller is
   mounted in #chessMount at a time: chessGame() (vs computer / 2 players) or chessPuzzle()
   (mate-in-1/2 trainer). Both draw through chessBoardWidget(). Controllers own their timers
   (no later()), so opening or closing another game can never strand the computer's move. */
const CHESS_NAMES = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const CHESS_CPU = {
  easy:   { label: "Easy",   rating: 600,  win: 100 },
  medium: { label: "Medium", rating: 1000, win: 200 },
  hard:   { label: "Hard",   rating: 1400, win: 350 }
};
/* Original piece artwork (45×45 viewBox). Fill and outline colours come from CSS (.piece-w / .piece-b),
   so the pieces look the same on every device — no dependence on the system's chess font or emoji. */
const CHESS_PIECE_SVG = {
  p: `<path d="M19.2 21.5c0 6-4.6 7.6-5.9 14.5h18.4c-1.3-6.9-5.9-8.5-5.9-14.5z"/><rect x="16.8" y="19.6" width="11.4" height="3.4" rx="1.7"/><circle cx="22.5" cy="13.4" r="5.9"/><rect x="10.5" y="35.5" width="24" height="4.5" rx="2.25"/>`,
  r: `<path d="M15.8 20h13.4l1.3 15.5h-16z"/><path d="M11.5 8.5h5v3.2h3.5v-3.2h5v3.2h3.5v-3.2h5v8.3l-3.3 3.2h-15.4l-3.3-3.2z"/><rect x="10" y="35.5" width="25" height="4.5" rx="2.25"/><path d="M14.8 16.8h15.4" fill="none" stroke="currentColor" stroke-width="1.2"/>`,
  n: `<path d="M14.5 35.5c0-5.2 2.7-7.8 5.3-10.6 0.9-1 0.7-2.3-0.5-2.5-2-0.4-3.9 1.3-5.8 2.5-1.5 0.9-3.2 0.1-3.6-1.5-0.4-1.7 0.4-3.3 1.8-4.8 2.5-2.6 4.7-5.7 7.1-8.7 1-1.3 2.4-2.2 3.9-2.6l1.3-3.1 2.5 3.7c5 2.2 8.3 7.8 8.3 14.9 0 4.5-0.8 8.7-1.1 12.7z"/><rect x="10" y="35.5" width="25" height="4.5" rx="2.25"/><circle cx="19.6" cy="14.3" r="1.25" fill="currentColor" stroke="none"/><path d="M27.3 11.8c3.3 3.1 4.6 8.2 4.3 14" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M11.9 22.2l0.8 0.5" fill="none" stroke="currentColor" stroke-width="1.2"/>`,
  b: `<path d="M18.5 29.5c0 3.3-3.5 3.8-5 6h18c-1.5-2.2-5-2.7-5-6z"/><path d="M22.5 8.8c-5.5 4.6-7.7 10.3-6.3 14.9 0.9 2.9 3.3 4.3 6.3 4.3s5.4-1.4 6.3-4.3c1.4-4.6-0.8-10.3-6.3-14.9z"/><rect x="16.3" y="26.8" width="12.4" height="3.3" rx="1.65"/><circle cx="22.5" cy="6.7" r="2.2"/><rect x="10" y="35.5" width="25" height="4.5" rx="2.25"/><path d="M25 13.8l-4.2 6.2" fill="none" stroke="currentColor" stroke-width="1.5"/>`,
  q: `<path d="M9 13.5l4.3 15.5h18.4l4.3-15.5-5.6 8.3-1.5-11.3-4.3 10.9-2.1-12.4-2.1 12.4-4.3-10.9-1.5 11.3z"/><path d="M13.3 29c0.7 2.2 0.4 4.4-0.8 6.5h20c-1.2-2.1-1.5-4.3-0.8-6.5z"/><circle cx="9" cy="12" r="2.1"/><circle cx="16.1" cy="9.2" r="2.1"/><circle cx="22.5" cy="7.7" r="2.1"/><circle cx="28.9" cy="9.2" r="2.1"/><circle cx="36" cy="12" r="2.1"/><rect x="9.5" y="35.5" width="26" height="4.5" rx="2.25"/><path d="M14.2 30.6h16.6" fill="none" stroke="currentColor" stroke-width="1.2"/>`,
  k: `<path d="M21.2 3.5h2.6v2.6h2.8v2.6h-2.8v4.3h-2.6v-4.3h-2.8v-2.6h2.8z"/><path d="M12.3 29.5c-4.2-5.2-3.3-13.5 3.6-13.5 3.3 0 5.6 2 6.6 5 1-3 3.3-5 6.6-5 6.9 0 7.8 8.3 3.6 13.5z"/><path d="M22.5 12.5l3.2 4.2-3.2 5.3-3.2-5.3z"/><path d="M12.3 29.5c0.8 2 0.6 4-0.3 6h21c-0.9-2-1.1-4-0.3-6z"/><rect x="9.5" y="35.5" width="26" height="4.5" rx="2.25"/><path d="M13.2 31h18.6" fill="none" stroke="currentColor" stroke-width="1.2"/>`
};
document.body.insertAdjacentHTML("afterbegin",
  `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden">${
    Object.keys(CHESS_PIECE_SVG).map((t) => `<symbol id="cp-${t}" viewBox="0 0 45 45"><g stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${CHESS_PIECE_SVG[t]}</g></symbol>`).join("")}</svg>`);
function chPieceHTML(p, cls = "chess-piece") {
  return `<svg class="${cls} piece-${chColor(p)}" viewBox="0 0 45 45" aria-hidden="true" focusable="false"><use href="#cp-${chType(p)}"/></svg>`;
}

/* Mate puzzles. Every position was machine-checked: exactly one first move forces mate in `mate` moves. */
const CHESS_PUZZLES = [
  { id: "fools", title: "Fool's Mate", mate: 1, fen: "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2",
    note: "White's f- and g-pawn moves opened the e1–h4 diagonal, and nothing can block or capture the queen. The fastest checkmate in chess." },
  { id: "scholars", title: "Scholar's Mate", mate: 1, fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
    note: "The queen takes on f7 with the bishop on c4 behind her, so the king cannot capture. f7 is the weakest square in the opening." },
  { id: "backrank", title: "Back-Rank Mate", mate: 1, fen: "6k1/5ppp/8/8/8/8/1q3PPP/4R1K1 w - - 0 1",
    note: "The king is boxed in by its own pawns, so a rook check on the back rank is mate. Always give your king an escape square!" },
  { id: "lolli", title: "Lolli's Mate", mate: 1, fen: "r4rk1/5p1p/5PpQ/8/8/8/q4PPP/3R2K1 w - - 0 1",
    note: "The pawn on f6 protects g7, so the queen lands there and the king cannot take her." },
  { id: "greco", title: "Greco's Mate", mate: 1, fen: "r6k/6p1/8/8/2B5/8/1q3PPP/3Q2K1 w - - 0 1",
    note: "The bishop covers g8 and the king's own pawn blocks g7, so a queen check on the h-file is mate." },
  { id: "arabian", title: "Arabian Mate", mate: 1, fen: "7k/1R6/5N2/6p1/8/2q5/r4PPP/6K1 w - - 0 1",
    note: "The knight on f6 guards g8 and protects the rook on h7 — rook and knight trap a king in the corner." },
  { id: "breakthrough", title: "Back-Rank Breakthrough", mate: 2, fen: "5rk1/5ppp/8/2Q3B1/8/8/rq3PPP/3R2K1 w - - 0 1",
    note: "The queen sacrifice removes the back-rank defender. After Kxf8 the rook mates on d8, because the bishop on g5 covers e7." },
  { id: "smothered", title: "Smothered Mate", mate: 2, fen: "r4r1k/pp4pp/7N/8/2Q5/8/3q1PPP/6K1 w - - 0 1",
    note: "The queen sacrifice forces the rook to g8, burying the king behind its own pieces — then the knight mates from f7." },
  { id: "legal", title: "Légal's Mate", mate: 2, fen: "rn1qkbnr/ppp2p1p/3p2p1/4N3/2B1P3/2N5/PPPP1PPP/R1BbK2R w KQkq - 0 6",
    note: "White gave up the queen on purpose: Bxf7+ drives the king to e7, and the second knight mates from d5." },
  { id: "anastasia", title: "Anastasia's Mate", mate: 2, fen: "r4r1k/pp2N1pp/8/8/8/3Q1R2/q4PPP/6K1 w - - 0 1",
    note: "The queen sacrifice drags the king to h7. The knight on e7 guards g8 and g6, so the rook mates on the h-file." },
  { id: "boden", title: "Boden's Mate", mate: 2, fen: "2kr4/pp1n1ppp/2p5/8/5B2/5Q2/4BPPP/6K1 w - - 0 1",
    note: "The queen sacrifice rips open the a6–c8 diagonal, and two criss-crossing bishops mate a king hemmed in by its own rook and knight." },
  { id: "opera", title: "The Opera Game", mate: 2, fen: "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16",
    note: "Paul Morphy's famous finish from 1858: the queen sacrifice pulls the knight away from d7, and the rook mates on d8 backed by the bishop." }
];

/* --- Chess record: W/D/L, streak, Arena rating and solved puzzles live inside the player's scores --- */
function chessStats() {
  const c = Object.assign({ w: 0, d: 0, l: 0, streak: 0, bestStreak: 0, rating: 800, peak: 800, puzzles: {} }, scores.chess);
  if (!c.puzzles || typeof c.puzzles !== "object") c.puzzles = {};
  for (const k of ["w", "d", "l", "streak", "bestStreak"]) c[k] = Math.max(0, Math.round(Number(c[k]) || 0));
  c.rating = Math.max(100, Math.round(Number(c.rating) || 800));
  c.peak = Math.max(c.rating, Math.round(Number(c.peak) || 0));
  scores.chess = c;
  return c;
}
function chessRank(r) {
  return r >= 1700 ? "Grandmaster" : r >= 1500 ? "Master" : r >= 1300 ? "Expert" : r >= 1100 ? "Tactician" : r >= 900 ? "Club player" : "Novice";
}
function chessRecordResult(kind, difficulty) { // kind: "win" | "draw" | "loss" vs the computer. Returns the rating change.
  const c = chessStats(), before = c.rating;
  const expected = 1 / (1 + Math.pow(10, (CHESS_CPU[difficulty].rating - before) / 400)); // Elo formula, K = 32
  const result = kind === "win" ? 1 : kind === "draw" ? 0.5 : 0;
  c.rating = Math.max(100, before + Math.round(32 * (result - expected)));
  c.peak = Math.max(c.peak, c.rating);
  if (kind === "win") { c.w++; c.streak++; c.bestStreak = Math.max(c.bestStreak, c.streak); }
  else { if (kind === "draw") c.d++; else c.l++; c.streak = 0; }
  saveScores();
  return c.rating - before;
}

/* --- Board widget: draws a position and turns clicks / keyboard into legal moves --- */
/* api: { st(), orient(), canMove(), marks() -> { last, hintFrom, hintTo, wrong }, onMove(move) } */
function chessBoardWidget(wrap, api) {
  wrap.innerHTML = `
    <div class="chess-board" id="chBoard" role="grid" aria-label="Chess board"></div>
    <div class="chess-promo hidden" id="chPromo">
      <div class="chess-promo-title">Promote to</div>
      <div class="chess-promo-btns" id="chPromoBtns"></div>
      <button class="btn btn-small" id="chPromoCancel" type="button">Cancel</button>
    </div>`;
  const board = wrap.querySelector(".chess-board"), promoEl = wrap.querySelector(".chess-promo"), promoBtns = wrap.querySelector(".chess-promo-btns");
  let selected = -1, selMoves = [], promo = null;

  function clear() { selected = -1; selMoves = []; promo = null; promoEl.classList.add("hidden"); }
  function render(landSq = -1) {
    const st = api.st(), orient = api.orient(), mk = api.marks();
    const checkSq = chInCheck(st, st.turn) ? chKingSq(st.b, st.turn) : -1;
    const targets = {};
    selMoves.forEach((m) => { targets[m.to] = m; });
    const focused = board.contains(document.activeElement) ? document.activeElement.dataset.sq : null;
    let html = "";
    for (let dr = 0; dr < 8; dr++) {
      for (let dc = 0; dc < 8; dc++) {
        const r = orient === "w" ? dr : 7 - dr, c = orient === "w" ? dc : 7 - dc;
        const sq = r * 8 + c, p = st.b[sq];
        const cls = ["chess-sq", (r + c) % 2 === 0 ? "light" : "dark"];
        let label = `${chName(sq)}, ${p ? (chColor(p) === "w" ? "white " : "black ") + CHESS_NAMES[chType(p)] : "empty"}`;
        if (sq === selected) { cls.push("selected"); label += ", selected"; }
        if (mk.last && (sq === mk.last.from || sq === mk.last.to)) cls.push("last-move");
        if (sq === landSq) cls.push("landed");
        if (sq === checkSq) { cls.push("in-check"); label += ", in check"; }
        if (sq === mk.hintFrom || sq === mk.hintTo) { cls.push("hint-sq"); label += ", hint"; }
        if (sq === mk.wrong) cls.push("wrong-sq");
        if (targets[sq]) { cls.push(targets[sq].captured ? "capture-target" : "move-target"); label += targets[sq].captured ? ", capture available" : ", move available"; }
        const rank = dc === 0 ? `<span class="chess-coord rank">${8 - r}</span>` : "";
        const file = dr === 7 ? `<span class="chess-coord file">${"abcdefgh"[c]}</span>` : "";
        html += `<button type="button" class="${cls.join(" ")}" data-sq="${sq}" role="gridcell" aria-label="${label}">${rank}${file}${p ? chPieceHTML(p) : ""}</button>`;
      }
    }
    board.innerHTML = html;
    if (focused !== null) board.querySelector(`[data-sq="${focused}"]`)?.focus(); // keep keyboard focus across re-renders
  }
  function showPromo() {
    promoBtns.innerHTML = ["q", "r", "b", "n"].map((t) =>
      `<button type="button" class="chess-promo-btn" data-promo="${t}" aria-label="Promote to ${CHESS_NAMES[t]}">${chPieceHTML(promo.color === "w" ? t.toUpperCase() : t)}</button>`).join("");
    promoEl.classList.remove("hidden");
  }
  board.addEventListener("click", (e) => {
    const cell = e.target.closest("[data-sq]");
    if (!cell || promo || !api.canMove()) return;
    const st = api.st(), sq = Number(cell.dataset.sq);
    if (selected >= 0 && sq !== selected) {
      const options = selMoves.filter((m) => m.to === sq);
      if (options.length) {
        if (options[0].promo) { promo = { to: sq, color: st.turn }; showPromo(); return; }
        clear();
        api.onMove(options[0]);
        return;
      }
    }
    const p = st.b[sq];
    if (p && chColor(p) === st.turn && sq !== selected) {
      selected = sq;
      selMoves = chLegal(st).filter((m) => m.from === sq);
      Sound.play(440, .04, "sine", .03);
    } else { selected = -1; selMoves = []; }
    render();
  });
  board.addEventListener("keydown", (e) => { // arrow keys walk the board; Enter / Space click the focused square
    const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    const cell = e.target.closest("[data-sq]");
    if (!step || !cell) return;
    e.preventDefault();
    const cells = [...board.children], i = cells.indexOf(cell);
    const r = Math.floor(i / 8) + step[0], c = (i % 8) + step[1];
    if (r >= 0 && r < 8 && c >= 0 && c < 8) cells[r * 8 + c].focus();
  });
  promoEl.addEventListener("click", (e) => {
    if (e.target.closest("#chPromoCancel")) { promo = null; promoEl.classList.add("hidden"); return; }
    const b = e.target.closest("[data-promo]");
    if (!b || !promo) return;
    const piece = promo.color === "w" ? b.dataset.promo.toUpperCase() : b.dataset.promo;
    const move = selMoves.find((m) => m.to === promo.to && m.promo === piece);
    clear();
    if (move) api.onMove(move); else render();
  });
  return { render, clear };
}

/* --- Play: vs computer (3 levels, opening book) or 2 players on one device --- */
function chessGame(mount) {
  const saved = read("sgChess", null) || {};
  let mode = saved.mode === "2p" ? "2p" : "cpu";
  let difficulty = has(CHESS_CPU, saved.difficulty) ? saved.difficulty : "medium";
  let colorPref = ["w", "b", "random"].includes(saved.colorPref) ? saved.colorPref : "w";
  let playerColor = "w", orientation = "w";
  let st = chessStartState(), history = [], posCounts = {}; // history: [{ san, move }]
  let over = false, scored = false, aiBusy = false, alive = true;
  let hintFrom = -1, hintTo = -1, hintsUsed = 0, landSq = -1;
  let startedAt = Date.now(), clockTimer = null, aiTimer = null;
  let token = 0; // bumped on every new game / undo, so a computer move scheduled for an old position is ignored
  let pending = null; // a restart waiting for the player's OK: { mode?, difficulty?, colorPref? }

  mount.innerHTML = `
    <div class="chess-wrap">
      <div class="chess-main">
        <div class="chess-player" id="chTopBar"></div>
        <div class="chess-board-wrap" id="chBoardWrap"></div>
        <div class="chess-player" id="chBotBar"></div>
      </div>
      <div class="chess-side">
        <div class="chip-row" id="chModes">
          <button class="filter-btn" data-chmode="cpu">🤖 vs Computer</button>
          <button class="filter-btn" data-chmode="2p">👥 2 Players</button>
        </div>
        <div class="chip-row" id="chDiffs">
          <button class="filter-btn" data-chdiff="easy">Easy</button>
          <button class="filter-btn" data-chdiff="medium">Medium</button>
          <button class="filter-btn" data-chdiff="hard">Hard</button>
        </div>
        <div class="chip-row" id="chColors">
          <button class="filter-btn" data-chcolor="w">Play White</button>
          <button class="filter-btn" data-chcolor="b">Play Black</button>
          <button class="filter-btn" data-chcolor="random">Random</button>
        </div>
        <p class="game-status" id="chStatus" aria-live="polite"></p>
        <div class="chess-clock" id="chClock">⏱ 00:00</div>
        <div class="chess-moves" id="chMoves" aria-label="Move history"></div>
        <div class="game-controls">
          <button class="btn btn-primary" id="chNew">New game ↻</button>
          <button class="btn" id="chUndo">Undo</button>
          <button class="btn" id="chFlip">Flip board</button>
          <button class="btn" id="chHint">Hint</button>
          <button class="btn" id="chResign">Resign</button>
        </div>
        <div class="chess-confirm hidden" id="chConfirm" role="alert">
          <span>Start a new game? The current game will be lost.</span>
          <button class="btn btn-small btn-primary" id="chYes" type="button">Start new</button>
          <button class="btn btn-small" id="chNo" type="button">Keep playing</button>
        </div>
        <p class="game-result" id="chResult" aria-live="polite"></p>
      </div>
    </div>`;
  const q = (s) => mount.querySelector(s);
  const statusEl = q("#chStatus"), resultEl = q("#chResult"), movesEl = q("#chMoves"), clockEl = q("#chClock");
  const widget = chessBoardWidget(q("#chBoardWrap"), {
    st: () => st,
    orient: () => orientation,
    canMove: () => isPlayerTurn(),
    marks: () => ({ last: history.length ? history[history.length - 1].move : null, hintFrom, hintTo, wrong: -1 }),
    onMove: (m) => doMove(m)
  });
  const blip = (...a) => { if (currentPage === "chess") Sound.play(...a); }; // stay quiet if the player wandered off to another page

  function isPlayerTurn() { return !over && !aiBusy && (mode === "2p" || st.turn === playerColor); }
  function hintsLeft() { return hasPass("grandmaster") ? Infinity : Math.max(0, 3 - hintsUsed); }
  function resetPosition() { st = chessStartState(); posCounts = {}; posCounts[chPosKey(st)] = 1; }
  function push(move) { // apply a legal move to the position and the move list
    history.push({ san: chSAN(st, move, chLegal(st)), move });
    st = chMake(st, move);
    const key = chPosKey(st);
    posCounts[key] = (posCounts[key] || 0) + 1;
  }
  function save() { // the unfinished game survives page changes, the Puzzles tab and a browser refresh
    write("sgChess", { v: 1, mode, difficulty, colorPref, playerColor, orientation,
      moves: over ? [] : history.map((h) => chMoveStr(h.move)),
      elapsed: over ? 0 : Date.now() - startedAt, hintsUsed: over ? 0 : hintsUsed });
  }
  function restore() {
    const list = Array.isArray(saved.moves) ? saved.moves : [];
    if (!list.length) return false;
    resetPosition(); history = [];
    for (const str of list) {
      const m = chFindMove(st, str);
      if (!m) { history = []; return false; } // damaged save — start a fresh game instead
      push(m);
    }
    if (!chLegal(st).length || chInsufficient(st) || st.half >= 100 || posCounts[chPosKey(st)] >= 3) { history = []; return false; }
    playerColor = saved.playerColor === "b" ? "b" : "w";
    orientation = saved.orientation === "b" ? "b" : "w";
    hintsUsed = Math.max(0, Number(saved.hintsUsed) || 0);
    startedAt = Date.now() - Math.max(0, Number(saved.elapsed) || 0);
    return true;
  }
  function tick() {
    const s = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
    clockEl.textContent = `⏱ ${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }
  function startClock() { clearInterval(clockTimer); tick(); clockTimer = setInterval(tick, 1000); }
  function stopAI() { token++; clearTimeout(aiTimer); aiTimer = null; aiBusy = false; }

  function capturedInfo() {
    const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    const have = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
    let matW = 0, matB = 0;
    for (const p of st.b) {
      if (!p) continue;
      const t = chType(p);
      if (t === "k") continue;
      have[chColor(p)][t]++;
      if (chColor(p) === "w") matW += CHESS_VAL[t]; else matB += CHESS_VAL[t];
    }
    const takenByWhite = [], takenByBlack = [];
    for (const t of ["q", "r", "b", "n", "p"]) {
      for (let i = 0; i < start[t] - have.b[t]; i++) takenByWhite.push(t);
      for (let i = 0; i < start[t] - have.w[t]; i++) takenByBlack.push(t.toUpperCase());
    }
    return { takenByWhite, takenByBlack, diff: Math.round((matW - matB) / 100) };
  }
  function playerBarHTML(color) {
    const cap = capturedInfo();
    const taken = color === "w" ? cap.takenByWhite : cap.takenByBlack; // pieces this side has captured
    const name = mode === "cpu"
      ? (color === playerColor ? "You" : `Computer · ${CHESS_CPU[difficulty].label}`)
      : (color === "w" ? "White" : "Black");
    const diff = color === "w" ? cap.diff : -cap.diff;
    return `<span class="chess-dot ${color}"></span><strong>${name}</strong>
      <span class="chess-caps">${taken.map((p) => chPieceHTML(p, "chess-cap")).join("")}</span>
      ${diff > 0 ? `<span class="chess-mat">+${diff}</span>` : ""}`;
  }
  function renderMoves() {
    if (!history.length) { movesEl.innerHTML = `<div class="chess-moves-empty">No moves yet — White to play.</div>`; return; }
    let html = "";
    for (let i = 0; i < history.length; i += 2) {
      html += `<div class="chess-move-row"><span class="chess-move-num">${i / 2 + 1}.</span><span>${history[i].san}</span><span>${history[i + 1] ? history[i + 1].san : ""}</span></div>`;
    }
    movesEl.innerHTML = html;
    movesEl.scrollTop = movesEl.scrollHeight;
  }
  function render() {
    widget.render(landSq);
    landSq = -1;
    q("#chTopBar").innerHTML = playerBarHTML(chOpp(orientation));
    q("#chBotBar").innerHTML = playerBarHTML(orientation);
    renderMoves();
    mount.querySelectorAll("[data-chmode]").forEach((b) => b.classList.toggle("active", b.dataset.chmode === mode));
    mount.querySelectorAll("[data-chdiff]").forEach((b) => b.classList.toggle("active", b.dataset.chdiff === difficulty));
    mount.querySelectorAll("[data-chcolor]").forEach((b) => b.classList.toggle("active", b.dataset.chcolor === colorPref));
    q("#chDiffs").style.display = mode === "cpu" ? "" : "none";
    q("#chColors").style.display = mode === "cpu" ? "" : "none";
    const left = hintsLeft(), hintBtn = q("#chHint");
    hintBtn.textContent = left === Infinity ? "Hint ∞" : `Hint (${left})`;
    hintBtn.disabled = !isPlayerTurn() || left <= 0;
    q("#chUndo").disabled = !history.length || aiBusy || scored;
    q("#chResign").disabled = over || !history.length;
    q("#chConfirm").classList.toggle("hidden", !pending);
    if (!over) {
      const turnName = st.turn === "w" ? "White" : "Black";
      const check = chInCheck(st, st.turn) ? " — CHECK!" : "";
      statusEl.textContent = mode === "cpu"
        ? (st.turn === playerColor ? `Your move (${turnName})${check}` : `Computer is thinking…${check}`)
        : `${turnName} to move${check}`;
    }
  }
  function endGame(kind, detail, headline) { // kind (vs computer): "win" | "draw" | "loss" from the player's side
    over = true;
    stopAI();
    clearInterval(clockTimer);
    let text = detail;
    if (kind === "win") Sound.win(); else if (kind === "draw") Sound.play(440, .15); else Sound.lose();
    statusEl.textContent = headline;
    if (mode === "cpu" && !scored) {
      scored = true;
      const pts = kind === "win" ? CHESS_CPU[difficulty].win : kind === "draw" ? 50 : 15;
      const delta = chessRecordResult(kind, difficulty);
      text += ` · +${pts} SI base · rating ${delta >= 0 ? "+" : ""}${delta}`;
      resultEl.textContent = text;
      recordScore("chess", pts, `${kind === "win" ? "Victory" : kind === "draw" ? "Draw" : "Defeat"} vs ${difficulty} · ${Math.ceil(history.length / 2)} moves`);
    } else resultEl.textContent = text;
    save();
    render();
  }
  function checkEnd() {
    if (!chLegal(st).length) {
      if (chInCheck(st, st.turn)) {
        const winner = chOpp(st.turn), side = winner === "w" ? "White" : "Black";
        if (mode === "cpu") {
          const won = winner === playerColor;
          endGame(won ? "win" : "loss", `Checkmate — ${won ? "you win" : "the computer wins"}!`, won ? "🏆 You win!" : "Game over");
        } else endGame("win", `Checkmate — ${side} wins!`, `🏆 ${side} wins!`);
      } else endGame("draw", "Stalemate — draw.", "🤝 Draw");
      return true;
    }
    if (chInsufficient(st)) { endGame("draw", "Draw — insufficient material.", "🤝 Draw"); return true; }
    if (st.half >= 100) { endGame("draw", "Draw — 50-move rule.", "🤝 Draw"); return true; }
    if ((posCounts[chPosKey(st)] || 0) >= 3) { endGame("draw", "Draw — threefold repetition.", "🤝 Draw"); return true; }
    return false;
  }
  function doMove(move) {
    push(move);
    pending = null;
    hintFrom = hintTo = -1;
    landSq = move.to;
    widget.clear();
    blip(move.captured ? 300 : 520, .06, move.captured ? "sawtooth" : "square");
    if (chInCheck(st, st.turn)) blip(880, .08, "sine");
    if (checkEnd()) return;
    save();
    render();
    if (mode === "cpu" && st.turn !== playerColor) aiTurn();
  }
  function aiTurn() {
    aiBusy = true;
    render();
    const mine = token;
    aiTimer = setTimeout(() => {
      aiTimer = null;
      if (!alive || mine !== token || over) return;
      // Medium and Hard follow the opening book for the first moves, so games start differently every time.
      const book = difficulty !== "easy" && history.length < 10 ? chBookMove(st, history.map((h) => chMoveStr(h.move))) : null;
      const m = book || chBestMove(st, difficulty);
      aiBusy = false;
      if (m) doMove(m);
    }, 420);
  }
  function requestRestart(change) { // mid-game restarts ask first (inline, no browser pop-up)
    if (over || history.length < 2) return applyRestart(change);
    pending = change;
    render();
    q("#chYes").focus();
  }
  function applyRestart(change) {
    if (change.mode) mode = change.mode;
    if (change.difficulty) difficulty = change.difficulty;
    if (change.colorPref) colorPref = change.colorPref;
    newGame();
  }
  function newGame() {
    stopAI();
    pending = null;
    resetPosition();
    history = [];
    over = false; scored = false;
    hintFrom = hintTo = -1; hintsUsed = 0; landSq = -1;
    playerColor = colorPref === "random" ? (Math.random() < 0.5 ? "w" : "b") : colorPref;
    orientation = mode === "cpu" ? playerColor : "w";
    startedAt = Date.now();
    widget.clear();
    resultEl.textContent = "";
    startClock();
    save();
    render();
    if (mode === "cpu" && st.turn !== playerColor) aiTurn();
  }

  q("#chNew").addEventListener("click", () => requestRestart({}));
  q("#chYes").addEventListener("click", () => applyRestart(pending || {}));
  q("#chNo").addEventListener("click", () => { pending = null; render(); });
  q("#chFlip").addEventListener("click", () => { orientation = chOpp(orientation); if (!over) save(); render(); });
  q("#chUndo").addEventListener("click", () => {
    if (!history.length || aiBusy || scored) return;
    const wasOver = over;
    // vs computer: take back the computer's reply and your own move. With only the computer's
    // opening move on the board (you play Black), take that back and let it choose again.
    const steps = mode === "cpu" && history.length > 1 ? 2 : 1;
    const keep = history.slice(0, history.length - steps).map((h) => h.move);
    stopAI();
    resetPosition();
    history = [];
    keep.forEach(push);
    over = false; pending = null;
    hintFrom = hintTo = -1; landSq = -1;
    widget.clear();
    resultEl.textContent = "";
    if (wasOver) startClock();
    save();
    render();
    if (mode === "cpu" && st.turn !== playerColor) aiTurn();
  });
  q("#chHint").addEventListener("click", () => {
    if (!isPlayerTurn() || hintsLeft() <= 0) return;
    const m = chBestMove(st, "medium");
    if (!m) return;
    if (!hasPass("grandmaster")) hintsUsed++;
    hintFrom = m.from; hintTo = m.to;
    Sound.play(660, .07, "sine");
    save();
    render();
  });
  q("#chResign").addEventListener("click", () => {
    if (over || !history.length) return;
    if (mode === "cpu") endGame("loss", "You resigned — the computer wins.", "Game over");
    else {
      const winner = st.turn === "w" ? "Black" : "White";
      endGame("win", `${st.turn === "w" ? "White" : "Black"} resigned — ${winner} wins!`, `🏆 ${winner} wins!`);
    }
  });
  q(".chess-side").addEventListener("click", (e) => { // on an inner element, so the listener dies with this controller's DOM
    const md = e.target.closest("[data-chmode]"), df = e.target.closest("[data-chdiff]"), cl = e.target.closest("[data-chcolor]");
    if (md) requestRestart({ mode: md.dataset.chmode === "2p" ? "2p" : "cpu" });
    else if (df && has(CHESS_CPU, df.dataset.chdiff)) requestRestart({ difficulty: df.dataset.chdiff });
    else if (cl && ["w", "b", "random"].includes(cl.dataset.chcolor)) requestRestart({ colorPref: cl.dataset.chcolor });
  });

  if (restore()) {
    startClock();
    render();
    if (mode === "cpu" && st.turn !== playerColor) aiTurn();
  } else newGame();

  return {
    kind: "game",
    refresh: render,
    destroy() {
      alive = false;
      if (!over) save();
      stopAI();
      clearInterval(clockTimer);
      mount.innerHTML = "";
    }
  };
}

/* --- Puzzles: find the forced mate. First solve pays SI Coins (half if a hint was used) --- */
function chessPuzzle(mount) {
  let idx = 0, pz = null, st = null;
  let movesLeft = 0, over = false, busy = false, hinted = 0, last = null, hintFrom = -1, hintTo = -1, wrong = -1, landSq = -1;
  let timer = null, token = 0, alive = true;

  mount.innerHTML = `
    <div class="chess-wrap">
      <div class="chess-main">
        <div class="chess-player" id="chTopBar"></div>
        <div class="chess-board-wrap" id="chBoardWrap"></div>
        <div class="chess-player" id="chBotBar"></div>
      </div>
      <div class="chess-side">
        <div class="puzzle-head">
          <span class="puzzle-kicker" id="pzKicker"></span>
          <h3 id="pzTitle"></h3>
          <p class="puzzle-goal" id="pzGoal"></p>
        </div>
        <p class="game-status" id="chStatus" aria-live="polite"></p>
        <div class="game-controls">
          <button class="btn" id="pzHint">Hint</button>
          <button class="btn" id="pzReset">Reset ↻</button>
          <button class="btn btn-primary" id="pzNext">Next puzzle ▸</button>
        </div>
        <p class="game-result" id="chResult" aria-live="polite"></p>
        <p class="puzzle-note hidden" id="pzNote"></p>
        <div class="puzzle-grid" id="pzGrid" role="group" aria-label="Choose a puzzle"></div>
      </div>
    </div>`;
  const q = (s) => mount.querySelector(s);
  const statusEl = q("#chStatus"), resultEl = q("#chResult"), noteEl = q("#pzNote");
  const widget = chessBoardWidget(q("#chBoardWrap"), {
    st: () => st,
    orient: () => pz.solver,
    canMove: () => !over && !busy && st.turn === pz.solver,
    marks: () => ({ last, hintFrom, hintTo, wrong }),
    onMove: (m) => tryMove(m)
  });
  const sideName = (c) => (c === "w" ? "White" : "Black");

  function render() {
    widget.render(landSq);
    landSq = -1;
    const solvedMap = chessStats().puzzles;
    q("#chTopBar").innerHTML = `<span class="chess-dot ${chOpp(pz.solver)}"></span><strong>${sideName(chOpp(pz.solver))}</strong>`;
    q("#chBotBar").innerHTML = `<span class="chess-dot ${pz.solver}"></span><strong>You · ${sideName(pz.solver)}</strong>`;
    q("#pzKicker").textContent = `Puzzle ${idx + 1} of ${CHESS_PUZZLES.length}${solvedMap[pz.id] ? " · solved ✓" : ""}`;
    q("#pzTitle").textContent = pz.title;
    q("#pzGoal").textContent = `${sideName(pz.solver)} to move — checkmate in ${pz.mate}.`;
    q("#pzHint").disabled = over || busy || hinted >= 2;
    q("#pzHint").textContent = hinted ? "Show the move" : "Hint";
    q("#pzGrid").innerHTML = CHESS_PUZZLES.map((p, i) =>
      `<button type="button" class="puzzle-chip${i === idx ? " active" : ""}${solvedMap[p.id] ? " solved" : ""}" data-pz="${i}" title="${escapeHTML(p.title)} — mate in ${p.mate}" aria-label="Puzzle ${i + 1}: ${escapeHTML(p.title)}, mate in ${p.mate}${solvedMap[p.id] ? ", solved" : ""}"${i === idx ? ' aria-current="true"' : ""}>${i + 1}</button>`).join("");
  }
  function load(i) {
    token++; clearTimeout(timer); timer = null;
    idx = ((i % CHESS_PUZZLES.length) + CHESS_PUZZLES.length) % CHESS_PUZZLES.length;
    const p = CHESS_PUZZLES[idx];
    st = chessFromFEN(p.fen);
    pz = Object.assign({ solver: st.turn }, p);
    movesLeft = p.mate; over = false; busy = false; hinted = 0; last = null; hintFrom = hintTo = -1; wrong = -1; landSq = -1;
    write("sgChessPuzzle", p.id);
    widget.clear();
    statusEl.textContent = `Find the move that forces checkmate in ${p.mate}.`;
    resultEl.textContent = "";
    noteEl.classList.add("hidden");
    render();
  }
  function solved() {
    over = true;
    const stats = chessStats(), first = !stats.puzzles[pz.id];
    statusEl.textContent = "🏆 Checkmate — puzzle solved!";
    noteEl.textContent = pz.note;
    noteEl.classList.remove("hidden");
    if (first) {
      stats.puzzles[pz.id] = Date.now();
      const base = pz.mate === 1 ? 30 : 60, pts = hinted ? Math.round(base / 2) : base;
      resultEl.textContent = `+${pts} SI base${hinted ? " (hint used — half reward)" : ""}`;
      awardCoins(pts, "chess", "Chess Puzzle", `Solved “${pz.title}” · mate in ${pz.mate}`); // saves + re-renders
    } else {
      resultEl.textContent = "Solved again — the reward is paid once per puzzle.";
      Sound.win();
      render();
    }
  }
  function tryMove(m) {
    const before = st, san = chSAN(before, m, chLegal(before));
    const next = chMake(before, m), replies = chLegal(next);
    const mate = !replies.length && chInCheck(next, next.turn);
    const good = mate || (movesLeft > 1 && replies.length > 0 && replies.every((r) => chMateIn(chMake(next, r), movesLeft - 1)));
    if (!good) { // show why not: flash the square, keep the position
      wrong = m.to; busy = true;
      statusEl.textContent = `✗ ${san} does not force mate in ${movesLeft} — try again.`;
      Sound.lose();
      render();
      const mine = token;
      timer = setTimeout(() => { if (!alive || mine !== token) return; wrong = -1; busy = false; render(); }, 700);
      return;
    }
    st = next; last = m; landSq = m.to; movesLeft--; hintFrom = hintTo = -1;
    Sound.play(m.captured ? 300 : 520, .06, m.captured ? "sawtooth" : "square");
    if (mate) return solved();
    busy = true;
    statusEl.textContent = `✔ ${san} — correct! ${sideName(st.turn)} replies…`;
    render();
    const mine = token;
    timer = setTimeout(() => {
      if (!alive || mine !== token) return;
      const rs = chLegal(st), r = rs[rand(0, rs.length - 1)];
      const rsan = chSAN(st, r, rs);
      st = chMake(st, r); last = r; landSq = r.to; busy = false;
      Sound.play(390, .06);
      statusEl.textContent = `${rsan} — now finish it: checkmate in ${movesLeft}.`;
      render();
    }, 650);
  }

  q("#pzHint").addEventListener("click", () => {
    if (over || busy || hinted >= 2) return;
    const key = chMateIn(st, movesLeft);
    if (!key) return;
    hinted++;
    hintFrom = key.from; hintTo = hinted >= 2 ? key.to : -1;
    statusEl.textContent = hinted >= 2 ? "The winning move is highlighted." : `Hint: move the ${CHESS_NAMES[chType(key.piece)]} on ${chName(key.from)}.`;
    Sound.play(660, .07, "sine");
    render();
  });
  q("#pzReset").addEventListener("click", () => load(idx));
  q("#pzNext").addEventListener("click", () => load(idx + 1));
  q("#pzGrid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-pz]");
    if (b) load(Number(b.dataset.pz));
  });

  // Open on the puzzle the player last looked at, otherwise on the first unsolved one.
  const lastId = read("sgChessPuzzle", null), done = chessStats().puzzles;
  let startAt = CHESS_PUZZLES.findIndex((p) => p.id === lastId);
  if (startAt < 0) startAt = Math.max(0, CHESS_PUZZLES.findIndex((p) => !done[p.id]));
  load(startAt);

  return {
    kind: "puzzle",
    refresh: render,
    destroy() { alive = false; token++; clearTimeout(timer); mount.innerHTML = ""; }
  };
}

/* --- Chess Arena page glue --- */
let chessCtl = null;
let chessTab = read("sgChessTab", "play") === "puzzles" ? "puzzles" : "play";
function chessMountTab() {
  if (chessCtl) { chessCtl.destroy(); chessCtl = null; }
  chessCtl = chessTab === "puzzles" ? chessPuzzle($("#chessMount")) : chessGame($("#chessMount"));
  $$("[data-chtab]").forEach((b) => {
    const on = b.dataset.chtab === chessTab;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", String(on));
  });
}
function chessOpen() { // called by goPage("chess"); the controller then stays alive while the player browses other pages
  if (!chessCtl) chessMountTab();
  renderChessStats();
}
function renderChessStats() {
  const c = chessStats();
  const solved = CHESS_PUZZLES.filter((p) => c.puzzles[p.id]).length;
  const played = c.w + c.d + c.l;
  $("#chessRating").textContent = c.rating;
  $("#chessRank").textContent = `${chessRank(c.rating)} · peak ${c.peak}`;
  $("#chessRecord").textContent = `${c.w} / ${c.d} / ${c.l}`;
  $("#chessStreak").textContent = c.streak;
  $("#chessBestStreak").textContent = `Best streak: ${c.bestStreak}`;
  $("#chessPuzzleCount").textContent = `${solved} / ${CHESS_PUZZLES.length}`;
  $("#profileChess").textContent = c.rating;
  $("#profileChessRank").textContent = `${chessRank(c.rating)} · ${solved}/${CHESS_PUZZLES.length} puzzles`;
  $("#homeChessLine").textContent = played || solved
    ? `Rating ${c.rating} (${chessRank(c.rating)}) · ${c.w} win${c.w === 1 ? "" : "s"} · ${solved}/${CHESS_PUZZLES.length} puzzles solved`
    : "Play the computer or a friend, solve mate puzzles and build your rating.";
  chessCtl?.refresh();
}
 $$("[data-chtab]").forEach((b) => b.addEventListener("click", () => {
  const tab = b.dataset.chtab === "puzzles" ? "puzzles" : "play";
  if (tab === chessTab && chessCtl) return;
  chessTab = tab;
  write("sgChessTab", chessTab);
  chessMountTab();
}));
 $("#boardThemes").innerHTML = Object.keys(CHESS_BOARDS).map((id) =>
  `<button type="button" class="board-theme" data-board="${id}" aria-pressed="false"><span class="board-swatch" style="--sw-l:${CHESS_BOARDS[id].light};--sw-d:${CHESS_BOARDS[id].dark}"></span><span>${CHESS_BOARDS[id].name}</span></button>`).join("");
 $("#boardThemes").addEventListener("click", (e) => {
  const b = e.target.closest("[data-board]");
  if (!b) return;
  settings.board = b.dataset.board;
  saveSettings();
});
 $("#legalToggle").addEventListener("change", (e) => { settings.legal = e.target.checked; saveSettings(); });

/* ---------- Blue Lock: Striker Duel (solo) ---------- */
// v10: rebuilt as a pixel-art duel seen from behind your own player. You aim, charge and strike; then you keep goal.
// The coin rules are the ones from v9: goal and save values per striker, tier multiplier, Flow State x1.5, +120 win / +40 draw.
const BL_CARDS = [
  { id:"isagi",   name:"Yoichi Isagi",    role:"Spatial Vision",   icon:"◎", rarity:"A", win:14, speed:1.0,  steady:1.0,  pace:1.0,  goal:60, save:40, color:"#3b82f6", hair:"#1c2748", hair2:"#31407a", cut:"short", num:11, desc:"Balanced. In goal he reads the shot early." },
  { id:"bachira", name:"Meguru Bachira",  role:"Dribble Chaos",    icon:"✦", rarity:"S", win:18, speed:1.18, steady:.9,   pace:1.0,  goal:60, save:40, color:"#a78bfa", hair:"#17171b", hair2:"#f5d142", cut:"bob",   num:8,  desc:"Widest green zone, fast bar. Shots swerve late." },
  { id:"nagi",    name:"Seishiro Nagi",   role:"Perfect Trap",     icon:"◇", rarity:"A", win:10, speed:0.78, steady:.55,  pace:1.0,  goal:60, save:40, color:"#22d3ee", hair:"#e9ecf5", hair2:"#c3cbe0", cut:"short", num:7,  desc:"Slow power bar and the steadiest aim." },
  { id:"rin",     name:"Rin Itoshi",      role:"Complete Striker", icon:"♜", rarity:"S", win:10, speed:1.0,  steady:.85,  pace:1.12, goal:85, save:45, color:"#fb7185", hair:"#16362f", hair2:"#235a4d", cut:"short", num:10, desc:"Narrow green zone, fast shot, biggest rewards." },
  { id:"chigiri", name:"Hyoma Chigiri",   role:"Blazing Speed",    icon:"➤", rarity:"A", win:12, speed:1.35, steady:1.1,  pace:1.2,  goal:65, save:38, color:"#34d399", hair:"#d8344b", hair2:"#f0647a", cut:"long",  num:4,  desc:"The fastest shot — and the fastest power bar." },
  { id:"kunigami",name:"Rensuke Kunigami",role:"Power Shot",       icon:"✹", rarity:"B", win:12, speed:0.95, steady:1.15, pace:1.08, goal:75, save:42, color:"#f59e0b", hair:"#ef8a22", hair2:"#ffb45e", cut:"spiky", num:9,  desc:"Heavy shot: a keeper at full stretch can't hold it." }
];
const BL_RIVAL = ["Team Z", "Barou XI", "The Ubers", "PxG"];
const BL_TEAMS = { "Team Z":["#e8edf7","#3b82f6"], "Barou XI":["#b3202a","#161616"], "The Ubers":["#d9a514","#161616"], "PxG":["#7c3aed","#f5f3ff"] };
const BL_MULT = { S:1.25, A:1.0, B:0.9 };

/* --- Blue Lock core: the shot maths. Nothing here touches the page, so the test scripts can run it in Node. --- */
const BL = { GW: 3.66, GH: 2.44, R: .11, CATCH: .6, HAND: 11 };     // half goal width, goal height, ball radius, glove reach, glove speed (m/s)
function blZone(card, flow) {                    // the green part of the power bar
  const w = card.win / 100 * (flow ? 1.5 : 1);
  return [Math.max(.3, .86 - w), Math.min(1, .86 + w)];
}
function blShot(card, ax, ay, power, flow) {     // where a shot aimed at (ax, ay) metres with this much power ends up
  const [lo, hi] = blZone(card, flow), tMin = .5 / card.pace;
  let ty = ay, T = tMin;
  if (power < lo) { const k = Math.min(1, (lo - power) / .25); T = tMin + k * (.98 - tMin); ty = ay * (1 - .45 * k); }           // under-hit: slow and low — the keeper gets time to cross his goal
  else if (power > hi) ty = ay + (power - hi) * 7;                                                                                // over-hit: it climbs, and from high up it sails over
  else T = tMin * (1 - .12 * (1 - Math.abs(power - (lo + hi) / 2) / ((hi - lo) / 2)));                                            // the nearer the middle of the green zone, the faster the ball
  ty = Math.max(BL.R, ty);
  const inX = Math.abs(ax) < BL.GW - .12, inY = ty < BL.GH - .12, near = Math.abs(ax) < BL.GW + .14;
  const kind = inX && inY ? "on" : near && ty < BL.GH + .14 ? "post" : near ? "over" : "wide";
  return { tx: ax, ty, T, kind, power, perfect: power >= lo && power <= hi };
}
function blSide(x) { return x < -1 ? -1 : x > 1 ? 1 : 0; }
function blKeeper(card, shot, kx, guess) {       // can the rival keeper (standing at kx, expecting side `guess`) get a hand to it?
  const side = blSide(shot.tx);
  let react = guess === side ? .12 : guess === 0 ? .22 : side === 0 ? .26 : .3;
  if (card.id === "bachira") react += .05;                          // his shots swerve late
  let reach = .85 + 6 * Math.max(0, shot.T - react);
  if (card.id === "kunigami") reach *= .9;                          // too heavy to hold at full stretch
  const dist = Math.hypot(shot.tx - kx, (shot.ty - 1) * 1.15);
  const k = dist > 0 ? Math.min(1, reach / dist) : 1;               // how far towards the ball his gloves get
  return { save: shot.kind === "on" && dist <= reach, react, hx: kx + (shot.tx - kx) * k, hy: Math.max(.25, 1 + (shot.ty - 1) * k) };
}
function blRivalShot(round, rnd) {               // the rival's shot at your goal: a little faster every round, 12% are blasts
  const corner = rnd() < .8, sx = rnd() < .5 ? -1 : 1, blast = rnd() < .12;
  return { tx: corner ? sx * (1.2 + rnd() * 2.1) : rnd() * 2 - 1, ty: .25 + rnd() * 1.75, T: (.98 - .06 * (round - 1)) * (blast ? .82 : 1), blast };
}

/* --- Blue Lock pixel art: a 3x5 font, chunky lines, and a jointed figure that can stand, run, kick and dive --- */
const BL_FONT = {
  A:"010101111101101", B:"110101110101110", C:"011100100100011", D:"110101101101110", E:"111100110100111", F:"111100110100100",
  G:"011100101101011", H:"101101111101101", I:"111010010010111", J:"001001001101010", K:"101101110101101", L:"100100100100111",
  M:"101111111101101", N:"110101101101101", O:"010101101101010", P:"110101110100100", Q:"010101101110011", R:"110101110101101",
  S:"011100010001110", T:"111010010010010", U:"101101101101111", V:"101101101101010", W:"101101111111101", X:"101101010101101",
  Y:"101101010010010", Z:"111001010100111", 0:"111101101101111", 1:"010110010010111", 2:"110001010100111", 3:"110001010001110",
  4:"101101111001001", 5:"111100110001110", 6:"011100111101111", 7:"111001010010010", 8:"111101111101111", 9:"111101111001110",
  "!":"010010010000010", "?":"110001010000010", ".":"000000000000010", ":":"000010000010000", "-":"000000111000000",
  "+":"000010111010000", "/":"001001010100100", "%":"101001010100101", "'":"010010000000000", ">":"100010001010100", "<":"001010100010001"
};
function blTextW(s, k) { return s.length * 4 * k - k; }
function blText(g, s, x, y, k, col, shade) {     // pixel text; x is the left edge (pass "c" + number to centre on a column)
  s = String(s).toUpperCase();
  if (typeof x === "string") x = Math.round(Number(x.slice(1)) - blTextW(s, k) / 2);
  for (let pass = shade ? 0 : 1; pass < 2; pass++) {
    g.fillStyle = pass ? col : shade;
    for (let i = 0; i < s.length; i++) {
      const bits = BL_FONT[s[i]]; if (!bits) continue;
      for (let b = 0; b < 15; b++) if (bits[b] === "1") g.fillRect(x + i * 4 * k + (b % 3) * k + (pass ? 0 : k), y + Math.floor(b / 3) * k + (pass ? 0 : k), k, k);
    }
  }
}
function blBrush(g, x0, y0, x1, y1, th, col) {   // a chunky pixel line: stamps a th x th square along the way
  g.fillStyle = col;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))), o = th / 2;
  for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / n - o), Math.round(y0 + (y1 - y0) * i / n - o), th, th);
}
function blDisk(g, cx, cy, r, col) {
  g.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy);
  for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
}
function blBall(g, x, y, r, spin, hot) {         // the ball: outline, white disk, two dark panels that turn as it spins
  r = Math.max(1, Math.round(r));
  if (r >= 2) blDisk(g, x, y, r + 1, hot ? "#7c1d1d" : "#0a0f1e");
  blDisk(g, x, y, r, hot ? "#ffd9a8" : "#f7f9ff");
  if (r >= 2) {
    const s = Math.max(1, Math.round(r / 2.4)); g.fillStyle = hot ? "#e2511f" : "#1b2440";
    for (const a of [spin, spin + Math.PI]) g.fillRect(Math.round(x + Math.cos(a) * r * .5 - s / 2), Math.round(y + Math.sin(a) * r * .5 - s / 2), s, s);
  }
}
function blFigure(g, o) {
  // o: x,y = feet on the ground (or hip:[x,y] for a dive) · H = height in px · view "back" | "front" · look = colours
  //    crouch 0..1 · lean (radians) · roll (radians, whole body, for dives) · liftL / liftR 0..1 (running) · kick 0..1 (right leg)
  //    armL / armR (0 = down, 1.57 = sideways, 3.1 = up) or handL / handR = [x, y] on screen · droop (head) · num (shirt number)
  const u = o.H / 16, L = o.look, back = o.view === "back";
  const cr = o.crouch || 0, legLen = 7 - cr * 2;
  const hipX = o.hip ? o.hip[0] : o.x, hipY = o.hip ? o.hip[1] : o.y - legLen * u;
  const roll = o.roll || 0, cs = Math.cos(roll), sn = Math.sin(roll);
  const S = (X, Y) => [hipX + (X * cs + Y * sn) * u, hipY - (Y * cs - X * sn) * u];          // body units → screen px
  const lean = o.lean || 0, dx = Math.sin(lean), dy = Math.cos(lean);                        // spine direction; (dy, -dx) points to the figure's right
  const th = (v) => Math.max(1, Math.round(v * u));
  const neck = [dx * 5, dy * 5], head = [dx * 7.1, dy * 7.1 - (o.droop || 0)];
  const parts = [];
  const seg = (a, b, w, col) => parts.push([a, b, w, col]);
  for (const s of [-1, 1]) {
    const lift = (s < 0 ? o.liftL : o.liftR) || 0, kick = s > 0 ? (o.kick || 0) : 0;
    const hip = [s * 1.1, -.3], foot = [s * 1.3 - s * kick * .7, -legLen + lift * 3 + kick * 4.6];
    const knee = [(hip[0] + foot[0]) / 2 + s * (cr * 1.1 + lift * .7), (hip[1] + foot[1]) / 2 + kick * .6];
    seg(S(...hip), S(...knee), th(1.7), L.thigh || L.skin);
    seg(S(...knee), S(...foot), th(1.5), L.socks);
    seg(S(...foot), S(foot[0] + s * .3, foot[1]), th(1.7), L.boots);
  }
  seg(S(-1.3, -.5), S(1.3, -.5), th(2.4), L.shorts);
  seg(S(dx * .9, dy * .9), S(dx * 3.7, dy * 3.7), th(4.3), L.kit);                           // torso
  const sh = (s) => [dx * 4.4 + dy * s * 2.1, dy * 4.4 - dx * s * 2.1];
  seg(S(...sh(-1)), S(...sh(1)), th(.9), L.kit2);                                            // shoulder trim
  if (back && L.cut === "long") seg(S(head[0], head[1] - .4), S(dx * 2.6, dy * 2.6), th(3), L.hair);
  for (const s of [-1, 1]) {
    const a = (s < 0 ? o.armL : o.armR) ?? .3, p0 = sh(s), P0 = S(...p0), tgt = s < 0 ? o.handL : o.handR;
    let P1;
    if (tgt) { const ex = tgt[0] - P0[0], ey = tgt[1] - P0[1], len = Math.hypot(ex, ey) || 1, k = Math.min(1, 6.6 * u / len); P1 = [P0[0] + ex * k, P0[1] + ey * k]; }
    else P1 = S(p0[0] - dx * Math.cos(a) * 5 + dy * s * Math.sin(a) * 5, p0[1] - dy * Math.cos(a) * 5 - dx * s * Math.sin(a) * 5);
    const mid = [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2];
    seg(P0, mid, th(1.4), L.kit); seg(mid, P1, th(1.3), L.gloves ? L.kit : L.skin);
    seg(P1, P1, th(L.gloves ? 2.2 : 1.4), L.gloves || L.skin);
  }
  seg(S(dx * 5, dy * 5), S(dx * 5.4, dy * 5.4), th(1.2), L.skin);                            // neck
  const hc = S(...head);
  seg(hc, hc, th(3.4), back ? L.hair : L.skin);
  const hp = (f, r) => S(head[0] + dx * f + dy * r, head[1] + dy * f - dx * r);              // a point on the head: f = up, r = to the right
  if (back) seg(hp(-1.3, -1.2), hp(-1.3, 1.2), th(.8), L.hair2);
  else {
    seg(hp(1.1, -.9), hp(1.1, .9), th(1.5), L.hair);
    if (L.cut === "long" || L.cut === "bob") for (const s of [-1, 1]) seg(hp(.4, s * 1.5), hp(L.cut === "long" ? -2.4 : -.9, s * 1.5), th(.8), L.cut === "bob" ? L.hair2 : L.hair);
  }
  if (L.cut === "spiky") for (const r of [-1.1, 0, 1.1]) seg(hp(2, r), hp(2.3, r), th(.8), L.hair);
  for (const [a, b, w] of parts) blBrush(g, a[0], a[1], b[0], b[1], w + 2, "#0a0f1e");       // one dark outline around the whole figure…
  for (const [a, b, w, col] of parts) blBrush(g, a[0], a[1], b[0], b[1], w, col);            // …then the colours
  if (!back) { const e = th(.55); g.fillStyle = "#0a0f1e"; for (const s of [-1, 1]) { const q = hp(-.1, s * .8); g.fillRect(Math.round(q[0] - e / 2), Math.round(q[1] - e / 2), e, e); } }
  else if (o.num && u >= 2.4 && Math.abs(roll) < .35) { const k = u >= 3.6 ? 2 : 1, c = S(dx * 2.5, dy * 2.5); blText(g, o.num, "c" + c[0], Math.round(c[1] - 2.5 * k), k, L.kit2); }
}
function blLook(card, keeper) {                  // your player: Blue Lock blue with your striker's colour as trim (a yellow shirt and gloves in goal)
  return { skin:"#f1c9a5", hair:card.hair, hair2:card.hair2, cut:card.cut, kit: keeper ? "#f5b82e" : "#2149b8", kit2: keeper ? "#1a2a5e" : card.color, shorts:"#101b45", socks: keeper ? "#f5b82e" : "#2149b8", boots:"#eef2ff", gloves: keeper ? "#f8fafc" : null };
}
function blRivalLook(team, keeper) {
  const [a, b] = BL_TEAMS[team] || BL_TEAMS["Team Z"];
  return keeper ? { skin:"#e2b48c", hair:"#2a1c14", hair2:"#2a1c14", cut:"short", kit:"#3ddc84", kit2:"#0f5132", shorts:"#101418", socks:"#3ddc84", boots:"#101418", gloves:"#fff7d6" }
                : { skin:"#e2b48c", hair:"#20160f", hair2:"#20160f", cut:"spiky", kit:a, kit2:b, shorts:b, socks:a, boots:"#101418" };
}
function blCrowdArt() {                          // the stands, painted once
  const c = document.createElement("canvas"); c.width = 256; c.height = 64;
  const g = c.getContext("2d"), cols = ["#2a4486", "#e8ecf7", "#c0392b", "#f1c40f", "#3b6fd1", "#1a2445", "#d6a77a", "#8fb3ff", "#101830"];
  let s = 20261; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  g.fillStyle = "#0a1022"; g.fillRect(0, 0, 256, 64);
  for (let y = 2; y < 64; y += 3) for (let x = y % 2; x < 256; x += 2) if (rnd() < .84) { g.fillStyle = cols[Math.floor(rnd() * cols.length)]; g.fillRect(x, y + (rnd() < .5 ? 0 : 1), 1, 2); }
  g.fillStyle = "#070b18"; for (const x of [38, 102, 166, 230]) g.fillRect(x, 0, 3, 64);
  g.fillStyle = "#0d47a1"; g.fillRect(50, 20, 44, 9); g.fillRect(178, 32, 40, 9);
  blText(g, "BLUE LOCK", 54, 22, 1, "#e8f1ff"); blText(g, "EGOIST", 187, 34, 1, "#e8f1ff");
  return c;
}
function blNetArt() {                            // the net you look through when you keep goal
  const c = document.createElement("canvas"); c.width = 256; c.height = 160;
  const g = c.getContext("2d"); g.fillStyle = "#dfe8ff";
  for (let k = -160; k < 256 + 160; k += 9) for (let y = 0; y < 160; y++) { g.fillRect(k + y, y, 1, 1); g.fillRect(k + 160 - y, y, 1, 1); }
  return c;
}

function gameBlueLock() {
  let card = null, round = 1, goals = 0, saves = 0, conceded = 0, earned = 0, streak = 0, hist = [];
  const rival = BL_RIVAL[rand(0, 3)];
  const mount = $("#gameMount");
  mount.innerHTML = `<div class="bl-stage bl-px">
    <div class="bl-top"><span id="blRound">CHOOSE YOUR STRIKER</span><span id="blFlowWrap"></span><span id="blScore"></span></div>
    <div class="bl-scorebar" id="blBar"></div>
    <div id="blStage"></div>
    <canvas id="blCanvas" class="bl-canvas hidden" width="256" height="160" aria-label="Blue Lock striker duel. Aim with the mouse, a finger or the arrow keys; hold to charge the shot and let go to strike."></canvas>
    <p class="bl-log" id="blLog" aria-live="polite">Blue Lock inspired fan game — pick a striker to begin.</p>
    <p class="runner-hint" id="blHelp"></p></div>`;
  // The picture is painted on a small 256 × 160 sheet and then copied to the screen at a whole-number zoom:
  // every pixel stays a clean square, and painting stays cheap on slow phones.
  const cv = $("#blCanvas"), screen = cv.getContext("2d"), sheet = document.createElement("canvas");
  sheet.width = 256; sheet.height = 160;
  const g = sheet.getContext("2d"), rawRect = g.fillRect.bind(g);
  g.fillRect = (x, y, w, h) => { const x0 = Math.round(x), y0 = Math.round(y); rawRect(x0, y0, Math.round(x + w) - x0, Math.round(y + h) - y0); };   // snap everything to whole pixels
  const log = (html) => { const el = $("#blLog"); if (el) el.innerHTML = html; };
  const flowOn = () => streak >= 3;
  const touch = matchMedia("(pointer:coarse)").matches;              // a phone or tablet: the help texts talk about fingers, not the mouse
  function refreshHUD() {
    $("#blScore").textContent = `GOALS ${goals} · SAVES ${saves}`;
    $("#blBar").innerHTML = `<span>YOU</span><b>${goals}</b><span class="vs">VS</span><b>${conceded}</b><span>${escapeHTML(rival)}</span>`;
    $("#blFlowWrap").innerHTML = flowOn() ? '<span class="bl-flow">FLOW STATE ×1.5</span>' : (streak > 0 ? `<small style="color:#94a3b8">streak ${streak}/3</small>` : "");
  }
  function selectScreen() {
    refreshHUD();
    const saved = read("sgBLCard", null);
    $("#blStage").innerHTML = `<div class="game-choice-list bl-cards">${BL_CARDS.map(c =>
      `<button class="game-choice${saved === c.id ? " selected" : ""}" data-bl="${c.id}"><canvas class="bl-face" width="32" height="40" data-face="${c.id}" aria-hidden="true"></canvas>${c.name}<span class="rarity-mini">${c.rarity} TIER</span><br><small class="bl-role" style="color:${c.color}">${c.role}</small><br><small class="bl-desc">${c.desc}</small></button>`).join("")}</div>`;
    $$("#blStage [data-face]").forEach(el => blFigure(el.getContext("2d"), { x: 16, y: 38, H: 35, view: "front", look: blLook(BL_CARDS.find(c => c.id === el.dataset.face)), armL: .3, armR: .3 }));
    $$("#blStage [data-bl]").forEach(b => b.addEventListener("click", () => {
      card = BL_CARDS.find(c => c.id === b.dataset.bl);
      write("sgBLCard", card.id);
      $("#blStage").innerHTML = ""; cv.classList.remove("hidden"); mount.querySelector(".bl-stage").classList.add("playing");
      log(`${card.name} locked in (${card.rarity} tier, ×${BL_MULT[card.rarity]} coins). 5 rounds vs ${escapeHTML(rival)}.`);
      refreshHUD(); look = blLook(card); lookGK = blLook(card, true); go("s_intro"); last = 0; raf = requestAnimationFrame(frame);
    }));
  }

  /* ----- the match ----- */
  const CS = { cx: 128, hy: 34, f: 294.5, h: 2.95, ox: 0 };      // camera behind your striker: ball at 8.6 m, goal line at 19.6 m
  const CD = { cx: 165.6, hy: 60, f: 188, h: 2, ox: 1.2 };       // camera behind your own goal: your keeper at 6.4 m, the rival's ball 11 m further out
  const ZB = 8.6, ZG = 19.6, ZK = 6.4, ZR = 17.4;
  const P = (c, x, y, z) => [c.cx + (x - c.ox) * c.f / z, c.hy + (c.h - y) * c.f / z, c.f / z];
  const crowd = blCrowdArt(), net = blNetArt();
  const rivalGK = blRivalLook(rival, true), rivalST = blRivalLook(rival, false);
  const ease = (t) => 1 - (1 - t) * (1 - t), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let look = null, lookGK = null, raf = 0, last = 0, clock = 0, scale = 0;
  let phase = "", pt = 0;                                         // s_intro → s_aim → s_kick → s_fly → s_res → d_intro → d_run → d_fly → d_res → …
  let aim = { x: 0, y: 1.2 }, sway = { x: 0, y: 0 }, charge = 0, charging = false, swayT = 0;
  let guess = 0, kx = 0, kv = 0, readDone = false, read2 = false, shot = null, kres = null;      // kx = where the keeper stands, kv = where he is drawn (he slides across)
  let rshot = null, hand = { x: 0, y: 1.1 }, tgt = { x: 0, y: 1.1 }, feet = 0, caught = false;
  let banner = "", bannerCol = "#fff", cheer = 0, shake = 0, netHit = null, sparks = [], full = null;
  const keys = {};

  function go(p) {
    phase = p; pt = 0;
    if (p === "s_intro") {
      aim = { x: 0, y: 1.2 }; charge = 0; charging = false; readDone = false; read2 = false; shot = null; kres = null; netHit = null; banner = "";
      const f = { "-1": 0, "0": 0, "1": 0 }; hist.forEach(s => f[s]++);                            // the keeper studies where you like to shoot
      const common = Number(Object.keys(f).sort((a, b) => f[b] - f[a])[0]);
      guess = hist.length && Math.random() < Math.min(.7, .4 + hist.length * .06) ? common : rand(-1, 1);
      kx = guess * .5;
      $("#blRound").textContent = `ROUND ${round}/5 · ${card.name.toUpperCase()} — SHOOT`;
      $("#blHelp").textContent = (touch
        ? "Swipe on the pitch to move the sight. Then hold your finger down to charge — you can keep sliding to aim — and lift it in the green zone."
        : "Move the mouse (or use the arrow keys) to aim. Hold the mouse button or SPACE to charge and let go in the green zone.")
        + " The bright line in the middle of the zone is the fastest shot. Watch which way the keeper leans: he may move while you charge.";
    } else if (p === "d_intro") {
      rshot = blRivalShot(round, Math.random); hand = { x: 0, y: 1.1 }; tgt = { x: 0, y: 1.1 }; feet = 0; caught = false; banner = ""; netHit = null;
      $("#blRound").textContent = `ROUND ${round}/5 · DEFEND YOUR GOAL`;
      $("#blHelp").textContent = (touch ? "Slide your finger to move the gloves" : "Move the gloves with the mouse or the arrow keys") + " to where the ball is going. The yellow ring shows where the shot will arrive.";
    }
    refreshHUD();
  }
  function strike() {                                              // you let go of the button
    if (phase !== "s_aim" || !charging) return;
    charging = false;
    if (charge < .2) { charge = 0; return; }                       // a tap is not a shot
    shot = blShot(card, aim.x + sway.x, aim.y + sway.y, charge, flowOn());
    kres = blKeeper(card, shot, kx, guess);
    hist.push(blSide(shot.tx));
    Sound.play(140, .09, "square", .06);
    go("s_kick");
  }
  function shotResult() {
    const where = `${shot.ty > 1.5 ? "top" : shot.ty < .8 ? "low" : "mid"} ${shot.tx < -1 ? "left" : shot.tx > 1 ? "right" : "centre"}`;
    if (shot.kind === "on" && !kres.save) {
      const gain = Math.round(card.goal * BL_MULT[card.rarity] * (flowOn() ? 1.5 : 1));
      goals++; earned += gain; streak++; Sound.win(); cheer = 1; shake = 1;
      banner = "GOAL!"; bannerCol = "#4ade80"; netHit = { x: shot.tx, y: shot.ty, t: 0 };
      log(`<span class="bl-goal">GOAL! ${shot.perfect ? "Perfect strike" : "It creeps in"}, ${where} — ${guess === blSide(shot.tx) ? "the keeper guessed right and still couldn't reach it" : "the keeper went the wrong way"}. +${gain} SI base${streak > 3 ? " (FLOW ×1.5)" : ""}</span>`);
      if (streak === 3) log($("#blLog").innerHTML + ' <span class="bl-save">FLOW STATE unlocked!</span>');
    } else {
      streak = 0; Sound.play(shot.kind === "post" ? 880 : 200, .16, shot.kind === "post" ? "triangle" : "sawtooth", .05);
      banner = shot.kind === "on" ? "SAVED!" : shot.kind === "post" ? "POST!" : shot.kind === "over" ? "OVER!" : "WIDE!"; bannerCol = "#fb7185";
      log(`<span class="bl-miss">${shot.kind === "on" ? `Saved, ${where}. ${shot.perfect ? "He read you — change sides or aim nearer the corner." : "Not enough power: stop the bar in the green zone."}` : shot.kind === "post" ? "Off the woodwork! So close." : shot.power > 1 ? "Over-hit — let go before the bar turns red." : "Off target — aim inside the posts."}</span>`);
    }
    refreshHUD(); go("s_res");
  }
  function saveResult() {
    caught = Math.hypot(hand.x - rshot.tx, hand.y - rshot.ty) <= BL.CATCH;
    if (caught) {
      const gain = Math.round(card.save * BL_MULT[card.rarity]);
      saves++; earned += gain; Sound.win(); cheer = .8;
      banner = "SAVED!"; bannerCol = "#67e8f9";
      log(`<span class="bl-save">WHAT A SAVE!${rshot.blast ? " You stopped the blast!" : ""} +${gain} SI base</span>`);
    } else {
      conceded++; shake = 1; Sound.play(180, .2, "sawtooth", .05);
      banner = rshot.blast ? "BLAST!" : "GOAL..."; bannerCol = "#fb7185"; netHit = { x: rshot.tx, y: rshot.ty, t: 0 };
      log(`<span class="bl-miss">${rshot.blast ? "A blast — it flew past you." : "Goal conceded."} Follow the ring with your gloves.</span>`);
    }
    refreshHUD(); go("d_res");
  }
  function finish() {
    const win = goals > conceded, draw = goals === conceded;
    const bonus = win ? 120 : draw ? 40 : 0, total = Math.round(earned) + bonus;
    full = { win, draw }; phase = "full"; pt = 0; cheer = win ? 1 : 0;
    $("#blRound").textContent = "FULL TIME";
    $("#blHelp").textContent = "";
    log(`<b>Full time:</b> ${goals} goals · ${saves} saves · ${conceded} conceded — ${win ? "🏆 YOU WIN vs " + escapeHTML(rival) + " (+" + bonus + " bonus)" : draw ? "🤝 Draw (+" + bonus + ")" : "💀 " + escapeHTML(rival) + " wins"}`);
    recordScore("bluelock", total, `${goals}G · ${saves}S · ${win ? "W" : draw ? "D" : "L"} vs ${rival} as ${card.name.split(" ").slice(-1)[0]}`, () => gameBlueLock());
  }

  /* ----- drawing ----- */
  function stands(top, h, src) {                                   // the crowd; it bounces after a goal
    g.fillStyle = "#070b18"; g.fillRect(0, 0, 256, top + h);
    for (let x = 0; x < 256; x += 8) g.drawImage(crowd, x, src, 8, h, x, top - (cheer > .05 && settings.motion ? Math.round(Math.abs(Math.sin(clock * 11 + x * .7)) * cheer * 2) : 0), 8, h);
    g.fillStyle = "#fff";
    for (let i = 0; i < 3 + cheer * 9; i++) { const n = Math.floor(clock * 9) * 31 + i * 97, r = Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1, q = Math.abs(Math.sin(n * 78.233) * 12543.123) % 1; g.fillRect(Math.floor(r * 256), top + Math.floor(q * h), 1, 1); }
    for (const x of [14, 232]) { g.fillStyle = "#1a2445"; g.fillRect(x + 4, 14, 2, Math.max(0, top - 8)); g.fillStyle = "#fff9d6"; g.fillRect(x, 10, 10, 4); g.fillStyle = "#fff"; for (let i = 0; i < 4; i++) g.fillRect(x + 1 + i * 2, 11, 1, 2); }
  }
  function grass(c, from, far) {
    for (let y = from; y < 160; y++) { const z = c.h * c.f / (y - c.hy); g.fillStyle = z > far ? "#226f33" : (Math.floor(z / 5.5) & 1) ? "#2f8f41" : "#287f39"; g.fillRect(0, y, 256, 1); }
  }
  const lineAt = (c, z, col = "#e9f5e9") => { g.fillStyle = col; g.fillRect(0, Math.round(c.hy + c.h * c.f / z), 256, 1); };
  function topBar() {
    g.fillStyle = "#04070f"; g.fillRect(0, 0, 256, 9);
    blText(g, `RND ${round}/5`, 3, 2, 1, "#bfdbfe");
    blText(g, `YOU ${goals}-${conceded} ${rival.replace(/^The /, "")}`, "c128", 2, 1, "#fff");
    for (let i = 0; i < 3; i++) { g.fillStyle = i < Math.min(3, streak) ? (flowOn() ? "#22d3ee" : "#fbbf24") : "#27324f"; g.fillRect(232 + i * 7, 2, 5, 5); }
    blText(g, "FLOW", 213, 2, 1, flowOn() ? "#22d3ee" : "#7384ad");
  }
  function bannerBox() {
    if (!banner) return;
    const k = banner.length > 6 ? 3 : 4, w = blTextW(banner, k), pop = settings.motion ? Math.round(Math.max(0, 1 - pt * 5) * 6) : 0;
    g.fillStyle = "rgba(4,7,18,.78)"; g.fillRect(128 - w / 2 - 6, 16 - pop, w + 12, 5 * k + 8);
    blText(g, banner, "c128", 20 - pop, k, bannerCol, "#0a0f1e");
  }
  function intro(text, sub) {                                      // a strip that slides across at the start of each half-round
    const t = clamp(pt / .25, 0, 1), out = clamp((pt - .75) / .2, 0, 1), x = Math.round((settings.motion ? (1 - ease(t)) * -256 + out * out * 256 : 0));
    g.fillStyle = "rgba(4,7,18,.85)"; g.fillRect(x, 58, 256, 30);
    g.fillStyle = card.color; g.fillRect(x, 58, 256, 1); g.fillRect(x, 87, 256, 1);
    blText(g, text, "c" + (128 + x), 63, 3, "#fff", "#0a0f1e");
    blText(g, sub, "c" + (128 + x), 80, 1, "#bfdbfe");
  }
  function keeperFig(c, z, fx, hx, hy, lk, view, ready, lean) {     // a keeper whose gloves are at (hx, hy) metres: stands, stretches or dives to get there
    const off = hx - fx, far = clamp((Math.hypot(off, Math.max(0, hy - 1.3)) - .75) / 1.3, 0, 1), side = Math.sign(off) || 1;
    const hipY = (1 - far) * (ready ? .78 : .9) + far * clamp(hy - .5, .32, 1.7);
    const hp = P(c, fx + off * .5 * far, hipY, z), hd = P(c, hx, hy, z), H = 1.9 * hp[2];
    blFigure(g, { hip: [hp[0], hp[1]], H, view, look: lk, crouch: ready ? .5 : .3 * (1 - far), roll: side * far * 1.25, lean: far ? 0 : lean || 0,
      liftL: far > .3 && side > 0 ? .5 : 0, liftR: far > .3 && side < 0 ? .5 : 0,
      handL: ready ? null : [hd[0] - 1, hd[1]], handR: ready ? null : [hd[0] + 1, hd[1]], armL: 1, armR: 1, num: view === "back" ? 1 : 0 });
  }
  function drawShoot() {
    const fly = phase === "s_fly", res = phase === "s_res";
    stands(4, 56, 0);
    g.fillStyle = "#101a3c"; g.fillRect(0, 59, 256, 12); g.fillStyle = "#2b3f7a"; g.fillRect(0, 59, 256, 1);        // advert boards
    const sx = -Math.floor(clock * 6) % 96; for (let i = 0; i < 4; i++) blText(g, "SOLLI-GAMES  BLUE LOCK", sx + i * 96, 62, 1, "#7fa6ff");
    grass(CS, 71, 23);
    lineAt(CS, ZG); lineAt(CS, 14.1);
    // the goal: back net first, then the keeper, then the frame
    const fl = P(CS, -BL.GW, 0, ZG), fr = P(CS, BL.GW, 0, ZG), ft = P(CS, 0, BL.GH, ZG)[1];
    const bl = P(CS, -BL.GW, 0, 21.3), br = P(CS, BL.GW, 0, 21.3), bt = P(CS, 0, 2.1, 21.3)[1];
    const hit = netHit && shot ? P(CS, netHit.x, netHit.y, 21.3) : null, amp = netHit ? Math.exp(-netHit.t * 4) * Math.cos(netHit.t * 22) * 5 : 0;
    const node = (x, y) => { if (!hit) return [x, y]; const d2 = (x - hit[0]) ** 2 + (y - hit[1]) ** 2, k = amp * Math.exp(-d2 / 260) * .1; return [x + (128 - x) * k, y + (34 - y) * k]; };
    g.globalAlpha = .42;
    for (let i = 0; i <= 12; i++) { const x = bl[0] + (br[0] - bl[0]) * i / 12; let a = node(x, bt); for (let j = 1; j <= 4; j++) { const b = node(x, bt + (bl[1] - bt) * j / 4); blBrush(g, a[0], a[1], b[0], b[1], 1, "#dfe8ff"); a = b; }
      const tx = fl[0] + (fr[0] - fl[0]) * i / 12; blBrush(g, tx, ft, x, bt, 1, "#dfe8ff"); }
    for (let j = 0; j <= 4; j++) { const y = bt + (bl[1] - bt) * j / 4; let a = node(bl[0], y); for (let i = 1; i <= 12; i++) { const b = node(bl[0] + (br[0] - bl[0]) * i / 12, y); blBrush(g, a[0], a[1], b[0], b[1], 1, "#dfe8ff"); a = b; }
      const fy = ft + (fl[1] - ft) * j / 4; blBrush(g, fl[0], fy, bl[0], y, 1, "#dfe8ff"); blBrush(g, fr[0], fy, br[0], y, 1, "#dfe8ff"); }
    g.globalAlpha = 1;
    // the ball in flight
    let ball = P(CS, 0, BL.R, ZB), hot = flowOn(), ballBehind = false, spin = clock * 3;
    if (shot && (fly || res)) {
      const s = fly ? pt / shot.T : 1, e = res ? pt : 0;
      let x = shot.tx * s, y = BL.R + (shot.ty - BL.R) * s + (.3 + (1 - Math.min(1, shot.power)) * .9) * 4 * s * (1 - s), z = ZB + (ZG - ZB) * s;
      if (res) {
        if (shot.kind === "on" && !kres.save) { z = ZG + Math.min(1.4, e * 9); y = Math.max(BL.R, shot.ty - e * e * 6); ballBehind = true; }          // into the net, then it drops
        else if (shot.kind === "on" || shot.kind === "post") { z = ZG - Math.min(4, e * 7); x = shot.tx + (shot.tx > 0 ? 1 : -1) * e * 2.5; y = Math.max(BL.R, shot.ty + e * 3 - e * e * 9); }   // pushed or bounced away
        else { z = ZG + e * 14; x = shot.tx * (1 + e * .7); y = shot.ty + e * 3; }                                                               // flies into the crowd
      }
      ball = P(CS, x, y, z); spin = clock * 18;
      const sh = P(CS, x, 0, z); if (z < ZG + 1.5) { g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(Math.round(sh[0] - ball[2] * .13), Math.round(sh[1]), Math.max(2, Math.round(ball[2] * .26)), 1); }
      if (hot && fly) for (let i = 1; i < 5; i++) { const q = Math.max(0, s - i * .035), tp = P(CS, shot.tx * q, BL.R + (shot.ty - BL.R) * q, ZB + (ZG - ZB) * q); g.fillStyle = i % 2 ? "#22d3ee" : "#60a5fa"; g.fillRect(Math.round(tp[0] - 1), Math.round(tp[1] - 1), 2, 2); }
    }
    const drawBall = () => { if (ball[1] > 9) blBall(g, ball[0], ball[1], Math.max(1.6, ball[2] * .16), spin, hot && fly); };
    if (ballBehind) drawBall();
    // the rival keeper
    const rest = [kv, 1.05];
    if (shot && (fly || res)) {
      const d = fly ? ease(clamp((pt - kres.react) / Math.max(.05, shot.T - kres.react), 0, 1)) : 1;
      keeperFig(CS, ZG, kv, rest[0] + (kres.hx - rest[0]) * d, rest[1] + (kres.hy - rest[1]) * d - (res ? Math.min(.25, pt * .5) : 0), rivalGK, "front", false, 0);
    } else {
      const hop = phase === "s_aim" ? Math.sin(clock * 7) * .06 : 0, kp = P(CS, kv + hop, 0, ZG);
      blFigure(g, { x: kp[0], y: kp[1], H: 1.9 * kp[2], view: "front", look: rivalGK, crouch: .45 + Math.sin(clock * 7) * .08, lean: guess * .16, armL: 1.05, armR: 1.05 });
    }
    g.fillStyle = "#f4f7ff"; g.fillRect(Math.round(fl[0]) - 1, Math.round(ft), 2, Math.round(fl[1] - ft) + 1); g.fillRect(Math.round(fr[0]), Math.round(ft), 2, Math.round(fr[1] - ft) + 1);
    g.fillRect(Math.round(fl[0]) - 1, Math.round(ft) - 1, Math.round(fr[0] - fl[0]) + 3, 2);
    if (!ballBehind) drawBall();
    // your striker, seen from behind
    const run = phase === "s_kick" ? clamp(pt / .26, 0, 1) : (fly || res) ? 1 : 0;
    const sp = P(CS, -1.3 + run * .8, 0, 7.4 + run * .65), H = 1.8 * sp[2];
    const pose = { x: sp[0], y: sp[1], H, view: "back", look, num: card.num };
    if (phase === "s_kick") Object.assign(pose, { liftL: run < .5 ? Math.abs(Math.sin(run * 12)) * .7 : 0, liftR: run < .55 ? .9 * run / .55 : 0, kick: run > .55 ? (run - .55) / .45 : 0, lean: -.1 + run * .2, armL: 1.3, armR: .9, crouch: .2 });
    else if (fly) Object.assign(pose, { kick: Math.max(0, 1 - pt * 4), armL: 1.2, armR: 1, crouch: .1 });
    else if (res && shot.kind === "on" && !kres.save) Object.assign(pose, { armL: 2.7, armR: 2.7, y: sp[1] - Math.round(Math.abs(Math.sin(pt * 9)) * 3) });
    else if (res) Object.assign(pose, { crouch: .25, droop: .5, armL: .15, armR: .15 });
    else Object.assign(pose, { crouch: .2 + charge * .25 + Math.sin(clock * 3) * .04, lean: -charge * .12, liftR: charge * .35, armL: .45 + charge * .5, armR: .45 + charge * .3 });
    if (flowOn()) for (let i = 0; i < 7; i++) { const a = clock * 2 + i * 1.7, fx = sp[0] + Math.sin(a * 1.3) * 10, fy = sp[1] - ((clock * 26 + i * 11) % H); g.fillStyle = i % 2 ? "#22d3ee" : "#3b82f6"; g.fillRect(Math.round(fx), Math.round(fy), 2, 2); }
    blFigure(g, pose);
    if (phase === "s_aim" || phase === "s_intro") {
      // the sight on the goal and the power bar
      const r = P(CS, aim.x + sway.x, aim.y + sway.y, ZG), [lo, hi] = blZone(card, flowOn());
      const col = charge > 1 ? "#fb7185" : charge >= lo && charge <= hi ? "#4ade80" : "#fff", rx = Math.round(r[0]), ry = Math.round(r[1]);
      g.fillStyle = "#0a0f1e"; g.fillRect(rx - 6, ry - 1, 13, 3); g.fillRect(rx - 1, ry - 6, 3, 13);
      g.fillStyle = col; g.fillRect(rx - 5, ry, 4, 1); g.fillRect(rx + 2, ry, 4, 1); g.fillRect(rx, ry - 5, 1, 4); g.fillRect(rx, ry + 2, 1, 4); g.fillRect(rx, ry, 1, 1);
      for (const [ox, oy] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) g.fillRect(rx + ox, ry + oy, 1, 1);
      const bx = 88, bw = 80, by = 150, u = bw / 1.2;
      g.fillStyle = "#0a0f1e"; g.fillRect(bx - 2, by - 2, bw + 4, 9);
      g.fillStyle = "#33415f"; g.fillRect(bx, by, bw, 5);
      g.fillStyle = "#facc15"; g.fillRect(bx + Math.round(hi * u), by, Math.round((1 - hi) * u), 5);
      g.fillStyle = "#22c55e"; g.fillRect(bx + Math.round(lo * u), by, Math.round((hi - lo) * u), 5);
      g.fillStyle = "#bbf7d0"; g.fillRect(bx + Math.round((lo + hi) / 2 * u) - 1, by, 2, 5);                          // the sweet spot: the fastest shot
      g.fillStyle = "#ef4444"; g.fillRect(bx + Math.round(u), by, bw - Math.round(u), 5);
      g.fillStyle = "rgba(255,255,255,.45)"; g.fillRect(bx, by, Math.round(Math.min(1.2, charge) * u), 5);
      g.fillStyle = "#fff"; g.fillRect(bx + Math.round(Math.min(1.2, charge) * u) - 1, by - 2, 2, 9);
      blText(g, charging ? (charge > 1 ? "TOO MUCH!" : charge >= lo ? "NOW!" : "POWER") : "HOLD TO CHARGE", "c128", 142, 1, charge >= lo && charge <= hi ? "#4ade80" : "#e2e8f0", "#0a0f1e");
    }
  }
  function drawDefend() {
    const fly = phase === "d_fly", res = phase === "d_res", runT = phase === "d_run" ? clamp(pt / .9, 0, 1) : (fly || res) ? 1 : 0;
    stands(22, 39, 12);
    grass(CD, 61, 70);
    for (const z of [111, 58.5, 22.5, 11.5, 6]) lineAt(CD, z, z > 50 ? "#bcd9bf" : "#e9f5e9");
    const fg = P(CD, 0, 0, 111); g.fillStyle = "#e9f5e9"; g.fillRect(Math.round(fg[0]) - 6, Math.round(fg[1]) - 4, 13, 1); g.fillRect(Math.round(fg[0]) - 6, Math.round(fg[1]) - 4, 1, 4); g.fillRect(Math.round(fg[0]) + 6, Math.round(fg[1]) - 4, 1, 4);
    const spot = P(CD, 0, 0, ZR - .4); g.fillStyle = "#e9f5e9"; g.fillRect(Math.round(spot[0]) - 1, Math.round(spot[1]), 3, 1);
    // the rival striker runs up and shoots
    const rp = P(CD, .9 - runT * .9, 0, ZR + 2.6 - runT * 2.6), k = fly ? Math.max(0, 1 - pt * 5) : res ? 0 : runT > .8 ? (runT - .8) / .2 : 0;
    blFigure(g, { x: rp[0], y: rp[1], H: 1.8 * rp[2], view: "front", look: rivalST, crouch: .15, liftL: runT > 0 && runT < .8 ? Math.max(0, Math.sin(pt * 16)) * .8 : 0, liftR: runT > 0 && runT < .8 ? Math.max(0, -Math.sin(pt * 16)) * .8 : 0,
      kick: k, armL: res && !caught ? 2.7 : .6, armR: res && !caught ? 2.7 : .6, droop: res && caught ? .5 : 0 });
    // the ball coming at you
    let b = P(CD, 0, BL.R, ZR - .4), bz = ZR - .4;
    if (fly || res) {
      const s = fly ? clamp(pt / rshot.T, 0, 1) : 1, e = res ? pt : 0;
      let x = rshot.tx * s, y = BL.R + (rshot.ty - BL.R) * s + .5 * 4 * s * (1 - s), z = ZR - .4 + (ZK - ZR + .4) * s;
      if (res && caught) { x = hand.x; y = hand.y; }
      else if (res) { z = Math.max(4.6, ZK - e * 9); y = Math.max(BL.R, rshot.ty - Math.max(0, e - .12) * 5); }                // past you, into the net
      b = P(CD, x, y, z); bz = z;
      const sh = P(CD, x, 0, z); g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(Math.round(sh[0] - b[2] * .12), Math.round(sh[1]), Math.max(2, Math.round(b[2] * .24)), 1);
      const show = card.id === "isagi" ? .2 : .35;
      if (fly && s >= show) {                                                                                                  // where it will arrive
        const q = P(CD, rshot.tx, rshot.ty, ZK), rr = Math.round(4 + (1 - s) * 9), cc = rshot.blast ? "#fb7185" : "#fde047";
        g.fillStyle = cc; for (let a = 0; a < 16; a++) { const an = a / 16 * 6.283 + clock * 3; g.fillRect(Math.round(q[0] + Math.cos(an) * rr), Math.round(q[1] + Math.sin(an) * rr), 1, 1); }
        g.fillRect(Math.round(q[0]), Math.round(q[1]), 1, 1);
      }
    }
    const drawBall = () => blBall(g, b[0], b[1], Math.max(2, b[2] * .2), clock * 16, rshot && rshot.blast && (fly || res));
    if (bz > ZK + .05) drawBall();
    // your goal frame and your keeper, seen from behind
    const pl = P(CD, -BL.GW, 0, 6), pr = P(CD, BL.GW, 0, 6), bar = P(CD, 0, BL.GH, 6)[1];
    g.fillStyle = "#f4f7ff"; g.fillRect(Math.round(pl[0]) - 1, Math.round(bar), 3, Math.round(pl[1] - bar)); g.fillRect(Math.round(pr[0]) - 1, Math.round(bar), 3, Math.round(pr[1] - bar));
    g.fillRect(Math.round(pl[0]) - 1, Math.round(bar) - 2, Math.round(pr[0] - pl[0]) + 3, 3);
    keeperFig(CD, ZK, feet, hand.x, hand.y, lookGK, "back", phase === "d_intro", 0);
    if (bz <= ZK + .05) drawBall();
    const gp = P(CD, hand.x, hand.y, ZK); g.fillStyle = caught && res ? "#4ade80" : "rgba(255,255,255,.9)";                    // glove marker
    for (const [ox, oy] of [[-5, -5], [4, -5], [-5, 4], [4, 4]]) g.fillRect(Math.round(gp[0]) + ox, Math.round(gp[1]) + oy, 2, 2);
    g.globalAlpha = .13; g.drawImage(net, netHit && settings.motion ? Math.round(Math.sin(netHit.t * 30) * Math.exp(-netHit.t * 4) * 4) : 0, 0); g.globalAlpha = 1;
  }
  function draw() {
    g.save();
    if (shake > 0 && settings.motion) g.translate(Math.round((Math.random() - .5) * shake * 5), Math.round((Math.random() - .5) * shake * 5));
    if (phase[0] === "s") drawShoot(); else drawDefend();
    for (const q of sparks) { g.fillStyle = q.col; g.fillRect(Math.round(q.x), Math.round(q.y), 2, 2); }
    g.restore();
    topBar(); bannerBox();
    if (phase === "s_intro") intro(`ROUND ${round}`, "YOUR SHOT");
    else if (phase === "d_intro") intro("DEFEND!", rival.toUpperCase() + " SHOOTS");
    else if (phase === "full") { g.fillStyle = "rgba(4,7,18,.6)"; g.fillRect(0, 9, 256, 151); blText(g, "FULL TIME", "c128", 30, 4, "#fff", "#0a0f1e"); blText(g, `${goals} - ${conceded}`, "c128", 60, 5, full.win ? "#4ade80" : full.draw ? "#fde047" : "#fb7185", "#0a0f1e"); blText(g, full.win ? "YOU WIN!" : full.draw ? "DRAW" : rival.replace(/^The /, "") + " WINS", "c128", 96, 2, "#e2e8f0", "#0a0f1e"); }
    const shut = (phase === "s_res" || phase === "d_res") ? clamp((pt - 1.55) / .15, 0, 1) : (phase === "s_intro" || phase === "d_intro") ? 1 - clamp(pt / .15, 0, 1) : 0;
    if (shut > 0 && settings.motion) { g.fillStyle = "#04070f"; const h = Math.round(80 * shut); g.fillRect(0, 0, 256, h); g.fillRect(0, 160 - h, 256, h); }
    screen.imageSmoothingEnabled = false; screen.drawImage(sheet, 0, 0, cv.width, cv.height);
  }
  function frame(now) {
    if (currentGame !== "bluelock" || !cv.isConnected) return;
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
    const k = Math.max(1, Math.min(6, Math.ceil(cv.clientWidth * (window.devicePixelRatio || 1) / 256)));     // whole-number zoom keeps every pixel square
    if (k !== scale) { scale = k; cv.width = 256 * k; cv.height = 160 * k; }
    clock += dt; pt += dt; swayT += dt * (flowOn() ? .7 : 1);
    cheer = Math.max(0, cheer - dt * .45); shake = Math.max(0, shake - dt * 3);
    kv += (kx - kv) * Math.min(1, dt * 7);
    if (netHit) netHit.t += dt;
    for (const q of sparks) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 60 * dt; q.life -= dt; }
    sparks = sparks.filter(q => q.life > 0);
    if (cheer > .5 && settings.motion && sparks.length < 60) sparks.push({ x: Math.random() * 256, y: 10, vx: (Math.random() - .5) * 20, vy: 20 + Math.random() * 30, life: 2.5, col: ["#fde047", "#22d3ee", "#fb7185", "#4ade80"][rand(0, 3)] });
    if (phase === "s_intro" && pt > 1) go("s_aim");
    else if (phase === "s_aim") {
      aim.x = clamp(aim.x + ((keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0)) * 7 * dt, -4.6, 4.6);
      aim.y = clamp(aim.y + ((keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0)) * 5 * dt, .12, 3.2);
      if (charging) {
        charge += card.speed * .95 * dt;
        if (!readDone && charge >= .45) { readDone = true; if (Math.random() < .25 + .07 * round) { guess = blSide(aim.x); kx = guess * .5; } }     // mid-charge the keeper may shift to where you are looking
        if (!read2 && charge >= .72) { read2 = true; if (Math.random() < .08 * round) { guess = blSide(aim.x); kx = guess * .5; } }                 // …and in the later rounds he sometimes follows a late switch too
        if (charge >= 1.2) { charge = 1.2; strike(); }
      }
      const A = .16 * card.steady * (1 + 1.6 * Math.min(1, charge)) * (flowOn() ? .5 : 1);
      sway = { x: A * Math.sin(swayT * 5.1), y: A * .6 * Math.sin(swayT * 7.3 + 1) };
    }
    else if (phase === "s_kick" && pt >= .26) { Sound.play(90, .12, "sine", .09); go("s_fly"); }
    else if (phase === "s_fly" && pt >= shot.T) shotResult();
    else if (phase === "s_res" && pt > 1.7) go("d_intro");
    else if (phase === "d_intro" && pt > 1.1) go("d_run");
    else if (phase === "d_run" || phase === "d_fly") {
      tgt.x = clamp(tgt.x + ((keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0)) * 9 * dt, -3.8, 3.8);
      tgt.y = clamp(tgt.y + ((keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0)) * 7 * dt, .15, 2.5);
      const ex = tgt.x - hand.x, ey = tgt.y - hand.y, d = Math.hypot(ex, ey), step = BL.HAND * dt;
      if (d <= step) { hand.x = tgt.x; hand.y = tgt.y; } else { hand.x += ex / d * step; hand.y += ey / d * step; }
      feet += clamp(hand.x * .8 - feet, -4.5 * dt, 4.5 * dt);
      if (phase === "d_run" && pt >= .9) { Sound.play(90, .12, "sine", .09); go("d_fly"); }
      else if (phase === "d_fly" && pt >= rshot.T) saveResult();
    }
    else if (phase === "d_res" && pt > 1.7) { if (round >= 5) finish(); else { round++; go("s_intro"); } }
    if (window.__sgBlWatch) window.__sgBlWatch({ phase, round, charge, guess, kx, aim, hand, rshot, zone: blZone(card, flowOn()) });     // the test scripts follow the match through this
    draw();
  }

  /* ----- input ----- */
  const abort = new AbortController(), sig = { signal: abort.signal };
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 256 / r.width, (e.clientY - r.top) * 160 / r.height]; };
  let drag = null;
  function point(e, down) {
    const [px, py] = at(e);
    if (phase === "s_aim" || phase === "s_intro") {
      if (e.pointerType === "touch") {                              // a finger drags the sight, so it never hides the goal
        if (down || !drag) drag = { px, py, ax: aim.x, ay: aim.y };
        aim.x = clamp(drag.ax + (px - drag.px) / 15.03, -4.6, 4.6); aim.y = clamp(drag.ay - (py - drag.py) / 15.03, .12, 3.2);
      } else { aim.x = clamp((px - CS.cx) / 15.03, -4.6, 4.6); aim.y = clamp(CS.h - (py - CS.hy) / 15.03, .12, 3.2); }
    } else if (phase[0] === "d") { tgt.x = clamp(CD.ox + (px - CD.cx) * ZK / CD.f, -3.8, 3.8); tgt.y = clamp(CD.h - (py - CD.hy) * ZK / CD.f, .15, 2.5); }
  }
  cv.addEventListener("pointerdown", (e) => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {} point(e, true); if (phase === "s_aim" && !charging) { charging = true; charge = 0; } }, sig);
  cv.addEventListener("pointermove", (e) => point(e, false), sig);
  cv.addEventListener("pointerup", () => { drag = null; strike(); }, sig);
  cv.addEventListener("pointercancel", () => { drag = null; charging = false; charge = 0; }, sig);
  window.addEventListener("keydown", (e) => {
    if (currentGame !== "bluelock" || !card || phase === "full") return;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyA", "KeyD", "KeyW", "KeyS", "Space"].includes(e.code)) {
      e.preventDefault(); keys[e.code] = true;
      if (e.code === "Space" && !e.repeat && phase === "s_aim" && !charging) { charging = true; charge = 0; }
    }
  }, sig);
  window.addEventListener("keyup", (e) => { if (currentGame !== "bluelock") return; keys[e.code] = false; if (e.code === "Space" && card && phase !== "full") { e.preventDefault(); strike(); } }, sig);
  gameCleanup = () => { cancelAnimationFrame(raf); abort.abort(); };
  selectScreen();
}

/* ---------- Cipher Hunt ---------- */
function gameNumber() {
  const target = rand(1, 50), tried = [];
  let left = 7, done = false, lo = 1, hi = 50;
  $("#gameMount").innerHTML = `
    <p class="game-status" id="nStatus">The secret number is between 1 and 50. Seven attempts.</p>
    <div class="range-bar" aria-hidden="true"><i id="nRange"></i></div>
    <p class="range-ends" aria-hidden="true"><span>1</span><span>50</span></p>
    <form class="game-controls" id="nForm">
      <input class="game-input" id="nGuess" type="number" inputmode="numeric" min="1" max="50" required placeholder="1–50" aria-label="Your guess">
      <button class="btn btn-primary" type="submit">Guess</button>
    </form>
    <div class="guess-chips" id="nChips" aria-label="Your guesses so far"></div>
    <p class="game-result" id="nResult" aria-live="polite"></p>`;
  const input = $("#nGuess"), status = $("#nStatus"), result = $("#nResult");
  const paint = () => {                 // v10: the bar shows the numbers that are still possible, the chips show each guess
    $("#nRange").style.left = (lo - 1) * 2 + "%"; $("#nRange").style.width = Math.max(1, hi - lo + 1) * 2 + "%";
    $("#nChips").innerHTML = tried.map(([g, d]) => `<span class="chip">${g} ${d}</span>`).join("");
  };
  $("#nForm").addEventListener("submit", (e) => {
    e.preventDefault(); if (done) return;
    const g = Number(input.value);
    if (!Number.isInteger(g) || g < 1 || g > 50) { status.textContent = "Pick a whole number from 1 to 50."; return; }
    left--; input.value = "";
    if (g === target) {
      done = true; input.disabled = true; tried.push([g, "✔"]); lo = hi = g; paint();
      const pts = Math.max(10, 100 - (6 - left) * 12), used = 7 - left;
      status.textContent = "You cracked the cipher!";
      result.textContent = `Correct — it was ${target}. +${pts} SI base`;
      return recordScore("number", pts, `Cracked the cipher in ${used} guess${used === 1 ? "" : "es"}`);
    }
    tried.push([g, g < target ? "↑" : "↓"]);
    if (g < target) lo = Math.max(lo, g + 1); else hi = Math.min(hi, g - 1);
    paint();
    if (left <= 0) {
      done = true; input.disabled = true; Sound.lose();
      status.textContent = `Out of guesses — it was ${target}.`;
      result.textContent = "Better luck next round!";
      return recordScore("number", 0, "Ran out of guesses");
    }
    Sound.play(g < target ? 400 : 320, .05);
    status.textContent = `${g < target ? "Too low!" : "Too high!"} It is between ${lo} and ${hi}. ${left} attempt${left === 1 ? "" : "s"} left.`;
    input.focus();
  });
  paint(); input.focus();
}

/* ---------- Mind Matrix ---------- */
function gameMemory() {
  const symbols = shuffle(["◆","●","★","▲","✦","♥","☀","✿","◆","●","★","▲","✦","♥","☀","✿"]);
  const revealed = Array(16).fill(false), matched = Array(16).fill(false);
  let open = [], moves = 0, pairs = 0, done = false, t0 = 0, ticker = null;
  $("#gameMount").innerHTML = `
    <p class="game-status"><span id="mStatus">Moves: 0 · Pairs: 0/8</span> · ⏱ <span id="mTime">0:00</span></p>
    <div class="game-board memory-board" id="mBoard" aria-label="Memory board"></div>
    <p class="game-result" id="mResult" aria-live="polite"></p>
    <div class="game-controls"><button class="btn" id="mRestart">Shuffle & restart ↻</button></div>`;
  const board = $("#mBoard"), status = $("#mStatus"), result = $("#mResult");
  const time = () => { const s = t0 ? Math.floor((Date.now() - t0) / 1000) : 0; return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  function draw(flip = []) {            // v10: only the tiles in `flip` play the turn-over animation
    board.innerHTML = symbols.map((s, i) => {
      const show = revealed[i] || matched[i];
      return `<button class="game-tile${matched[i] ? " correct" : ""}${flip.includes(i) ? " flip" : ""}" data-i="${i}" ${matched[i] || done ? "disabled" : ""} aria-label="${show ? escapeHTML(s) : "Hidden tile"}">${show ? escapeHTML(s) : "?"}</button>`;
    }).join("");
    status.textContent = `Moves: ${moves} · Pairs: ${pairs}/8`;
  }
  if (hasPass("peek")) {
    for (let i = 0; i < 16; i++) revealed[i] = true;
    draw(); result.textContent = "👁 Third Eye — memorise fast!";
    later(() => {
      if (currentGame !== "memory") return;
      for (let i = 0; i < 16; i++) revealed[i] = matched[i];
      draw(); result.textContent = "";
    }, 1400);
  } else draw();
  board.addEventListener("click", (e) => {
    const b = e.target.closest("[data-i]");
    if (!b || done || open.length >= 2) return;
    const i = Number(b.dataset.i);
    if (matched[i] || revealed[i]) return;
    if (!t0) { t0 = Date.now(); ticker = setInterval(() => { const el = document.getElementById("mTime"); if (el && !done) el.textContent = time(); }, 500); }   // the clock starts on your first flip
    Sound.play(500, .05);
    revealed[i] = true; open.push(i); draw([i]);
    if (open.length < 2) return;
    moves++;
    const [a, c] = open;
    if (symbols[a] === symbols[c]) {
      matched[a] = matched[c] = true; open = []; pairs++; draw();
      if (pairs === 8) {
        done = true; clearInterval(ticker); $("#mTime").textContent = time();
        const pts = Math.max(10, 100 - moves * 4);
        result.textContent = `All pairs found in ${moves} moves! +${pts} SI base`;
        recordScore("memory", pts, `Cleared in ${moves} moves · ${time()}`);
      } else { Sound.play(680, .07); result.textContent = "Nice match!"; }
      return;
    }
    status.textContent = `Moves: ${moves} · Pairs: ${pairs}/8`;
    result.textContent = "Not a pair — remember them!";
    later(() => {
      if (currentGame !== "memory") return;
      revealed[a] = revealed[c] = false; open = [];
      result.textContent = ""; draw();
    }, 750);
  });
  $("#mRestart").addEventListener("click", () => { clearInterval(ticker); gameMemory(); });
  gameCleanup = () => clearInterval(ticker);
}

/* ---------- Reflex Storm ---------- */
function gameReaction() {
  let phase = "idle", t = 0, id = null, viaDown = false;
  const bestMs = () => bestScore("reaction") > 0 ? 1000 - bestScore("reaction") : 0;
  $("#gameMount").innerHTML = `
    <p class="game-status" id="rStatus">Wait for green, then hit the pad as fast as you can.${bestMs() ? ` Your best: ${bestMs()} ms.` : ""}</p>
    <div class="game-controls"><button class="btn btn-primary reaction-btn" id="rBtn">Start round ⚡</button></div>
    <p class="game-result" id="rResult" aria-live="polite"></p>`;
  const btn = $("#rBtn"), status = $("#rStatus"), result = $("#rResult");
  const paint = (bg, fg) => { btn.style.background = bg; btn.style.color = fg; };
  function start() {
    hideRoundCard();
    phase = "waiting"; result.textContent = "";
    status.textContent = "Wait for green… don't press early!";
    btn.textContent = "Wait for it…"; paint("#7f1d3a", "#ffe4e6");
    id = later(() => {
      if (currentGame !== "reaction" || phase !== "waiting") return;
      phase = "ready"; t = performance.now();
      Sound.play(880, .1); btn.textContent = "HIT NOW!"; paint("#14532d", "#dcfce7");
      status.textContent = "GO GO GO!";
    }, rand(1200, 3200));
  }
  function hit() {
    if (phase === "idle" || phase === "done" || phase === "early") return start();
    if (phase === "waiting") {
      clearTimeout(id); timers.delete(id); phase = "early"; Sound.lose();
      status.textContent = "Too early!";
      result.textContent = "Wait for the green signal, then press.";
      btn.textContent = "Try again"; paint("", ""); return;
    }
    const ms = Math.max(1, Math.round(performance.now() - t));
    const pts = Math.max(1, 1000 - ms);
    phase = "done";
    status.textContent = `Reaction time: ${ms} ms — ${ms < 200 ? "⚡ lightning!" : ms < 260 ? "fast!" : ms < 340 ? "solid." : "keep practising."}`;
    result.textContent = `+${pts} SI base`;
    btn.textContent = "Play another round"; paint("", "");
    recordScore("reaction", pts, `${ms} ms reaction`, start);
  }
  // v10: the clock stops when the button goes DOWN (a click only fires when you let go, which added the length of your press to every time)
  btn.addEventListener("pointerdown", (e) => { if (e.button > 0) return; viaDown = true; hit(); });
  btn.addEventListener("keydown", (e) => { if ((e.code === "Space" || e.code === "Enter") && !e.repeat) { e.preventDefault(); viaDown = true; hit(); } });
  btn.addEventListener("keyup", (e) => { if (e.code === "Space" || e.code === "Enter") e.preventDefault(); });
  btn.addEventListener("click", () => { if (viaDown) { viaDown = false; return; } hit(); });
}

/* ---------- Math Blaze ---------- */
function gameMath() {
  const LIMIT = 10;                     // v10: seconds per question; answer within 4 s for +5
  let n = 0, score = 0, correct = 0, answer = 0, done = false, lock = false, t0 = 0, raf = 0;
  $("#gameMount").innerHTML = `
    <p class="game-status" id="qProg">Question 1 of 10</p>
    <h3 class="math-prompt" id="qText"></h3>
    <div class="q-timer" aria-hidden="true"><i id="qBar"></i></div>
    <form class="game-controls" id="qForm">
      <input class="game-input" id="qAns" type="number" inputmode="numeric" required placeholder="Your answer" aria-label="Your answer">
      <button class="btn btn-primary" id="qGo" type="submit">Answer</button>
    </form>
    <p class="game-result" id="qFeed" aria-live="polite"></p>`;
  const prompt = $("#qText"), prog = $("#qProg"), feed = $("#qFeed"), input = $("#qAns"), go = $("#qGo"), bar = $("#qBar");
  function next() {
    n++;
    const op = rand(1, 3); let a, b;
    if (op === 1) { a = rand(2, 50); b = rand(2, 50); answer = a + b; prompt.textContent = `${a} + ${b} = ?`; }
    else if (op === 2) { a = rand(10, 60); b = rand(1, a); answer = a - b; prompt.textContent = `${a} − ${b} = ?`; }
    else { a = rand(2, 12); b = rand(2, 12); answer = a * b; prompt.textContent = `${a} × ${b} = ?`; }
    prog.textContent = `Question ${n} of 10 · Score ${score} · ${LIMIT} seconds each, +5 if you answer within 4`;
    input.value = ""; input.disabled = false; go.disabled = false; input.focus();
    t0 = performance.now();
  }
  function settle(val) {                // val = the number typed, or null when the time ran out
    lock = true; input.disabled = true; go.disabled = true;
    const quick = (performance.now() - t0) / 1000 <= 4;
    if (val === answer) { correct++; score += quick ? 15 : 10; Sound.play(700, .06); feed.textContent = quick ? "Correct and fast! +15" : "Correct! +10"; }
    else { Sound.play(220, .12); feed.textContent = val === null ? `Time! It was ${answer}.` : `Not quite — it was ${answer}.`; }
    if (n >= 10) later(() => {
      done = true;
      prog.textContent = `Done: ${correct}/10 correct`;
      prompt.textContent = "Challenge complete!";
      feed.textContent = `+${score} SI base`;
      recordScore("math", score, `${correct}/10 correct`);
    }, 550);
    else later(() => { if (currentGame !== "math" || done) return; lock = false; feed.textContent = ""; next(); }, 650);
  }
  (function tick() {
    if (currentGame !== "math" || !bar.isConnected) return;
    raf = requestAnimationFrame(tick);
    if (done || lock) return;
    const left = Math.max(0, LIMIT - (performance.now() - t0) / 1000);
    bar.style.width = left / LIMIT * 100 + "%";
    bar.classList.toggle("low", left < 3);
    if (left <= 0) settle(null);
  })();
  $("#qForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (done || lock || input.value.trim() === "") return;
    settle(Number(input.value));
  });
  gameCleanup = () => cancelAnimationFrame(raf);
  next();
}

/* ---------- RPS Showdown ---------- */
function gameRPS() {
  const opts = [{id:"rock",name:"Rock",s:"✊"},{id:"paper",name:"Paper",s:"✋"},{id:"scissors",name:"Scissors",s:"✌"}];
  let played = 0, w = 0, l = 0, d = 0, done = false, busy = false;
  const beats = (a, b) => (a === "rock" && b === "scissors") || (a === "paper" && b === "rock") || (a === "scissors" && b === "paper");
  const nm = (x) => opts.find(o => o.id === x);
  $("#gameMount").innerHTML = `
    <p class="game-status" id="pStatus">Round 1 of 5 · Best of five!</p>
    <div class="rps-duel" id="pDuel" aria-hidden="true"><span class="rps-hand" id="pMine">✊</span><b>VS</b><span class="rps-hand" id="pTheirs">✊</span></div>
    <div class="game-choice-list">${opts.map(o => `<button class="game-choice" data-rps="${o.id}"><span class="choice-emoji">${o.s}</span>${o.name}</button>`).join("")}</div>
    <p class="game-result" id="pResult" aria-live="polite">Make your first choice.</p>`;
  const status = $("#pStatus"), result = $("#pResult"), duel = $("#pDuel"), handA = $("#pMine"), handB = $("#pTheirs");
  $$("[data-rps]").forEach(btn => btn.addEventListener("click", () => {
    if (done || busy) return;
    busy = true;
    const mine = btn.dataset.rps, theirs = opts[rand(0, 2)].id;
    handA.textContent = handB.textContent = "✊"; handA.className = handB.className = "rps-hand";
    duel.classList.add("shake"); result.textContent = "Rock… paper… scissors…";
    later(() => {                         // v10: both hands shake, then show together
      if (currentGame !== "rps") return;
      duel.classList.remove("shake");
      const win = beats(mine, theirs), tie = mine === theirs;
      handA.textContent = nm(mine).s; handB.textContent = nm(theirs).s;
      handA.classList.add(tie ? "tie" : win ? "win" : "lose"); handB.classList.add(tie ? "tie" : win ? "lose" : "win");
      played++;
      if (tie) d++; else if (win) w++; else l++;
      Sound.play(win ? 660 : tie ? 440 : 240, .07);
      result.textContent = `You: ${nm(mine).name} · CPU: ${nm(theirs).name} — ${tie ? "Draw!" : win ? "You win!" : "CPU wins!"}`;
      busy = false;
      if (played >= 5) {
        done = true;
        const pts = w * 20 + d * 5;
        status.textContent = `Final — You ${w} · CPU ${l} · Draws ${d}`;
        result.textContent += ` +${pts} SI base.`;
        $$("[data-rps]").forEach(b => (b.disabled = true));
        recordScore("rps", pts, `${w}W ${l}L ${d}D`);
      } else status.textContent = `Round ${played + 1} of 5 · W ${w} · L ${l} · D ${d}`;
    }, settings.motion ? 520 : 120);
  }));
}

/* ---------- Tic Tac Tactics ---------- */
function gameTicTacToe() {
  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  let mode = "cpu", diff = "hard", b = Array(9).fill(""), turn = "X", done = false, winLine = null;
  const mount = $("#gameMount");
  mount.innerHTML = `
    <div class="chip-row" id="tModes">
      <button class="filter-btn active" data-tmode="cpu">🤖 vs Computer</button>
      <button class="filter-btn" data-tmode="2p">👥 2 Players</button>
      <span id="tDiffWrap" style="display:inline-flex;gap:8px">
        <button class="filter-btn" data-tdiff="easy">Easy</button>
        <button class="filter-btn active" data-tdiff="hard">Hard</button>
      </span>
    </div>
    <p class="game-status" id="tStatus">You are X. Get three in a row!</p>
    <div class="game-board ttt-board" id="tBoard"></div>
    <p class="game-result" id="tResult" aria-live="polite"></p>
    <div class="game-controls"><button class="btn hidden" id="tRestart">Play again ↻</button></div>`;
  const board = $("#tBoard"), status = $("#tStatus"), result = $("#tResult");
  const winOf = (bd) => {
    for (const L of LINES) { const [x, y, z] = L; if (bd[x] && bd[x] === bd[y] && bd[x] === bd[z]) return { p: bd[x], line: L }; }
    return bd.every(Boolean) ? { p: "draw", line: [] } : null;
  };
  function aiMove() {
    if (diff === "easy" && Math.random() < .6) {
      const open = b.map((v, i) => (v ? null : i)).filter(v => v !== null);
      return open[rand(0, open.length - 1)];
    }
    for (const p of ["O", "X"]) for (const L of LINES) {
      const v = L.map(i => b[i]);
      if (v.filter(x => x === p).length === 2 && v.includes("")) return L[v.indexOf("")];
    }
    if (!b[4]) return 4;
    const corners = [0, 2, 6, 8].filter(i => !b[i]);
    if (corners.length) return corners[rand(0, corners.length - 1)];
    const open = b.map((v, i) => (v ? null : i)).filter(v => v !== null);
    return open[rand(0, open.length - 1)];
  }
  function draw() {
    board.innerHTML = b.map((v, i) =>
      `<button class="board-cell${winLine?.includes(i) ? " win-cell" : ""}" data-i="${i}" ${v || done ? "disabled" : ""}>${v}</button>`).join("");
  }
  function end(w) {
    done = true; winLine = w.line; draw();
    if (w.p === "draw") { status.textContent = "Draw!"; Sound.play(440, .15); if (mode === "cpu") { result.textContent = "+30 SI base."; recordScore("tictactoe", 30, "Draw", restart); } else result.textContent = "Well matched!"; }
    else if (w.p === "X" && mode === "cpu") { status.textContent = "You win! 🎉"; result.textContent = "+100 SI base"; Sound.win(); recordScore("tictactoe", 100, "Victory", restart); }
    else if (mode === "2p") { status.textContent = `Player ${w.p} wins! 🎉`; result.textContent = "Duel complete — no score recorded."; Sound.win(); }
    else { status.textContent = "Computer wins this one."; result.textContent = "No coins — try again!"; Sound.lose(); recordScore("tictactoe", 0, "Defeat", restart); }
    if (mode === "2p") $("#tRestart").classList.remove("hidden");
  }
  function restart() {
    b = Array(9).fill(""); turn = "X"; done = false; winLine = null;
    status.textContent = mode === "cpu" ? "You are X. Get three in a row!" : "Player X starts. Take turns!";
    result.textContent = ""; $("#tRestart").classList.add("hidden"); hideRoundCard(); draw();
  }
  function place(i) {
    b[i] = turn; Sound.play(520, .06); draw();
    let w = winOf(b);
    if (w) return end(w);
    turn = turn === "X" ? "O" : "X";
    if (mode === "cpu" && turn === "O") {
      status.textContent = "Computer thinking…";
      later(() => {
        if (currentGame !== "tictactoe" || done) return;
        b[aiMove()] = "O"; draw();
        w = winOf(b);
        if (w) end(w); else { turn = "X"; status.textContent = "Your turn."; }
      }, 420);
    } else status.textContent = mode === "2p" ? `Player ${turn}'s turn.` : "Your turn.";
  }
  board.addEventListener("click", (e) => {
    const cell = e.target.closest("[data-i]");
    if (!cell || done) return;
    const i = Number(cell.dataset.i);
    if (b[i] || (mode === "cpu" && turn === "O")) return;
    place(i);
  });
  mount.addEventListener("click", (e) => {
    const m = e.target.closest("[data-tmode]");
    if (m) {
      mode = m.dataset.tmode;
      $$("#tModes [data-tmode]").forEach(x => x.classList.toggle("active", x === m));
      $("#tDiffWrap").style.display = mode === "cpu" ? "inline-flex" : "none";
      b = Array(9).fill(""); turn = "X"; done = false; winLine = null;
      status.textContent = mode === "cpu" ? "You are X. Get three in a row!" : "Player X starts. Take turns!";
      result.textContent = ""; $("#tRestart").classList.add("hidden"); hideRoundCard(); draw(); return;
    }
    const d = e.target.closest("[data-tdiff]");
    if (d) {
      diff = d.dataset.tdiff;
      $$("#tModes [data-tdiff]").forEach(x => x.classList.toggle("active", x === d));
      b = Array(9).fill(""); turn = "X"; done = false; winLine = null;
      status.textContent = `Difficulty: ${diff}. Your move!`;
      result.textContent = ""; $("#tRestart").classList.add("hidden"); hideRoundCard(); draw();
    }
  });
  $("#tRestart").addEventListener("click", restart);
  draw();
}

/* ---------- Word Forge ---------- */
function gameScramble() {
  const words = shuffle(WORDS).slice(0, 5);
  let round = 0, score = 0, solvedN = 0, current = "", shown = "", solved = false, hinted = false, picks = [];
  $("#gameMount").innerHTML = `
    <p class="game-status" id="wStatus">Round 1 of 5 · Score 0</p>
    <div class="scramble-word" id="wTiles"></div>
    <form class="game-controls" id="wForm">
      <input class="game-input" id="wGuess" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Tap the letters or type" aria-label="Unscrambled word">
      <button class="btn btn-primary" type="submit">Solve</button>
    </form>
    <div class="game-controls" style="margin-top:10px">
      <button class="btn" type="button" id="wBack" aria-label="Remove the last letter">⌫</button>
      <button class="btn" type="button" id="wShuffle">Shuffle</button>
      <button class="btn" type="button" id="wHint">Hint · half points</button>
      <button class="btn" type="button" id="wSkip">Skip</button>
    </div>
    <p class="game-result" id="wResult" aria-live="polite"></p>`;
  const tiles = $("#wTiles"), status = $("#wStatus"), result = $("#wResult"), input = $("#wGuess");
  const scrambleWord = (w) => { let s = w, g = 0; while (s === w && g++ < 20) s = shuffle(w.split("")).join(""); return s; };
  // v10: the letters are buttons — tap them in order to build the word (typing still works)
  function paintTiles() {
    tiles.innerHTML = shown.split("").map((ch, i) => `<button type="button" class="letter" data-i="${i}" style="animation-delay:${i * 50}ms" aria-label="Letter ${ch}">${ch}</button>`).join("");
    picks = []; input.value = "";
  }
  function syncTiles() {
    tiles.querySelectorAll(".letter").forEach((b, i) => { const used = picks.includes(i); b.disabled = used; b.classList.toggle("used", used); });
    input.value = picks.map(i => shown[i]).join("");
  }
  const applyHint = () => { picks = [shown.indexOf(current[0])]; syncTiles(); };
  function nextWord() {
    if (round >= 5) return finish();
    solved = false; hinted = false;
    current = words[round]; shown = scrambleWord(current);
    paintTiles();
    $("#wHint").disabled = false;
    status.textContent = `Round ${round + 1} of 5 · Score ${score} · ${current.length} letters`;
    result.textContent = ""; input.disabled = false;
    if (matchMedia("(hover:hover)").matches) input.focus();           // on a phone the keyboard stays down: the letters can be tapped
  }
  function finish() {
    input.disabled = true;
    tiles.querySelectorAll(".letter").forEach(b => (b.disabled = true));
    ["wBack", "wShuffle", "wHint", "wSkip"].forEach(id => ($("#" + id).disabled = true));
    status.textContent = "Forge complete!";
    result.textContent = `+${score} SI base`;
    recordScore("scramble", score, `${solvedN}/5 words`);
  }
  function check() {
    if (solved || round >= 5) return;
    if (input.value.trim().toUpperCase() === current) {
      const pts = hinted ? 10 : 20;
      solved = true; score += pts; solvedN++; Sound.play(720, .1);
      result.textContent = `Correct! "${current}" +${pts}`;
      round++;
      later(() => { if (currentGame === "scramble") nextWord(); }, 900);
    } else {
      Sound.play(240, .1); result.textContent = "Not that word — try again!";
      if (picks.length === shown.length) later(() => { if (currentGame === "scramble" && !solved) { picks = []; syncTiles(); if (hinted) applyHint(); } }, 500);
    }
  }
  tiles.addEventListener("click", (e) => {
    const b = e.target.closest(".letter");
    if (!b || solved || b.disabled) return;
    picks.push(Number(b.dataset.i)); Sound.play(520, .04); syncTiles();
    if (picks.length === shown.length) check();
  });
  input.addEventListener("input", () => {                             // typing by hand: free every letter tile again
    if (!picks.length) return;
    picks = []; tiles.querySelectorAll(".letter").forEach(b => { b.disabled = false; b.classList.remove("used"); });
  });
  $("#wForm").addEventListener("submit", (e) => { e.preventDefault(); check(); });
  $("#wBack").addEventListener("click", () => { if (solved) return; if (picks.length) { picks.pop(); syncTiles(); } else input.value = input.value.slice(0, -1); });
  $("#wShuffle").addEventListener("click", () => { if (solved) return; shown = scrambleWord(current); paintTiles(); if (hinted) applyHint(); });
  $("#wHint").addEventListener("click", () => {
    if (solved) return;
    hinted = true; $("#wHint").disabled = true; applyHint();
    result.textContent = `It starts with "${current[0]}". This word now pays 10.`;
  });
  $("#wSkip").addEventListener("click", () => {
    if (solved) return;
    solved = true;
    result.textContent = `The word was "${current}".`;
    round++;
    later(() => { if (currentGame === "scramble") nextWord(); }, 900);
  });
  nextWord();
}

/* ---------- Echo Pulse ---------- */
function gameSimon() {
  const PADS = [
    { color:"#22d3ee", freq:329.63 }, { color:"#fb7185", freq:261.63 },
    { color:"#4ade80", freq:392.00 }, { color:"#fbbf24", freq:440.00 }
  ];
  let seq = [], idx = 0, accepting = false, over = false;
  const bestLevel = bestScore("simon") > 0 ? bestScore("simon") / 10 + 1 : 0;
  $("#gameMount").innerHTML = `
    <p class="simon-level" id="sLevel">Level 1</p>
    <p class="game-status" id="sStatus">Press start to watch the pattern. It gets faster as you climb.${bestLevel ? ` Your best: level ${bestLevel}.` : ""}</p>
    <div class="simon-grid" id="sGrid">
      ${PADS.map((p, i) => `<button class="pad" data-pad="${i}" style="background:${p.color};color:${p.color}" aria-label="Pad ${i + 1}"></button>`).join("")}
    </div>
    <p class="game-result" id="sResult" aria-live="polite"></p>
    <div class="game-controls"><button class="btn btn-primary" id="sStart">Start</button></div>
    <p class="runner-hint" style="color:var(--muted)">Keys 1 2 3 4 press the pads too.</p>`;
  const grid = $("#sGrid"), status = $("#sStatus"), level = $("#sLevel"), result = $("#sResult");
  const gap = () => Math.max(300, 620 - (seq.length - 1) * 28);         // v10: the pattern plays faster on higher levels
  function flash(i, dur = 380) {
    const pad = grid.querySelector(`[data-pad="${i}"]`);
    pad.classList.add("lit");
    Sound.play(PADS[i].freq, dur / 1000, "sine", .07);
    later(() => pad.classList.remove("lit"), dur);
  }
  function playback() {
    accepting = false;
    status.textContent = "Watch the pattern…";
    const g = gap();
    seq.forEach((p, i) => later(() => { if (currentGame === "simon" && !over) flash(p, g * .6); }, g * (i + 1)));
    later(() => {
      if (currentGame !== "simon" || over) return;
      accepting = true; idx = 0;
      status.textContent = "Your turn — repeat it!";
    }, g * (seq.length + 1));
  }
  function nextLevel() { seq.push(rand(0, 3)); level.textContent = `Level ${seq.length}`; playback(); }
  function fail() {
    over = true; accepting = false; Sound.lose();
    const pts = (seq.length - 1) * 10;
    status.textContent = `Wrong pad! You reached level ${seq.length}.`;
    result.textContent = pts > 0 ? `+${pts} SI base` : "Try again!";
    recordScore("simon", pts, `Reached level ${seq.length}`, () => { gameSimon(); $("#sStart").click(); });
  }
  function press(i) {
    if (!accepting) return;
    flash(i, 250);
    if (i !== seq[idx]) return fail();
    idx++;
    if (idx === seq.length) {
      accepting = false;
      result.textContent = "Perfect! Level up…";
      later(() => { if (currentGame === "simon" && !over) { result.textContent = ""; nextLevel(); } }, 900);
    }
  }
  grid.addEventListener("click", (e) => { const pad = e.target.closest("[data-pad]"); if (pad) press(Number(pad.dataset.pad)); });
  const abort = new AbortController();
  window.addEventListener("keydown", (e) => {
    if (currentGame !== "simon") return;
    const m = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
    if (m) { e.preventDefault(); press(Number(m[1]) - 1); }
  }, { signal: abort.signal });
  gameCleanup = () => abort.abort();
  $("#sStart").addEventListener("click", () => { if (!seq.length || over) { hideRoundCard(); over = false; seq = []; result.textContent = ""; nextLevel(); } });
}

/* ---------- Serpentix ---------- */
function gameSnake() {
  $("#gameMount").innerHTML = `
    <div class="runner-wrap">
      <canvas id="snakeCanvas" width="400" height="400" aria-label="Snake game"></canvas>
      <div class="snake-score" id="snakeScore">SCORE: 0</div>
      <div class="runner-actions"><button class="runner-btn" id="snakeStart">START</button><button class="btn" id="snakePause" disabled>Pause</button></div>
      <div class="dpad" aria-label="Direction controls">
        <span class="dp-blank"></span><button data-dir="up" aria-label="Up">▲</button><span class="dp-blank"></span>
        <button data-dir="left" aria-label="Left">◀</button><button data-dir="down" aria-label="Down">▼</button><button data-dir="right" aria-label="Right">▶</button>
      </div>
      <p class="runner-hint">${hasTouch() ? "Swipe on the board or tap the arrows" : "Arrow keys or WASD"} · eat orbs, dodge walls and yourself. Gold orbs pay triple but fade fast.${hasTouch() ? "" : " P pauses."}</p>
    </div>`;
  const cv = $("#snakeCanvas"), ctx = crispCanvas(cv, 400, 400);
  const COLS = 20, ROWS = 20, CELL = 20;
  let snake = null, dir, queue = [], food = null, gold = null, score = 0, orbs = 0, dead = false, speed = 150, started = false, paused = false;
  let timer = null, raf = 0, tickAt = 0, lastTail = null, bits = [], pausedAt = 0, drawnAt = 0;
  const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#a78bfa";
  const maxSpeed = () => hasPass("slow") ? 95 : 75;
  function freeCell() {
    let f;
    do { f = { x: rand(0, COLS - 1), y: rand(0, ROWS - 1) }; } while (snake.some(s => s.x === f.x && s.y === f.y) || [food, gold].some(o => o && o.x === f.x && o.y === f.y));
    return f;
  }
  function scoreText() {
    const hearts = scores.inv.life ? ` · ❤${scores.inv.life}` : "";
    $("#snakeScore").textContent = `SCORE: ${score}${hearts}`;
  }
  function place() {
    snake = [{x:8,y:10},{x:7,y:10},{x:6,y:10}];
    dir = {x:1,y:0}; queue = []; lastTail = {x:5,y:10}; tickAt = performance.now();
  }
  function reset() {
    hideRoundCard();
    place(); food = null; gold = null; bits = [];
    score = 0; orbs = 0; dead = false; speed = 150; started = true; paused = false;
    food = freeCell(); scoreText();
    $("#snakePause").disabled = false; $("#snakePause").textContent = "Pause";
    loop();
  }
  function setDir(d) {
    const nd = { up:{x:0,y:-1}, down:{x:0,y:1}, left:{x:-1,y:0}, right:{x:1,y:0} }[d];
    if (!nd) return;
    const prev = queue.length ? queue[queue.length - 1] : dir;         // v10: two quick turns are both remembered, so fast corners no longer get lost
    if ((nd.x === -prev.x && nd.y === -prev.y) || (nd.x === prev.x && nd.y === prev.y)) return;
    if (queue.length < 2) queue.push(nd);
  }
  function burst(c, col) {
    for (let i = 0; i < 10; i++) { const a = Math.random() * 6.283, v = 40 + Math.random() * 90; bits.push({ x: c.x * CELL + 10, y: c.y * CELL + 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, col }); }
  }
  function die() {
    if (scores.inv.life > 0) {
      scores.inv.life--; saveScores();
      toast("❤️ Spare Heart used — continue!");
      place(); dead = false;
      scoreText(); loop(); return;
    }
    dead = true; started = false; Sound.lose(); clearTimeout(timer);
    $("#snakePause").disabled = true;
    recordScore("snake", score, `${orbs} orb${orbs === 1 ? "" : "s"} eaten`, reset);
  }
  function tick() {
    if (queue.length) dir = queue.shift();
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS || snake.some(s => s.x === head.x && s.y === head.y)) return die();
    snake.unshift(head);
    lastTail = snake[snake.length - 1];
    if (head.x === food.x && head.y === food.y) {
      score += 10; orbs++; food = freeCell();
      speed = Math.max(maxSpeed(), speed - 3);
      Sound.play(660, .05); burst(head, "#fb7185");
      if (orbs % 5 === 0 && !gold) gold = Object.assign(freeCell(), { until: performance.now() + 6000 });       // every fifth orb a gold one appears for six seconds
    } else if (gold && head.x === gold.x && head.y === gold.y) {
      score += 30; orbs++; gold = null; Sound.win(); burst(head, "#fbbf24");
    } else lastTail = snake.pop();
    if (gold && performance.now() > gold.until) gold = null;
    tickAt = performance.now(); scoreText();
  }
  function loop() {
    clearTimeout(timer);
    timer = setTimeout(() => { if (!dead && started && !paused && currentGame === "snake") { tick(); if (!dead && started) loop(); } }, speed);
  }
  function pause(on) {
    if (!started || dead || (on ?? !paused) === paused) return;
    paused = !paused;
    $("#snakePause").textContent = paused ? "Resume" : "Pause";
    if (paused) { clearTimeout(timer); pausedAt = performance.now(); }
    else { if (gold) gold.until += performance.now() - pausedAt; tickAt = performance.now(); loop(); }      // a gold orb does not fade while the game is paused
  }
  const box = (x, y, w, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, w, r); else ctx.rect(x, y, w, w); ctx.fill(); };
  function draw(now) {
    if (currentGame !== "snake" || !cv.isConnected) return;
    raf = requestAnimationFrame(draw);
    const dt = drawnAt ? Math.min(.05, (now - drawnAt) / 1000) : 0; drawnAt = now;
    ctx.fillStyle = "#0a0f22"; ctx.fillRect(0, 0, 400, 400);
    ctx.strokeStyle = "rgba(90,110,180,.12)"; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i <= COLS; i++) { ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, 400); ctx.moveTo(0, i * CELL); ctx.lineTo(400, i * CELL); }
    ctx.stroke();
    ctx.textAlign = "center";
    if (!snake) {                          // title screen
      ctx.fillStyle = "#fff"; ctx.font = "900 26px Segoe UI,Arial"; ctx.fillText("SERPENTIX", 200, 185);
      ctx.fillStyle = "#a5b4fc"; ctx.font = "14px Segoe UI,Arial"; ctx.fillText("Press START to begin", 200, 215);
      return;
    }
    const f = paused || dead || !started ? 1 : Math.min(1, (now - tickAt) / speed);       // v10: the snake glides from cell to cell instead of jumping
    const pulse = 1 + Math.sin(now / 160) * .12;
    ctx.shadowBlur = 14; ctx.shadowColor = "#fb7185"; ctx.fillStyle = "#fb7185";
    ctx.beginPath(); ctx.arc(food.x * CELL + 10, food.y * CELL + 10, (CELL / 2 - 3) * pulse, 0, 6.283); ctx.fill();
    if (gold) {
      const left = Math.min(1, Math.max(0, (gold.until - (paused ? pausedAt : now)) / 6000));
      ctx.shadowColor = "#fbbf24"; ctx.fillStyle = "#fbbf24";
      ctx.beginPath(); ctx.arc(gold.x * CELL + 10, gold.y * CELL + 10, 7 * pulse, 0, 6.283); ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(gold.x * CELL + 10, gold.y * CELL + 10, 11, -1.571, -1.571 + left * 6.283); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    for (let i = snake.length - 1; i >= 0; i--) {
      const s = snake[i], from = snake[i + 1] || lastTail || s;
      const x = (from.x + (s.x - from.x) * f) * CELL, y = (from.y + (s.y - from.y) * f) * CELL;
      if (i === 0) { ctx.shadowBlur = 16; ctx.shadowColor = accent; }
      ctx.fillStyle = i === 0 ? accent : `rgba(120,140,255,${Math.max(.35, 1 - i * .04)})`;
      box(x + 2, y + 2, CELL - 4, 5);
      if (i === 0) {
        ctx.shadowBlur = 0; ctx.fillStyle = "#0a0f22";
        const ex = dir.x * 3, ey = dir.y * 3, px = dir.y * 4, py = dir.x * 4;
        ctx.fillRect(x + 10 + ex + px - 1.5, y + 10 + ey + py - 1.5, 3, 3); ctx.fillRect(x + 10 + ex - px - 1.5, y + 10 + ey - py - 1.5, 3, 3);
      }
    }
    for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; ctx.globalAlpha = Math.max(0, 1 - b.t * 2.5); ctx.fillStyle = b.col; ctx.fillRect(b.x - 1.5, b.y - 1.5, 3, 3); }
    ctx.globalAlpha = 1; bits = bits.filter(b => b.t < .4);
    if (paused) {
      ctx.fillStyle = "rgba(5,8,22,.7)"; ctx.fillRect(0, 0, 400, 400);
      ctx.fillStyle = "#fff"; ctx.font = "900 26px Segoe UI,Arial"; ctx.fillText("PAUSED", 200, 195);
      ctx.fillStyle = "#a5b4fc"; ctx.font = "14px Segoe UI,Arial"; ctx.fillText("Press P or Resume", 200, 222);
    }
  }
  const go = (d) => { if (!started || dead) reset(); else if (paused) pause(false); else setDir(d); };
  $("#snakeStart").addEventListener("click", () => reset());
  $("#snakePause").addEventListener("click", () => pause());
  $("#gameMount").addEventListener("click", (e) => {
    const d = e.target.closest("[data-dir]");
    if (d && started && !dead) setDir(d.dataset.dir);
  });
  const abort = new AbortController();
  window.addEventListener("keydown", (e) => {
    if (currentGame !== "snake") return;
    const keys = { ArrowUp:"up", KeyW:"up", ArrowDown:"down", KeyS:"down", ArrowLeft:"left", KeyA:"left", ArrowRight:"right", KeyD:"right" };
    if (keys[e.code]) { e.preventDefault(); go(keys[e.code]); }
    else if (e.code === "KeyP") pause();
  }, { signal: abort.signal });
  onSwipe(cv, (d) => { if (started && !dead && !paused) setDir(d); }, abort.signal);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); }, { signal: abort.signal });
  gameCleanup = () => { clearTimeout(timer); cancelAnimationFrame(raf); abort.abort(); };
  raf = requestAnimationFrame(draw);
}

/* ---------- Neon Dash ---------- */
let runnerRAF = 0, runnerAbort = null;
function stopRunner() {
  runnerAbort?.abort(); runnerAbort = null;
  if (runnerRAF) cancelAnimationFrame(runnerRAF);
  runnerRAF = 0;
}

/* --- Neon Dash core: physics and levels. Nothing in this part touches the page, so the test scripts can run it in Node. --- */
const GD = {
  B: 30,                                  // one block, in px
  DT: 1 / 240,                            // one physics step, in seconds
  SPEED: [251.2, 311.6, 387.4, 468],      // px/s for the slow, normal, fast and very fast portals (normal = 10.4 blocks a second) — tuned to feel like the well-known rhythm platformers
  GRAV: 2794, JUMP: 603.7, PAD: 864, VMAX: 810,    // cube: a jump is about 2.1 blocks high, 4.4 blocks long and lasts 0.43 s
  SHIP_UP: 1250, SHIP_DN: 1100, SHIP_VU: 430, SHIP_VD: 345,
  CEIL: 9,                                // ship sections are 9 blocks tall
  SNAP: 10.5,                             // the cube may be this far below a block's top and still land on it
  margin: 0                               // the tests raise this to prove that every level has room to spare
};
// Level pieces. Rows run top to bottom and the last row sits on the ground.
// # block · ^ spike · v hanging spike · P jump pad · O jump orb
const GD_CHUNKS = {
  s1: ["...^...."],
  s2: ["...^^..."],
  s3: ["..^^^..."],
  b1: ["...#...."],
  bs: ["...#.^.."],
  st: [".......##.......",
       ".....####.......",
       "...######......."],
  pl: ["....#####.......",
       ".....^^^^......."],
  pd: [".....#######....",
       "................",
       "................",
       "..P..^^^^^^^...."],
  or: ["......O.........",
       "...^^^^^^^......"],
  cl: ["..#######.......",
       "..vvvvvvv.......",
       "................",
       "...........^...."],
  pil: ["...##..##..##...",
        "...##^^##^^##..."],
  pih: ["...#....#....#..",
        "...#^^^^#^^^^#.."]
};
// A level is a row of pieces. _N = N empty blocks · gA,B = ship gate with an opening B blocks tall starting at row A
// S / C = ship and cube portals · > } < = speed portals (fast, faster, back to normal)
const GD_LEVELS = [
  { name: "Neon Start", stars: 1, reward: 500, hue: 205,
    seq: "_12 s1 _4 s1 _2 s2 _4 b1 _2 s1 _4 st _2 s2 _2 bs _4 pl _4 s1 s2 _2 b1 s1 _4 pd _4 s2 _2 bs _2 s2 _4 st _2 s1 _4 pl _2 s2 _4 pd _4 s2 b1 _2 s3 _6 st _2 pl _4 s2 s1 _2 bs _4 s2 _10" },
  { name: "Pulse Runner", stars: 2, reward: 900, hue: 285,
    seq: "_12 s2 _2 bs _2 s2 _4 or _4 cl _2 s3 _4 pil _4 pd _4 or _2 s2 _4 S g2,4 g4,4 g1,4 g3,4 g5,3 g2,4 g4,3 C s3 _2 st _2 or _4 pil _2 cl _2 s2 _2 > s3 _4 bs _2 s3 _4 pl _4 s2 _2 s3 _2 < or _4 pd _4 s3 _2 pih _10" },
  { name: "Hyper Circuit", stars: 3, reward: 1400, hue: 5,
    seq: "_10 s3 _2 bs _2 s2 _2 pil _2 > s3 _4 s3 _2 bs _4 or _4 pl _2 s3 _4 S g3,3 g5,3 g2,3 g4,3 g1,3 g4,3 g2,3 C < pih _2 pil _2 cl _4 s3 _2 or _2 or _4 > st _2 s3 _4 pd _4 s3 _2 s3 _4 S g2,3 g5,3 g3,3 g1,3 g4,3 C s3 _2 bs _2 s3 _2 } s3 _4 s3 _4 bs _4 s3 _10" }
];
function gdBuild(def) {
  const L = { cols: [], solid: new Set(), portals: [], ships: [] };
  let x = 0, id = 0, shipFrom = 0;
  const put = (c, r, t) => { (L.cols[c] ||= []).push({ t, r, i: id++ }); if (t === "#") L.solid.add(c * 64 + r); };
  for (const tok of def.seq.trim().split(/\s+/)) {
    let m;
    if ((m = /^_(\d+)$/.exec(tok))) { x += +m[1]; continue; }
    if ((m = /^g(\d),(\d)$/.exec(tok))) {
      for (let c = x + 4; c <= x + 5; c++) for (let r = 0; r < GD.CEIL; r++) if (r < +m[1] || r >= +m[1] + +m[2]) put(c, r, "#");
      x += 8; continue;
    }
    if (tok.length === 1 && "SC<>}".includes(tok)) {
      L.portals.push({ t: tok, c: x + 2, x: (x + 2.5) * GD.B });
      if (tok === "S") shipFrom = x + 2;
      if (tok === "C") L.ships.push([shipFrom, x + 2]);
      x += tok === "C" ? 10 : 6; continue;
    }
    const rows = GD_CHUNKS[tok];
    if (!rows) throw new Error("Neon Dash: unknown level piece " + tok);
    rows.forEach((row, k) => { for (let c = 0; c < row.length; c++) if (row[c] !== ".") put(x + c, rows.length - 1 - k, row[c]); });
    x += rows[0].length;
  }
  L.n = x; L.endX = x * GD.B;
  return L;
}
function gdSpawn(shield) {
  return { x: 0, y: 0, vy: 0, ground: true, mode: 0, sp: 1, held: false, fresh: false, pi: 0, pad: -1, orb: -1, n: 0, inv: 0, shield: !!shield, dead: false, done: false, ev: "" };
}
function gdSupported(L, p) {            // is there floor or a block right under the cube?
  if (p.y <= 0.001) return true;
  const B = GD.B, r = Math.round(p.y / B) - 1;
  if (Math.abs((r + 1) * B - p.y) > 0.01) return false;
  for (let c = Math.floor((p.x + 0.5) / B); c <= Math.floor((p.x + B - 0.5) / B); c++) if (L.solid.has(c * 64 + r)) return true;
  return false;
}
function gdGuard(p) { if (p.inv <= 0) { p.shield = false; p.inv = 216; p.ev = "shield"; } }   // Cube Guardian: 0.9 s of safety, once per attempt
function gdStep(L, p, hold) {           // advance the player by one physics step; `hold` = the jump button is down
  const B = GD.B, dt = GD.DT, m = GD.margin;
  if (hold && !p.held) p.fresh = true;  // a new press: jump orbs need one
  p.held = hold; p.n++;
  if (p.inv > 0) p.inv--;
  const py = p.y;                       // where the bottom edge was before this step
  p.x += GD.SPEED[p.sp] * dt;
  while (p.pi < L.portals.length && p.x + B / 2 >= L.portals[p.pi].x) {
    const t = L.portals[p.pi++].t;
    if (t === "S") { p.mode = 1; p.ground = false; }
    else if (t === "C") { p.mode = 0; p.ground = false; }
    else p.sp = t === ">" ? 2 : t === "}" ? 3 : 1;
    p.ev = t;
  }
  if (p.mode === 0) {
    if (p.ground && !gdSupported(L, p)) p.ground = false;       // ran off an edge
    if (p.ground && hold) { p.vy = GD.JUMP; p.ground = false; p.fresh = false; p.ev = "jump"; }
    if (!p.ground) { p.vy = Math.max(-GD.VMAX, p.vy - GD.GRAV * dt); p.y += p.vy * dt; }
  } else {
    p.vy = Math.max(-GD.SHIP_VD, Math.min(GD.SHIP_VU, p.vy + (hold ? GD.SHIP_UP : -GD.SHIP_DN) * dt));
    p.y += p.vy * dt;
    if (p.y > (GD.CEIL - 1) * B) { p.y = (GD.CEIL - 1) * B; p.vy = Math.min(p.vy, 0); }
  }
  if (p.y <= 0) {
    p.y = 0;
    if (p.mode === 1) p.vy = Math.max(p.vy, 0);
    else { if (!p.ground) p.ev = "land"; p.ground = true; p.vy = 0; }
  }
  const c1 = Math.floor((p.x + B) / B) + 1;
  for (let c = Math.floor(p.x / B) - 1; c <= c1 && !p.dead; c++) {
    const col = L.cols[c]; if (!col) continue;
    const bx = c * B;
    for (const o of col) {
      const oy = o.r * B;
      if (o.t === "#") {
        if (p.x + B <= bx + 0.01 || p.x >= bx + B - 0.01 || p.y >= oy + B || p.y + B <= oy) continue;
        if (p.vy <= 0 && py >= oy + B - GD.SNAP + m && !L.solid.has(c * 64 + o.r + 1)) {                  // came down onto its top
          p.y = oy + B; p.vy = 0;
          if (p.mode === 0) { if (!p.ground) p.ev = "land"; p.ground = true; }
        } else if (p.mode === 1 && p.vy >= 0 && py + B <= oy + GD.SNAP - m && !L.solid.has(c * 64 + o.r - 1)) { p.y = oy - B; p.vy = 0; }   // the ship bumps its roof: harmless
        else if (p.x + 19.5 + m > bx && p.x + 10.5 - m < bx + B && p.y + 19.5 + m > oy && p.y + 10.5 - m < oy + B) {                      // the small inner box is inside the block: a crash
          if (p.inv > 0 || p.shield) { gdGuard(p); let r = o.r; while (L.solid.has(c * 64 + r + 1)) r++; p.y = (r + 1) * B; p.vy = 0; p.ground = p.mode === 0; }
          else p.dead = true;
        }
      } else if (o.t === "^" || o.t === "v") {
        const hy = oy + (o.t === "^" ? 3 : 13) - m;
        if (p.x + B - 1 > bx + 11 - m && p.x + 1 < bx + 19 + m && p.y + B - 1 > hy && p.y + 1 < hy + 14 + 2 * m) { if (p.inv > 0 || p.shield) gdGuard(p); else p.dead = true; }
      } else if (o.t === "P") {
        if (p.mode === 0 && p.pad !== o.i && p.x + B > bx + 4 && p.x < bx + 26 && p.y < oy + 8 && p.y + B > oy) { p.vy = GD.PAD; p.ground = false; p.pad = o.i; p.ev = "pad"; }
      } else if (o.t === "O") {
        if (p.mode === 0 && hold && p.fresh && p.orb !== o.i && p.x + B > bx - 3 && p.x < bx + 33 && p.y + B > oy - 3 && p.y < oy + 33) { p.vy = GD.JUMP; p.ground = false; p.fresh = false; p.orb = o.i; p.ev = "orb"; }
      }
    }
  }
  if (p.x + B >= L.endX) p.done = true;
}

/* --- Neon Dash screen: level menu, drawing, music and input --- */
const GD_BPM = 156;                       // at normal speed one beat is four blocks
const GD_BUILT = [];
function gdLevel(i) {                     // levels are built the first time they are needed
  if (GD_BUILT[i]) return GD_BUILT[i];
  const L = GD_BUILT[i] = gdBuild(GD_LEVELS[i]);
  L.tips = [[4, i === 0 ? (hasTouch() ? "TAP TO JUMP" : "PRESS SPACE OR CLICK TO JUMP") : ""]];
  const first = (t) => L.cols.findIndex(col => col && col.some(o => o.t === t));
  if (first("P") > 0) L.tips.push([first("P") - 5, "YELLOW PADS LAUNCH YOU"]);
  if (first("O") > 0) L.tips.push([first("O") - 7, "PRESS AGAIN ON THE RING"]);
  if (L.ships.length) L.tips.push([L.ships[0][0] + 2, "HOLD TO CLIMB · LET GO TO DIVE"]);
  return L;
}
function gdStats() {                      // progress per profile, saved with the player's scores: best %, attempts and clears for each level
  if (!scores.dash || typeof scores.dash !== "object") scores.dash = {};
  for (const k of ["best", "tries", "wins"]) {
    if (!Array.isArray(scores.dash[k])) scores.dash[k] = [];
    for (let i = 0; i < GD_LEVELS.length; i++) scores.dash[k][i] = Math.max(0, Number(scores.dash[k][i]) || 0);
  }
  return scores.dash;
}
const GDMusic = {                         // a tiny step sequencer (kick, snare, hats, bass, lead) — all synthesised, no audio files
  timer: 0, out: null, noise: null, step: 0, t0: 0, len: 0, root: 110,
  start(lvl, at = 0) {                    // at = seconds into the level, so the beat lines up again after a pause
    this.stop();
    if (!settings.sound || read("sgDashMusic", true) === false) return;
    try {
      const ac = Sound.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === "suspended") ac.resume();
      if (!this.noise) {
        const b = ac.createBuffer(1, Math.floor(ac.sampleRate * .25), ac.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.noise = b;
      }
      this.out = ac.createGain(); this.out.gain.value = .2; this.out.connect(ac.destination);
      this.root = [110, 98, 123.47][lvl] || 110;
      this.len = 60 / GD_BPM / 4;
      this.step = Math.ceil(at / this.len); this.t0 = ac.currentTime + .05 - at;
      this.timer = setInterval(() => this.pump(), 40); this.pump();
    } catch {}
  },
  warm() {                                // wake the sound system when a level is picked, so the first attempt starts without a hitch
    if (!settings.sound) return;
    try { const ac = Sound.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); } catch {}
  },
  stop() {
    clearInterval(this.timer); this.timer = 0;
    const o = this.out; this.out = null;
    if (o) try { o.gain.setTargetAtTime(0, Sound.ctx.currentTime, .02); setTimeout(() => o.disconnect(), 250); } catch {}
  },
  pump() {
    const ac = Sound.ctx; if (!ac || !this.out) return;
    try {
      while (this.t0 + this.step * this.len < ac.currentTime + .15) { this.note(this.step, Math.max(ac.currentTime, this.t0 + this.step * this.len)); this.step++; }
    } catch {}
  },
  tone(f, t, d, type, g, to) {
    const ac = Sound.ctx, o = ac.createOscillator(), a = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(a).connect(this.out); o.start(t); o.stop(t + d + .02);
  },
  hiss(t, d, g, hp) {
    const ac = Sound.ctx, s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain();
    s.buffer = this.noise; f.type = "highpass"; f.frequency.value = hp;
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.001, t + d);
    s.connect(f).connect(a).connect(this.out); s.start(t); s.stop(t + d + .02);
  },
  note(s, t) {
    const bar = Math.floor(s / 16), pos = s % 16;
    const chord = [0, -4, 3, -2][bar % 4], third = bar % 4 === 0 ? 3 : 4;      // i – VI – III – VII
    const hz = (semi) => this.root * Math.pow(2, (chord + semi) / 12);
    if (pos % 4 === 0) this.tone(150, t, .13, "sine", 1, 42);                                   // kick on every beat
    if (bar >= 2 && (pos === 4 || pos === 12)) this.hiss(t, .11, .45, 1500);                    // snare
    if (bar >= 1 && pos % 2 === 1) this.hiss(t, .03, .15, 7000);                                // hats
    if (pos % 2 === 0) this.tone(hz(pos % 8 === 6 ? 12 : 0), t, .11, "triangle", .55);          // bass
    if (bar >= 4 && "x.xx.x.xx.xx.x.x"[pos] === "x") this.tone(hz([0, third, 7, 12, 7, third][s % 6] + 24), t, .09, "square", .09);   // lead
  }
};

function gameGeometry() {
  const H = 360, GY = 300, B = GD.B;                         // drawing height and the ground line
  let W = 720, PX = 190;                                     // how much of the level is in view, and where the cube sits on screen (see fit)
  $("#gameMount").innerHTML = `
    <div class="runner-wrap gd-wrap">
      <div class="gd-levels" id="gdLevels"></div>
      <canvas id="runnerCanvas" width="${W}" height="${H}" aria-label="Neon Dash. Press space, click or tap to jump."></canvas>
      <div class="runner-score" id="runnerScore"></div>
      <div class="runner-actions">
        <button class="runner-btn" id="runnerStart">▲ JUMP</button>
        <button class="btn" id="gdPause">Pause</button>
        <button class="btn" id="gdBank">Stop &amp; collect</button>
        <button class="btn" id="gdMusic"></button>
      </div>
      <p class="runner-hint">${hasTouch() ? "Tap to jump" : "SPACE / ↑ / W or click to jump"} — hold to keep jumping. Press again on a yellow ring to jump in mid-air. In the ship, hold to climb and let go to dive.${hasTouch() ? "" : " P pauses."}</p>
    </div>`;
  const canvas = $("#runnerCanvas"), ctx = canvas.getContext("2d");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  // An upright phone shows 18 blocks across instead of 24: the cube is a third bigger and the level passes a third faster on the screen.
  function fit() {
    const narrow = window.innerWidth < 560 && window.innerHeight > window.innerWidth;
    W = narrow ? 540 : 720; PX = narrow ? 130 : 190;
    canvas.classList.toggle("narrow", narrow);
    if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit();
  const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#a78bfa";
  const FONT = "'Segoe UI',Arial,sans-serif";
  let lvl = Math.max(0, Math.min(GD_LEVELS.length - 1, Number(read("sgDashLevel", 0)) || 0));
  let L = gdLevel(lvl), p = gdSpawn(false);
  let state = "menu", paused = false, hold = false, acc = 0, last = 0, clock = 0;       // menu → ready → play → (dead → play …) → won
  let attempt = 0, sessBest = 0, deadT = 0, wonT = 0, rot = 0, shake = 0, flash = 0, emit = 0, hudText = "";
  let parts = [];
  const def = () => GD_LEVELS[lvl];
  const pct = () => Math.max(0, Math.min(100, Math.floor((p.x + B) / L.endX * 100)));
  const bestNow = () => Math.max(sessBest, state === "play" || state === "dead" ? pct() : 0);      // best progress of this run, counting the attempt in flight
  const stake = () => Math.round(def().reward * bestNow() / 100);
  const tries = () => `${attempt} attempt${attempt === 1 ? "" : "s"}`;

  function paintMenu() {
    const st = gdStats();
    $("#gdLevels").innerHTML = GD_LEVELS.map((l, i) =>
      `<button class="gd-level${i === lvl && state !== "menu" ? " active" : ""}" data-gd="${i}" aria-label="${escapeHTML(l.name)}: best ${st.best[i]} percent, pays up to ${l.reward} SI Coins">
        <span class="gd-stars" aria-hidden="true">${"★".repeat(l.stars)}${"☆".repeat(3 - l.stars)}</span><strong>${escapeHTML(l.name)}</strong>
        <span class="gd-bar"><i style="width:${st.best[i]}%"></i></span>
        <small>${st.wins[i] ? "✔ Cleared" : "Best " + st.best[i] + "%"} · ${l.reward} SI</small></button>`).join("");
    $("#gdMusic").textContent = read("sgDashMusic", true) === false ? "♪ Music off" : "♪ Music on";
    $("#gdBank").disabled = !(state === "play" || state === "dead" || sessBest > 0);
    $("#gdPause").textContent = paused ? "Resume" : "Pause";
    $("#gdPause").disabled = state !== "play";
  }
  function bank() {                       // pay out the best progress of this run, once
    const best = bestNow();
    if (!(best > 0)) return;
    const st = gdStats(); st.best[lvl] = Math.max(st.best[lvl], best);
    const pts = Math.round(def().reward * best / 100), txt = `${def().name}: reached ${best}% in ${tries()}`;
    sessBest = 0; if (state === "play" || state === "dead") state = "ready";
    recordScore("geometry", pts, txt, () => pick(lvl));
  }
  function pick(i) {
    if (i !== lvl) bank();
    hideRoundCard(); GDMusic.stop(); GDMusic.warm();
    lvl = i; write("sgDashLevel", i); L = gdLevel(i);
    p = gdSpawn(false); attempt = 0; state = "ready"; paused = false; hold = false; parts = []; rot = 0;
    paintMenu();
  }
  function begin() {
    attempt++; gdStats().tries[lvl]++;
    p = gdSpawn(hasPass("shield")); acc = 0; hold = false; parts = []; rot = 0; deadT = 0;
    state = "play"; paused = false;
    hideRoundCard(); GDMusic.start(lvl, 0); paintMenu();
  }
  function die() {
    state = "dead"; deadT = 0; shake = 1; flash = .45;
    sessBest = Math.max(sessBest, pct());
    const st = gdStats(); st.best[lvl] = Math.max(st.best[lvl], pct()); saveScores();
    GDMusic.stop(); Sound.play(110, .25, "sawtooth", .06);
    burst(p.x + B / 2, p.y + B / 2, 20, accent);
    paintMenu();
  }
  function win() {
    state = "won"; wonT = 0; flash = .8; sessBest = 0;
    const st = gdStats(); st.best[lvl] = 100; st.wins[lvl]++; saveScores();
    GDMusic.stop();
    for (let i = 0; i < 4; i++) burst(p.x + 60 + i * 50, 120 + (i % 2) * 70, 16, ["#ffe14d", "#5fff8a", "#ff5fd2", accent][i]);
    recordScore("geometry", def().reward, `${def().name} cleared in ${tries()}`, () => pick(lvl), true);
    paintMenu();
  }
  function togglePause() {
    if (state !== "play") return;
    paused = !paused; hold = false;
    if (paused) GDMusic.stop(); else GDMusic.start(lvl, p.n * GD.DT);
    paintMenu();
  }
  function press() {
    if (state === "menu") pick(lvl);
    else if (state === "ready") begin();
    else if (state === "play") { if (paused) togglePause(); else hold = true; }
  }
  const release = () => { hold = false; };
  function burst(x, y, n, col) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 70 + Math.random() * 250; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 110, g: 620, life: .45 + Math.random() * .45, t: 0, s: 3 + Math.random() * 5, col }); }
  }
  function react(ev) {
    const cx = p.x + B / 2, cy = p.y + B / 2;
    if (ev === "jump") Sound.play(520, .04, "sine", .03);
    else if (ev === "pad" || ev === "orb") { Sound.play(ev === "pad" ? 700 : 880, .1, "triangle", .05); parts.push({ ring: 1, x: cx, y: cy, life: .35, t: 0, col: "#ffe14d" }); }
    else if (ev === "S" || ev === "C") { Sound.play(330, .16, "sine", .06); flash = .3; parts.push({ ring: 1, x: cx, y: cy, life: .4, t: 0, col: ev === "S" ? "#ff5fd2" : "#5fff8a" }); }
    else if (ev === ">" || ev === "}" || ev === "<") { Sound.play(ev === "<" ? 300 : 620, .14, "square", .035); flash = .25; }
    else if (ev === "shield") { Sound.play(300, .14, "sine", .06); toast("🛡️ Cube Guardian absorbed the hit!"); flash = .4; parts.push({ ring: 1, x: cx, y: cy, life: .5, t: 0, col: "#7dd3fc" }); }
  }

  function drawCube(x, y, s, a, glow) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    if (glow) { ctx.shadowBlur = 16; ctx.shadowColor = accent; }
    ctx.fillStyle = accent; ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2; ctx.strokeStyle = "#06101f"; ctx.strokeRect(-s / 2 + 1, -s / 2 + 1, s - 2, s - 2);
    ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.strokeRect(-s / 2 + 3.5, -s / 2 + 3.5, s - 7, s - 7);
    const u = s / 30; ctx.fillStyle = "#06101f";
    ctx.fillRect(-8 * u, -6 * u, 5 * u, 7 * u); ctx.fillRect(3 * u, -6 * u, 5 * u, 7 * u); ctx.fillRect(-7 * u, 5 * u, 14 * u, 3 * u);
    ctx.restore();
  }
  function drawPlayer(camX) {
    const x = p.x - camX + B / 2, y = GY - p.y - B / 2;
    if (p.inv > 0 && Math.floor(clock * 20) % 2) ctx.globalAlpha = .45;
    if (p.mode === 1) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.atan2(p.vy, GD.SPEED[p.sp]) * .7);
      drawCube(-2, -6, 17, 0, false);
      ctx.fillStyle = "#e9f1ff"; ctx.strokeStyle = "#06101f"; ctx.lineWidth = 2; ctx.shadowBlur = 14; ctx.shadowColor = accent;
      ctx.beginPath(); ctx.moveTo(-19, 2); ctx.lineTo(9, 2); ctx.lineTo(21, 8); ctx.lineTo(10, 15); ctx.lineTo(-15, 15); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.moveTo(-19, 2); ctx.lineTo(-25, -5); ctx.lineTo(-11, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else drawCube(x, y, B, rot, true);
    if (p.shield) { ctx.strokeStyle = "rgba(125,211,252,.7)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 24 + Math.sin(clock * 5) * 1.5, 0, 6.283); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  function draw() {
    const camX = p.x - PX, hue = (def().hue + (p.x / L.endX) * 70) % 360;
    const live = state === "play" && !paused;
    const beat = live && settings.motion ? Math.exp(-((p.n * GD.DT * GD_BPM / 60) % 1) * 5) : 0;
    const edge = `hsl(${hue},100%,${74 + beat * 14}%)`;
    ctx.save();
    if (shake > 0 && settings.motion) ctx.translate((Math.random() - .5) * shake * 12, (Math.random() - .5) * shake * 12);
    // sky + slow background squares
    const sky = ctx.createLinearGradient(0, 0, 0, GY);
    sky.addColorStop(0, `hsl(${hue},78%,${22 + beat * 6}%)`); sky.addColorStop(1, `hsl(${(hue + 28) % 360},82%,${9 + beat * 3}%)`);
    ctx.fillStyle = sky; ctx.fillRect(-14, -14, W + 28, GY + 14);
    ctx.lineWidth = 2; ctx.strokeStyle = `hsla(${hue},90%,74%,.16)`;
    const k0 = Math.floor(camX * .25 / 150);
    for (let i = 0; i < 7; i++) { const k = k0 + i, s = 56 + (((k * 7919) % 4) + 4) % 4 * 24; ctx.strokeRect(k * 150 - camX * .25, 34 + (((k * 104729) % 5) + 5) % 5 * 30, s, s); }
    // ship sections have a ceiling
    for (const [a, b] of L.ships) {
      const x0 = a * B - camX, x1 = (b + 1) * B - camX; if (x1 < 0 || x0 > W) continue;
      ctx.fillStyle = `hsla(${hue},60%,6%,.85)`; ctx.fillRect(x0, -14, x1 - x0, GY - GD.CEIL * B + 14);
      ctx.strokeStyle = edge; ctx.beginPath(); ctx.moveTo(x0, GY - GD.CEIL * B); ctx.lineTo(x1, GY - GD.CEIL * B); ctx.stroke();
    }
    // ground
    ctx.fillStyle = `hsl(${(hue + 20) % 360},60%,6%)`; ctx.fillRect(-14, GY, W + 28, H - GY + 14);
    ctx.strokeStyle = `hsla(${hue},90%,70%,.16)`; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = -(((camX % 60) + 60) % 60); x < W; x += 60) { ctx.moveTo(x, GY); ctx.lineTo(x - 26, H); }
    ctx.stroke();
    ctx.strokeStyle = edge; ctx.beginPath(); ctx.moveTo(-14, GY); ctx.lineTo(W + 14, GY);
    ctx.globalAlpha = .22; ctx.lineWidth = 7; ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 2; ctx.stroke();
    // level objects in view
    const cA = Math.floor(camX / B) - 1, cB = Math.floor((camX + W) / B) + 1;
    const solid = (c, r) => L.solid.has(c * 64 + r);
    const spikes = new Path2D(), edges = new Path2D(), tops = new Path2D();
    ctx.fillStyle = `hsla(${hue},55%,9%,.92)`;
    for (let c = Math.max(0, cA); c <= cB; c++) {
      const col = L.cols[c]; if (!col) continue;
      const x = c * B - camX;
      for (const o of col) {
        const y = GY - (o.r + 1) * B;
        if (o.t === "#") {
          ctx.fillRect(x, y, B, B);
          if (!solid(c, o.r + 1)) { edges.moveTo(x, y); edges.lineTo(x + B, y); tops.rect(x, y, B, 6); }
          if (o.r > 0 && !solid(c, o.r - 1)) { edges.moveTo(x, y + B); edges.lineTo(x + B, y + B); }
          if (!solid(c - 1, o.r)) { edges.moveTo(x, y); edges.lineTo(x, y + B); }
          if (!solid(c + 1, o.r)) { edges.moveTo(x + B, y); edges.lineTo(x + B, y + B); }
        } else if (o.t === "^") { spikes.moveTo(x + 2, y + B); spikes.lineTo(x + B / 2, y + 2); spikes.lineTo(x + B - 2, y + B); spikes.closePath(); }
        else if (o.t === "v") { spikes.moveTo(x + 2, y); spikes.lineTo(x + B / 2, y + B - 2); spikes.lineTo(x + B - 2, y); spikes.closePath(); }
      }
    }
    ctx.fillStyle = `hsla(${hue},100%,80%,.16)`; ctx.fill(tops);
    ctx.lineWidth = 2; ctx.strokeStyle = edge; ctx.stroke(edges);
    ctx.fillStyle = `hsl(${hue},60%,5%)`; ctx.fill(spikes); ctx.strokeStyle = "#f4f8ff"; ctx.lineWidth = 1.6; ctx.stroke(spikes);
    for (let c = Math.max(0, cA); c <= cB; c++) {
      const col = L.cols[c]; if (!col) continue;
      const x = c * B - camX;
      for (const o of col) {
        const y = GY - (o.r + 1) * B;
        if (o.t === "P") {
          ctx.fillStyle = "#ffe14d"; ctx.shadowBlur = 14; ctx.shadowColor = "#ffe14d";
          ctx.beginPath(); ctx.ellipse(x + B / 2, y + B, 12, 6 + Math.sin(clock * 8) * 1, 0, Math.PI, 0); ctx.fill(); ctx.shadowBlur = 0;
        } else if (o.t === "O") {
          const used = p.orb === o.i;
          ctx.strokeStyle = used ? "rgba(255,225,77,.35)" : "#ffe14d"; ctx.lineWidth = 3; ctx.shadowBlur = used ? 0 : 14; ctx.shadowColor = "#ffe14d";
          ctx.beginPath(); ctx.arc(x + B / 2, y + B / 2, 9, 0, 6.283); ctx.stroke(); ctx.shadowBlur = 0;
          if (!used) { ctx.strokeStyle = "rgba(255,225,77,.4)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x + B / 2, y + B / 2, 14 + Math.sin(clock * 6) * 2, 0, 6.283); ctx.stroke(); }
        }
      }
    }
    for (const po of L.portals) {
      const x = po.x - camX; if (x < -40 || x > W + 40) continue;
      const col = po.t === "S" ? "#ff5fd2" : po.t === "C" ? "#5fff8a" : po.t === "<" ? "#60a5fa" : "#ffb13b";
      const top = po.t === "S" || po.t === "C" ? GY - GD.CEIL * B : GY - 4 * B;
      ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.shadowBlur = 18; ctx.shadowColor = col;
      ctx.beginPath(); ctx.ellipse(x, (top + GY) / 2, 13, (GY - top) / 2, 0, 0, 6.283); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = col; ctx.font = `900 15px ${FONT}`; ctx.textAlign = "center";
      ctx.fillText(po.t === "S" ? "SHIP" : po.t === "C" ? "CUBE" : po.t === ">" ? "»" : po.t === "}" ? "»»" : "«", x, po.t === "S" || po.t === "C" ? top + 26 : top - 6);
    }
    // finish line
    const fx = L.endX - camX;
    if (fx < W + 40) {
      const fin = ctx.createLinearGradient(fx - 40, 0, fx + 10, 0);
      fin.addColorStop(0, "rgba(255,255,255,0)"); fin.addColorStop(1, "rgba(255,255,255,.95)");
      ctx.fillStyle = fin; ctx.fillRect(fx - 40, -14, W, GY + 14);
    }
    // words painted in the level
    ctx.textAlign = "left"; ctx.font = `900 22px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.2)";
    if (attempt > 0) ctx.fillText("ATTEMPT " + attempt, 10 * B - camX, GY - 205);
    ctx.font = `800 13px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.62)";
    if (state !== "menu") for (const [c, text] of L.tips) if (text) ctx.fillText(text, c * B - camX, GY - 150);
    // particles
    for (const q of parts) {
      const a = 1 - q.t / q.life;
      if (q.ring) { ctx.strokeStyle = q.col; ctx.globalAlpha = a; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(q.x - camX, GY - q.y, 12 + (1 - a) * 34, 0, 6.283); ctx.stroke(); }
      else { ctx.fillStyle = q.col; ctx.globalAlpha = a; ctx.fillRect(q.x - camX - q.s / 2, GY - q.y - q.s / 2, q.s, q.s); }
    }
    ctx.globalAlpha = 1;
    if (state !== "dead") drawPlayer(camX);
    ctx.restore();
    // progress bar
    const done = state === "won" ? 100 : pct();
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(W / 2 - 152, 9, 304, 12);
    ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.fillRect(W / 2 - 150, 11, 300, 8);
    ctx.fillStyle = accent; ctx.fillRect(W / 2 - 150, 11, 3 * done, 8);
    ctx.fillStyle = "#fff"; ctx.font = `900 13px ${FONT}`; ctx.textAlign = "left"; ctx.fillText(done + "%", W / 2 + 160, 20);
    if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(.6, flash)})`; ctx.fillRect(0, 0, W, H); }
    // messages
    const say = (big, small) => {
      ctx.fillStyle = "rgba(5,8,22,.62)"; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = `900 34px ${FONT}`; ctx.fillText(big, W / 2, 158);
      ctx.fillStyle = "#c7d2fe"; ctx.font = `600 15px ${FONT}`; ctx.fillText(small, W / 2, 190);
    };
    if (state === "menu" && !roundAgain) say("NEON DASH", "Pick a level above — or press JUMP to play " + def().name);      // not behind the end-of-round card
    else if (state === "ready") say(def().name.toUpperCase(), "Tap, click or press SPACE to start");
    else if (paused) say("PAUSED", "Press P, Resume or JUMP to carry on");
    else if (state === "won" && wonT > .25) { ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = `900 34px ${FONT}`; ctx.fillText("LEVEL COMPLETE!", W / 2, 70); }
  }
  function frame(now) {
    if (currentGame !== "geometry" || !canvas.isConnected) return;
    runnerRAF = requestAnimationFrame(frame);
    let dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
    if (window.__sgDashWarp) dt *= window.__sgDashWarp;            // the test scripts fast-forward
    clock += dt;
    if (state === "play" && !paused) {
      acc += dt;
      const auto = window.__sgDashAuto;                             // the test scripts can press the button for the player
      while (acc >= GD.DT && state === "play") {
        acc -= GD.DT;
        gdStep(L, p, auto ? !!auto(p.n) : hold);
        if (p.ev) { react(p.ev); p.ev = ""; }
        if (p.dead) die(); else if (p.done) win();
      }
      if (p.mode === 0) rot = p.ground ? Math.round(rot / (Math.PI / 2)) * (Math.PI / 2) : rot + 7.25 * dt;      // half a turn per jump, flat again on landing
      emit += dt;
      if (emit > .03 && state === "play") {
        emit = 0;
        if (p.mode === 1) parts.push({ x: p.x - 4, y: p.y + 12, vx: -150, vy: (Math.random() - .5) * 70, g: 0, life: .28, t: 0, s: 5, col: "#ffb13b" });
        else if (p.ground) parts.push({ x: p.x + 3, y: p.y + 3, vx: -50 - Math.random() * 60, vy: 30 + Math.random() * 70, g: 320, life: .3, t: 0, s: 3.5, col: accent });
      }
    } else if (state === "dead") { deadT += dt; if (deadT > .75) begin(); }
    else if (state === "won") { wonT += dt; p.x += (L.endX + 80 - p.x) * Math.min(1, dt * 3); }
    for (const q of parts) { q.t += dt; if (!q.ring) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy -= q.g * dt; } }
    parts = parts.filter(q => q.t < q.life).slice(-170);
    shake = Math.max(0, shake - dt * 3); flash = Math.max(0, flash - dt * 1.6);
    const text = state === "menu" ? "Pick a level to start" : `${W < 720 ? "" : def().name.toUpperCase() + " · "}ATTEMPT ${Math.max(1, attempt)} · ${state === "won" ? 100 : pct()}%${state !== "won" && bestNow() ? ` · STOP NOW = ${stake()} SI` : ""}`;
    if (text !== hudText) $("#runnerScore").textContent = hudText = text;
    draw();
  }

  stopRunner();
  runnerAbort = new AbortController();
  const sig = { signal: runnerAbort.signal };
  for (const el of [canvas, $("#runnerStart")]) {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); press(); }, sig);
    el.addEventListener("click", (e) => { if (e.detail === 0) { press(); setTimeout(release, 130); } }, sig);     // keyboard "click" on the button
  }
  window.addEventListener("pointerup", release, sig);
  window.addEventListener("pointercancel", release, sig);
  window.addEventListener("keydown", (e) => {
    if (currentGame !== "geometry") return;
    if (["Space", "ArrowUp", "KeyW"].includes(e.code)) { e.preventDefault(); if (!e.repeat) press(); }
    else if (e.code === "KeyP") togglePause();
  }, sig);
  window.addEventListener("keyup", (e) => { if (currentGame === "geometry" && ["Space", "ArrowUp", "KeyW"].includes(e.code)) { e.preventDefault(); release(); } }, sig);
  document.addEventListener("visibilitychange", () => { if (document.hidden && state === "play" && !paused) togglePause(); }, sig);
  window.addEventListener("pagehide", bank, sig);
  window.addEventListener("resize", fit, sig);                                   // turning the phone changes the view
  $("#gdLevels").addEventListener("click", (e) => { const b = e.target.closest("[data-gd]"); if (b) pick(Number(b.dataset.gd)); });
  $("#gdPause").addEventListener("click", togglePause);
  $("#gdBank").addEventListener("click", () => { GDMusic.stop(); bank(); state = "menu"; paused = false; paintMenu(); });
  $("#gdMusic").addEventListener("click", () => {
    const on = read("sgDashMusic", true) === false;
    write("sgDashMusic", on);
    if (on && state === "play" && !paused) GDMusic.start(lvl, p.n * GD.DT); else GDMusic.stop();
    paintMenu();
  });
  gameCleanup = () => { GDMusic.stop(); bank(); };
  paintMenu();
  runnerRAF = requestAnimationFrame(frame);
}

/* ---------- 2048 Merge Mania ---------- */
function game2048() {
  const COLORS = {2:"#3c4a6b",4:"#4a5d8a",8:"#5b74c4",16:"#7c8ef0",32:"#a78bfa",64:"#f472b6",128:"#fb7185",256:"#fb923c",512:"#fbbf24",1024:"#a3e635",2048:"#4ade80"};
  let grid, score = 0, done = false;
  $("#gameMount").innerHTML = `
    <p class="game-status" id="gStatus"></p>
    <div class="m2048-board" id="gBoard"></div>
    <p class="game-result" id="gResult" aria-live="polite"></p>
    <div class="dpad" aria-label="Direction controls">
      <span class="dp-blank"></span><button data-dir="up" aria-label="Up">▲</button><span class="dp-blank"></span>
      <button data-dir="left" aria-label="Left">◀</button><button data-dir="down" aria-label="Down">▼</button><button data-dir="right" aria-label="Right">▶</button>
    </div>
    <p class="runner-hint" style="color:var(--muted)">${hasTouch() ? "Swipe on the board or tap the arrows." : "Arrow keys or WASD — or drag across the board with the mouse."}</p>`;
  const board = $("#gBoard"), status = $("#gStatus"), result = $("#gResult");
  function addTile() {
    const empty = grid.map((v, i) => (v ? null : i)).filter(v => v !== null);
    if (!empty.length) return -1;
    const i = empty[rand(0, empty.length - 1)];
    grid[i] = Math.random() < 0.9 ? 2 : 4;
    return i;
  }
  function reset() { hideRoundCard(); grid = Array(16).fill(0); score = 0; done = false; addTile(); addTile(); draw(); result.textContent = ""; }
  function draw(fresh = -1, merged = []) {          // v10: only the new tile pops in and only merged tiles bump (before, every tile re-animated on every move)
    board.innerHTML = grid.map((v, i) => `<div class="m2-cell${i === fresh ? " m2-new" : merged.includes(i) ? " m2-merge" : ""}" style="${v ? `background:${COLORS[v] || "#4ade80"};color:${v <= 4 ? "#dfe6ff" : "#fff"};font-size:${v >= 1024 ? "15px" : v >= 128 ? "17px" : "20px"}` : ""}">${v || ""}</div>`).join("");
    status.innerHTML = `Score: <b>${score}</b> · Biggest tile: <b>${Math.max(...grid)}</b> · Join tiles to reach <b>2048</b>!`;
  }
  // One pure function does the sliding for every direction. Position 0 of each line is the wall the tiles slide towards.
  // v10 fix: "down" used to read its lines from the top, so pressing Down pushed the tiles UP.
  function slide(dir, src) {
    const at = (r, c) => dir === "left" ? r * 4 + c : dir === "right" ? r * 4 + 3 - c : dir === "up" ? c * 4 + r : (3 - c) * 4 + r;
    const out = Array(16).fill(0), merged = []; let gained = 0;
    for (let r = 0; r < 4; r++) {
      const vals = [], line = [];
      for (let c = 0; c < 4; c++) { const v = src[at(r, c)]; if (v) vals.push(v); }
      for (let i = 0; i < vals.length; i++) {
        if (vals[i] === vals[i + 1]) { gained += vals[i] * 2; merged.push(at(r, line.length)); line.push(vals[i] * 2); i++; }
        else line.push(vals[i]);
      }
      line.forEach((v, c) => (out[at(r, c)] = v));
    }
    return { out, gained, merged };
  }
  function move(dir) {
    if (done) return;
    const res = slide(dir, grid);
    if (res.out.join(",") === grid.join(",")) return;
    grid = res.out; score += res.gained;
    if (res.gained) Sound.play(520 + Math.log2(res.gained) * 25, .06);
    draw(addTile(), res.merged);
    if (grid.includes(2048)) { done = true; result.textContent = `🏆 2048 REACHED! +${score} SI base`; Sound.win(); recordScore("merge2048", score, "Made 2048!", reset); return; }
    if (!["left", "right", "up", "down"].some(d => slide(d, grid).out.join(",") !== grid.join(","))) {
      done = true; Sound.lose();
      result.textContent = `No moves left! +${score} SI base`;
      recordScore("merge2048", score, `Merged to ${Math.max(...grid)}`, reset);
    }
  }
  $("#gameMount").addEventListener("click", (e) => {
    const d = e.target.closest("[data-dir]");
    if (d) move(d.dataset.dir);
  });
  const abort = new AbortController();
  window.addEventListener("keydown", (e) => {
    if (currentGame !== "merge2048") return;
    const keys = { ArrowLeft:"left", KeyA:"left", ArrowRight:"right", KeyD:"right", ArrowUp:"up", KeyW:"up", ArrowDown:"down", KeyS:"down" };
    if (keys[e.code]) { e.preventDefault(); move(keys[e.code]); }
  }, { signal: abort.signal });
  onSwipe(board, move, abort.signal, true);                          // one swipe = one move
  gameCleanup = () => abort.abort();
  reset();
}

/* ---------- Sky Flap ---------- */
function gameFlappy() {
  $("#gameMount").innerHTML = `
    <div class="runner-wrap">
      <canvas id="flappyCanvas" width="360" height="480" aria-label="Flappy flying game"></canvas>
      <div class="flap-score" id="flapScore">GATES: 0</div>
      <div class="runner-actions"><button class="runner-btn" id="flapStart">FLY ▸</button></div>
      <p class="runner-hint">SPACE / CLICK / TAP to flap · glide through the neon gates. 5 gates 🥉 · 10 🥈 · 20 🥇</p>
    </div>`;
  const cv = $("#flappyCanvas"), ctx = crispCanvas(cv, 360, 480);
  // v10: everything is measured per second and stepped 120 times a second. Before, it moved once per screen refresh,
  // so the game ran twice as fast on a 120 Hz phone or monitor. These are the old 60 Hz numbers converted, so it feels the same there.
  const W = 360, H = 480, GRAV = 1620, FLAP = -456, SPEED = 144, GAP = 135, PIPE_W = 56, EVERY = 95 / 60, STEP = 1 / 120;
  let bird = { x: 90, y: H / 2, vy: 0 }, pipes = [], score = 0, state = "ready", acc = 0, last = 0, spawnT = 0, clock = 0, scroll = 0, overAt = 0, flash = 0, raf = 0;
  const stars = Array.from({ length: 38 }, (_, i) => [(i * 97) % W, (i * 53) % 300, i % 5 === 0 ? 2 : 1]);
  function reset() {
    hideRoundCard();
    bird = { x: 90, y: H / 2, vy: 0 }; pipes = []; score = 0; spawnT = 0; acc = 0; state = "play";
    $("#flapScore").textContent = "GATES: 0";
  }
  function flap() {
    if (state === "over" && clock - overAt < .45) return;         // a stray tap right after the crash does not restart
    if (state !== "play") reset();
    bird.vy = FLAP; Sound.play(600, .05, "sine");
  }
  function die() {
    state = "over"; overAt = clock; flash = .3; Sound.lose();
    recordScore("flappy", score * 20, `${score} gate${score === 1 ? "" : "s"} cleared${score >= 20 ? " 🥇" : score >= 10 ? " 🥈" : score >= 5 ? " 🥉" : ""}`, reset);
  }
  function step() {
    bird.vy += GRAV * STEP; bird.y += bird.vy * STEP;
    spawnT += STEP; scroll += SPEED * STEP;
    if (spawnT >= EVERY) { spawnT -= EVERY; pipes.push({ x: W + PIPE_W, gy: rand(90, H - 90 - GAP), passed: false }); }
    for (const p of pipes) p.x -= SPEED * STEP;
    if (pipes.length && pipes[0].x + PIPE_W <= 0) pipes.shift();
    for (const p of pipes) {
      if (!p.passed && p.x + PIPE_W < bird.x) { p.passed = true; score++; Sound.play(760, .07); $("#flapScore").textContent = `GATES: ${score}`; }
      if (bird.x + 12 > p.x && bird.x - 12 < p.x + PIPE_W && (bird.y - 12 < p.gy || bird.y + 12 > p.gy + GAP)) return die();
    }
    if (bird.y + 12 > H - 8 || bird.y - 12 < 0) die();
  }
  function draw() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#070d24"); sky.addColorStop(1, "#16245a");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    for (const [x, y, s] of stars) { ctx.fillStyle = `rgba(255,255,255,${.35 + .3 * Math.sin(clock * 2 + x)})`; ctx.fillRect(x, y, s, s); }
    for (const [par, base, col] of [[.15, 150, "#101c48"], [.35, 96, "#0c153a"]]) {               // two layers of far-off towers drift by
      ctx.fillStyle = col;
      const off = (scroll * par) % 60;
      for (let i = -1; i < 8; i++) { const k = Math.floor(scroll * par / 60) + i, h = base * (.45 + (((k * 7919) % 7) + 7) % 7 / 11); ctx.fillRect(i * 60 - off, H - 8 - h, 44, h); }
    }
    for (const p of pipes) {
      const body = ctx.createLinearGradient(p.x, 0, p.x + PIPE_W, 0);
      body.addColorStop(0, "#1e3a8a"); body.addColorStop(.45, "#2f6bf0"); body.addColorStop(1, "#1d3fae");
      ctx.fillStyle = body;
      ctx.fillRect(p.x, 0, PIPE_W, p.gy); ctx.fillRect(p.x, p.gy + GAP, PIPE_W, H - p.gy - GAP);
      ctx.shadowBlur = 14; ctx.shadowColor = "#22d3ee"; ctx.fillStyle = "#67e8f9";
      ctx.fillRect(p.x - 3, p.gy - 9, PIPE_W + 6, 9); ctx.fillRect(p.x - 3, p.gy + GAP, PIPE_W + 6, 9);
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = "#0b1230"; ctx.fillRect(0, H - 8, W, 8);
    ctx.fillStyle = "#22d3ee"; ctx.fillRect(0, H - 8, W, 1);
    ctx.fillStyle = "#1c2a63"; for (let x = -(scroll % 24); x < W; x += 24) ctx.fillRect(x, H - 5, 12, 2);
    // the bird: it tilts with its speed and its wing beats
    ctx.save(); ctx.translate(bird.x, bird.y); ctx.rotate(Math.max(-.5, Math.min(1.2, bird.vy / 520)));
    ctx.shadowBlur = 14; ctx.shadowColor = "#fbbf24"; ctx.fillStyle = "#fbbf24";
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.arc(-1, 4, 7, .2, 2.9); ctx.fill();
    ctx.fillStyle = "#f59e0b"; ctx.beginPath(); ctx.ellipse(-5, 1, 7, 4, state === "play" ? Math.sin(clock * 22) * .7 : -.2, 0, 6.283); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(5, -4, 4, 0, 6.283); ctx.fill();
    ctx.fillStyle = "#080b16"; ctx.beginPath(); ctx.arc(6, -4, 2, 0, 6.283); ctx.fill();
    ctx.fillStyle = "#fb7185"; ctx.beginPath(); ctx.moveTo(10, -1); ctx.lineTo(19, 2); ctx.lineTo(10, 6); ctx.fill();
    ctx.restore();
    ctx.textAlign = "center";
    if (state !== "ready") { ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.font = "900 44px Segoe UI,Arial"; ctx.fillText(score, W / 2, 70); }
    else {
      ctx.fillStyle = "rgba(5,8,22,.5)"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fff"; ctx.font = "900 26px Segoe UI,Arial"; ctx.fillText("SKY FLAP", W / 2, H / 2 - 60);
      ctx.fillStyle = "#a5b4fc"; ctx.font = "14px Segoe UI,Arial"; ctx.fillText("Press FLY or tap to begin", W / 2, H / 2 - 32);
    }
    if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * 2})`; ctx.fillRect(0, 0, W, H); }
  }
  function frame(now) {
    if (currentGame !== "flappy" || !cv.isConnected) return;
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
    clock += dt; flash = Math.max(0, flash - dt);
    if (state === "play") { acc += dt; while (acc >= STEP && state === "play") { acc -= STEP; step(); } }
    else if (state === "ready") bird.y = H / 2 + Math.sin(clock * 4) * 8;
    else if (bird.y < H - 20) { bird.vy += GRAV * dt; bird.y = Math.min(H - 20, bird.y + bird.vy * dt); }       // after a crash the bird drops to the ground
    draw();
  }
  $("#flapStart").addEventListener("click", flap);
  cv.addEventListener("pointerdown", (e) => { e.preventDefault(); flap(); });
  const abort = new AbortController();
  window.addEventListener("keydown", (e) => {
    if (currentGame !== "flappy") return;
    if (["Space", "ArrowUp", "KeyW"].includes(e.code)) { e.preventDefault(); if (!e.repeat) flap(); }
  }, { signal: abort.signal });
  window.addEventListener("keyup", (e) => { if (currentGame === "flappy" && e.code === "Space") e.preventDefault(); }, { signal: abort.signal });
  gameCleanup = () => { cancelAnimationFrame(raf); abort.abort(); };
  raf = requestAnimationFrame(frame);
}

/* ---------- Mole Smash ---------- */
function gameMole() {
  let time = 30, score = 0, combo = 0, up = Array(9).fill(null), spawnT = null, tickT = null, running = false;
  $("#gameMount").innerHTML = `
    <p class="game-status" id="moStatus">Time: 30s · Score: 0 — smash 🦔 moles, avoid 💣 bombs! A 🌟 gold mole is worth 30. Every 5 hits in a row: +10.</p>
    <div class="mole-grid" id="moGrid">
      ${Array.from({ length: 9 }, (_, i) => `<button class="mole-hole" data-hole="${i}" aria-label="Hole ${i + 1}"></button>`).join("")}
    </div>
    <p class="game-result" id="moResult" aria-live="polite"></p>
    <div class="game-controls"><button class="btn btn-primary" id="moStart">START · 30s</button></div>`;
  const holes = $$("#moGrid .mole-hole"), status = $("#moStatus"), result = $("#moResult");
  const head = () => { status.textContent = `Time: ${time}s · Score: ${score}${combo >= 2 ? ` · ${combo} in a row` : ""}`; };
  function paint(i, emoji, kind) {
    holes[i].textContent = emoji || "";
    holes[i].classList.toggle("up", !!emoji);
    holes[i].classList.toggle("bomb", kind === "bomb");
    holes[i].classList.toggle("gold", kind === "gold");
  }
  function spawn() {
    const free = up.map((v, i) => (v ? null : i)).filter(v => v !== null);
    if (!free.length) return;
    const i = free[rand(0, free.length - 1)], r = Math.random();
    const kind = r < 0.22 ? "bomb" : r < 0.29 ? "gold" : "mole";               // v10: 7% of pop-ups are gold moles
    up[i] = kind;
    paint(i, kind === "bomb" ? "💣" : kind === "gold" ? "🌟" : "🦔", kind);
    later(() => { if (up[i] === kind) { up[i] = null; paint(i); } }, kind === "gold" ? rand(480, 700) : rand(600, 1000));
  }
  function stop() {
    running = false;
    clearTimeout(spawnT); clearInterval(tickT);
    up.forEach((_, i) => { up[i] = null; paint(i); });
    holes.forEach(h => (h.disabled = true));
    $("#moStart").disabled = false;
    result.textContent = `Time! Final score: ${score} SI base`;
    recordScore("mole", Math.max(0, score), `${score} points in 30s`, start);
  }
  function start() {
    hideRoundCard();
    time = 30; score = 0; combo = 0; running = true;
    holes.forEach(h => (h.disabled = false));
    $("#moStart").disabled = true;
    result.textContent = ""; head();
    clearInterval(tickT); clearTimeout(spawnT);
    tickT = setInterval(() => {
      time--; head();
      if (time <= 0) stop();
    }, 1000);
    (function spawnLoop() {
      if (!running) return;
      spawn(); spawnT = setTimeout(spawnLoop, time <= 10 ? rand(300, 600) : rand(450, 850));      // v10: the last ten seconds are a frenzy
    })();
  }
  holes.forEach((h, i) => h.addEventListener("click", () => {
    if (!running) return;
    if (!up[i]) { combo = 0; head(); return; }                                                   // a swing at an empty hole breaks the streak
    if (up[i] === "bomb") {
      score = Math.max(0, score - 15); combo = 0; Sound.play(150, .18, "sawtooth");
      result.textContent = "💥 Bomb! -15";
    } else {
      const gold = up[i] === "gold"; combo++;
      const bonus = combo % 5 === 0 ? 10 : 0;
      score += (gold ? 30 : 10) + bonus; Sound.play(gold ? 990 : 700, .06);
      result.textContent = `${gold ? "🌟 Gold! +30" : "+10!"}${bonus ? ` · ${combo} in a row: +10` : ""}`;
    }
    up[i] = null; paint(i);
    h.classList.remove("hit"); void h.offsetWidth; h.classList.add("hit");
    head();
  }));
  $("#moStart").addEventListener("click", start);
  gameCleanup = () => { running = false; clearInterval(tickT); clearTimeout(spawnT); };
}

/* ---------- Account UI & init ---------- */
function updateAccountUI() {
  const u = activeUser();
  $$("[data-auth-btn]").forEach(b => (b.textContent = u ? "Sign out" : "Sign in"));
  $("#sessionInfo").textContent = u ? `${u.name} · ${u.email || "local"} · ${u.provider === "google" ? "Google" : u.provider === "email" ? "email" : "demo"}` : "Guest session on this device.";
  renderAll(); // v9: was renderProfile() + renderLeaderboard() only, which left the previous profile's coins in the top bar
  $("#accountStatus").textContent = u ? `Signed in as ${u.name}.` : "You are playing as a guest.";
  $("#accountProvider").textContent = u?.provider === "google" ? "Google account" : u?.provider === "email" ? "Email account" : u ? "Local demo" : "Not signed in";
  $("#authNote").textContent = sb ? "Real accounts via Supabase — Google, email & multiplayer servers. Staff? Type /admin."
    : libMissing ? (BOXED ? "Preview window: this starts a demo session that lasts until you close the window. Real accounts need the site opened in your own browser. Staff? Type /admin."
                          : "You look offline, so this starts a demo session on this device only. Real accounts need the internet. Staff? Type /admin.")
    : "Demo mode: paste your Supabase keys in app.js to enable accounts & multiplayer. Staff? Type /admin.";
  $("#authSubmit").textContent = sb ? (authMode === "signup" ? "Create account ↗" : "Sign in ↗") : "Start demo session ↗";
  heartbeat();
}
buildEmojiRow();
applySettings();
updateAccountUI();
renderAll();
if (hashPage() && hashPage() !== "home") goPage(hashPage()); // v9: open a section directly, e.g. index.html#chess

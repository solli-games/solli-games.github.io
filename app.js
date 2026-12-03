/* SOLLI-GAMES — app.js v12 (solo + multiplayer + Chess Arena page + admin live presence; v11: Google sign-in that comes back to the site, progress saved in the account, sturdier servers, 3D chess, Blue Lock match; v12: Blue Lock in depth with a camera that turns and weightier physics, the admin can take SI Coins away, the Google steps) */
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
  {id:"bluelock", title:"Blue Lock: Rival Battle", category:"football", tag:"EGOIST FOOTBALL", symbol:"⚽", d1:"🔥", d2:"🏆", description:"Pixel-art football. Play a real 4-a-side match as the striker — run, pass, tackle, curl shots into the corner, first to 5 goals — with a camera you can turn right round the pitch. Or take the Striker Duel penalties. 6 strikers, Flow State.", a:"#0d2f55", b:"#0a1428", glow:"rgba(59,130,246,.5)"},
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
const MP_GAMES = { chess:"Chess Duel", ttt:"Tic-Tac-Toe Duel", rps:"RPS Duel", reaction:"Reaction Duel", bluelock:"Penalty Duel" };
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
// v11: the sign-in server can send a visitor back with an error in the address (Google said no, a link ran out…).
// Say it in a toast and tidy the address, instead of leaving the visitor on the home page with no word.
(() => {
  const pick = (s) => new URLSearchParams(s.replace(/^[#?]/, "")).get("error_description");
  const why = pick(location.hash) || pick(location.search);
  if (!why) return;
  try { history.replaceState(null, "", location.pathname); } catch {}
  setTimeout(() => toast("Sign-in did not finish: " + why, 8000), 700);
})();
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
  later(() => toast(window.supabase ? "⚠️ Supabase keys look invalid — URL must be https://xxxx.supabase.co and the public key pasted fully."
    : "You look offline — the online library could not load. Solo games and chess still work."), 900); // v9: do not blame the keys when the CDN is unreachable
// v9: plain words when the online server cannot be reached at all (no internet, or the project URL is wrong / the project is paused)
// v11: when the browser itself is online (and the online library came down from the internet), "check your internet connection"
// sends people the wrong way: it is the site's server that does not answer. A free Supabase project goes to sleep after about a
// week without visitors, and its address then stops existing until the owner wakes it.
const netLooksFine = () => !!window.supabase && navigator.onLine !== false;
function onlineErr(error) {
  const m = String(error?.message || error || "");
  if (!/failed to fetch|networkerror|load failed|fetch failed/i.test(m)) return m;
  return netLooksFine() ? "the online server can't be reached. Your internet looks fine, so the site's server is asleep or gone (Settings → Check online features says more)"
    : "the online server can't be reached — check your internet connection";
}
// v11: one look at the sign-in server's public settings (which sign-in methods are switched on). Asked once per visit.
let authSettingsP = null;
function authSettings(fresh) {
  if (!sb) return Promise.resolve(null);
  if (fresh || !authSettingsP) authSettingsP = fetch(SUPABASE_URL.replace(/\/+$/, "") + "/auth/v1/settings", { headers: { apikey: SUPABASE_ANON_KEY } })
    .then((r) => r.ok ? r.json() : { failed: r.status }).catch(() => { authSettingsP = null; return { failed: "net" }; });
  return authSettingsP;
}

/* ---------- State ---------- */
let user = read("sgUser", null);
let sessionUser = null;
let scores = {};
let settings = Object.assign({ mode:"dark", accent:"purple", compact:false, motion:true, sound:true, board:"classic", legal:true }, read("sgSettings", {}));
let settingsSeen = JSON.parse(JSON.stringify(settings));      // the settings as they were last saved or loaded: shows which ones a change touched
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
function saveScores() { write(scoresKey(), scores); cloudMark(); }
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
  const box = $("#toastContainer");
  // v11: the same words are on the screen already (a button pressed again and again, for one): no second copy on top of them.
  // The message that is there stays for its full time again, and gives a small nod so the press is seen.
  let t = [...box.children].find((x) => x.textContent === String(msg) && !x.dataset.going);
  if (t) {
    clearTimeout(t.sgTimer);
    if (!document.body.classList.contains("no-motion")) { try { t.animate([{ transform: "scale(1.04)" }, { transform: "none" }], 220); } catch {} }
  } else {
    t = document.createElement("div");
    t.className = "toast"; t.textContent = msg;
    box.appendChild(t);
  }
  t.sgTimer = setTimeout(() => { t.dataset.going = "1"; t.style.opacity = "0"; setTimeout(() => t.remove(), 250); }, ms);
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
function persistUser() {
  if (!sessionUser) { if (user) write("sgUser", user); return; }
  // v11: a signed-in player's picture choice is kept too (on this device and in the account)
  const custom = sessionUser.avatar && sessionUser.avatar !== sessionUser.picture ? sessionUser.avatar : null;
  write("sgProfile_" + sessionUser.id, { emoji: sessionUser.emoji || null, avatar: custom, none: !sessionUser.emoji && !sessionUser.avatar });
  cloudMark();
}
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
  const u = session.user, meta = u.user_metadata || {};
  const candidate = {
    id: u.id,
    name: String(meta.name || meta.full_name || (u.email || "Player").split("@")[0]).slice(0, 24),
    email: u.email || "",
    picture: meta.avatar_url || meta.picture || null,    // the Google picture, if there is one
    avatar: null, emoji: null,                           // filled in by applyProfile()
    provider: u.app_metadata?.provider || "email"
  };
  if (isBanned(candidate)) { toast("Your account is banned from this arcade."); sb.auth.signOut(); return; }
  sessionUser = candidate; user = null; remove("sgUser");
  applyProfile();
  registerAccount(sessionUser);
  loadScores(); updateAccountUI(); closeModal("authModal");
  toast(`Welcome, ${sessionUser.name}!`);
  // The two calls below talk to the server. They wait until this function has returned, because supabase-js is still
  // in the middle of handing over the session when it calls us (its own advice: do not use the client inside this callback).
  setTimeout(() => { ensureOnlineProfile(); cloudStart(); }, 0);
}
// v11: the picture a signed-in player chose (emoji or upload) is remembered per account, and wins over the Google picture.
// { none:true } means "show my initial". Before v11 the choice was forgotten at every reload.
function applyProfile() {
  if (!sessionUser) return;
  const p = read("sgProfile_" + sessionUser.id, null);
  sessionUser.emoji = p?.emoji || null;
  sessionUser.avatar = p ? (p.avatar || (p.emoji || p.none ? null : sessionUser.picture)) : sessionUser.picture;
}
if (sb) {
  sb.auth.getSession().then(({ data }) => { if (data.session) { cloud.token = data.session.access_token; if (sessionUser?.id !== data.session.user.id) applySession(data.session); } });
  sb.auth.onAuthStateChange((_e, session) => {
    if (session) { cloud.token = session.access_token; if (sessionUser?.id !== session.user.id) applySession(session); }
    else if (sessionUser) { sessionUser = null; cloudStop(); loadScores(); updateAccountUI(); }
  });
}

/* ---------- Cloud save (v11) ----------
   A signed-in player's progress lives in the account, not only on one device: the whole "scores" object (SI Coins, passes,
   personal bests, history, chess record, Neon Dash progress), the look settings and the profile-picture choice.
   One row per account in the table "saves" (supabase-setup.sql). The database lets an account read and write its own row only.
   - "rev" is a counter in that row. A device may only write on top of the rev it last saw, so two devices cannot silently
     overwrite each other: the one that is behind first takes the newer save, or merges it if it has unsaved changes itself.
   - Merging keeps the higher number, the longer list and every pass, so nothing a player earned is lost.
   - Device clocks are never compared with each other (a phone with the wrong date would win or lose every time). */
const cloud = { uid: null, rev: null, dirty: false, look: [], seq: 0, busy: false, tries: 0, timer: null, state: "off", why: "", token: "", adjAt: 0, noAdj: false };
const cloudOn = () => !!(sb && sessionUser && cloud.uid === sessionUser.id);
const hasProgress = (s) => !!s && ((s.played || 0) > 0 || (s.coins || 0) > 0 || (s.passes || []).length > 0);
function cloudRemember() { if (cloud.uid) write("sgCloud_" + cloud.uid, { rev: cloud.rev, dirty: cloud.dirty, look: cloud.look }); }
function cloudSnapshot() { return { v: 1, scores, settings, profile: read("sgProfile_" + cloud.uid, null) }; }
function mergeSave(a, b) {               // a = this device, b = the account's copy
  if (a === undefined || a === null) return b;
  if (b === undefined || b === null) return a;
  if (typeof a === "number" && typeof b === "number") return Math.max(a, b);
  if (typeof a === "boolean" && typeof b === "boolean") return a || b;
  if (Array.isArray(a) && Array.isArray(b)) {
    const all = a.concat(b);
    if (all.length && all.every((x) => x && typeof x === "object" && "date" in x)) {      // the history: newest first, no repeats
      const seen = new Set();
      return all.sort((x, y) => y.date - x.date).filter((x) => { const k = x.date + "|" + x.id + "|" + x.points; return seen.has(k) ? false : seen.add(k); }).slice(0, 30);
    }
    const seen = new Set();
    return all.filter((x) => { const k = JSON.stringify(x); return seen.has(k) ? false : seen.add(k); });
  }
  if (typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const o = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = mergeSave(a[k], b[k]);
    return o;
  }
  return a;                              // plain values of different kinds: this device's value stays
}
function cloudApply(data) {              // put a save from the account onto this device
  if (!data || typeof data !== "object") return;
  if (data.scores && typeof data.scores === "object") { write(scoresKey(), data.scores); loadScores(); }
  if (data.settings && typeof data.settings === "object") { Object.assign(settings, data.settings); settingsSeen = JSON.parse(JSON.stringify(settings)); write("sgSettings", settings); applySettings(); }
  if (data.profile && typeof data.profile === "object") write("sgProfile_" + cloud.uid, data.profile);
  applyProfile();
  updateAccountUI();
}
/* v12: SI Coins that an admin gave to this player, or took away (Admin Control → Global players; supabase-setup.sql, part 5).
   The server keeps one running total for each player. "scores.adj" is how much of that total this save has taken in already.
   The difference is applied once, by whichever of the player's devices sees it first, and travels on with the save.
   (Two devices that both had unsaved changes are merged as always, the higher number of each kind: a save that has not taken a
   removal in yet has the higher coins and the higher "adj", so the removal is then taken in here, once. See cloudPull.) */
async function cloudAdjust() {
  if (!cloudOn() || cloud.noAdj) return;
  const uid = cloud.uid; let row = null, error = null;
  cloud.adjAt = Date.now();
  try { ({ data: row, error } = await sb.from("coin_adjust").select("total").eq("user_id", uid).maybeSingle()); } catch (e) { error = e; }
  if (!cloudOn() || cloud.uid !== uid) return;
  if (error) { if (/PGRST205|42P01|schema cache|does not exist/i.test((error.code || "") + " " + (error.message || ""))) cloud.noAdj = true; return; }     // a project whose setup file is older than v12 has no such list: nothing to do
  const total = row ? Number(row.total) || 0 : 0, diff = total - (Number(scores.adj) || 0);
  if (!diff) return;
  const before = scores.coins || 0;
  scores.coins = Math.max(0, before + diff); scores.adj = total;
  saveScores(); renderAll();
  toast(diff < 0 ? `An admin took ${(before - scores.coins).toLocaleString()} SI Coins away from your account.` : `An admin gave you ${diff.toLocaleString()} SI Coins.`, 8000);
}
function cloudPaint() {
  const u = activeUser();
  const text = !u ? (sb ? "Sign in to keep your progress in your account, on every device." : "Progress is saved on this device.")
    : !sessionUser ? "Demo profile: progress is saved on this device only."
    : cloud.state === "loading" ? "☁️ Looking for your account's save…"
    : cloud.state === "saving" ? "☁️ Saving to your account…"
    : cloud.state === "error" ? `⚠️ Not saved to your account yet: ${cloud.why}. Your progress is safe on this device and will be sent when it works.`
    : "☁️ Progress is saved to your account. Sign in on any device to carry on.";
  $$(".cloud-line").forEach((el) => { el.textContent = text; el.classList.toggle("cloud-bad", cloud.state === "error" && !!sessionUser); });
}
function cloudStop() { clearTimeout(cloud.timer); Object.assign(cloud, { uid: null, rev: null, dirty: false, look: [], busy: false, tries: 0, state: "off", why: "", adjAt: 0, noAdj: false }); cloudPaint(); }
function cloudFail(error) {
  const m = String(error?.message || error || "") + " " + (error?.code || "");
  cloud.state = "error";
  cloud.why = /PGRST205|42P01|schema cache|does not exist/i.test(m) ? "cloud saves are not set up on this site yet (the “saves” table is missing)"
    : /42501|row-level security|permission denied/i.test(m) ? "the server refused it (the site owner should run supabase-setup.sql again)"
    : onlineErr(error) || "the server did not accept it";
  cloudPaint();
  clearTimeout(cloud.timer); cloud.timer = setTimeout(() => cloudPull(false), 30000);      // try again in half a minute
}
function cloudMark(look) {               // something worth saving changed (look: the names of the settings that were changed, if any)
  if (!cloudOn()) return;
  if (look && look.length) cloud.look = [...new Set([...(Array.isArray(cloud.look) ? cloud.look : []), ...look])];
  cloud.seq++; cloud.dirty = true; cloudRemember();
  clearTimeout(cloud.timer); cloud.timer = setTimeout(cloudPush, 1200);
  if (cloud.state === "saved") { cloud.state = "saving"; cloudPaint(); }
}
function cloudStart() {                  // a session started on this device
  if (!sb || !sessionUser) return;
  clearTimeout(cloud.timer);
  Object.assign(cloud, { uid: sessionUser.id, seq: 0, busy: false, tries: 0, state: "loading", why: "", look: [] }, read("sgCloud_" + sessionUser.id, { rev: null, dirty: false }));
  cloudPaint();
  cloudPull(true);
}
async function cloudPull(first) {
  if (!cloudOn() || cloud.busy) return;
  const uid = cloud.uid;
  cloud.busy = true;
  let row = null, error = null;
  try { ({ data: row, error } = await sb.from("saves").select("data,rev").eq("user_id", uid).maybeSingle()); } catch (e) { error = e; }
  cloud.busy = false;
  if (!cloudOn() || cloud.uid !== uid) return;             // signed out, or another account, while waiting
  if (error) return cloudFail(error);
  if (!row) {                                              // this account has no save yet: the first one comes from this device
    if (first && !hasProgress(scores)) adoptGuest();
    cloud.rev = null; cloud.dirty = true;
  } else if (row.rev !== cloud.rev) {                      // the account holds a save this device has not seen
    const keepMine = cloud.dirty || (cloud.rev === null && hasProgress(scores));   // unsaved changes here, or progress from before cloud saves existed
    let data = row.data;
    if (keepMine) {
      const mine = cloudSnapshot(), theirs = (row.data && row.data.settings) || {};
      data = mergeSave(mine, row.data);
      // (v12) How much of the admin's changes a save has taken in: a save that does not say so has taken in none. The merged save
      // counts as having taken in the higher of the two; cloudAdjust() below then brings it to what the server says.
      if (data.scores && typeof data.scores === "object") data.scores.adj = Math.max(Number(mine.scores && mine.scores.adj) || 0, Number(row.data && row.data.scores && row.data.scores.adj) || 0);
      // Settings are not "the higher of the two" (a switch could never be turned off again): the account's are taken,
      // except the ones that were changed on this device since its last save.
      data.settings = Object.assign({}, mine.settings, theirs);
      for (const k of Array.isArray(cloud.look) ? cloud.look : []) if (k in mine.settings) data.settings[k] = mine.settings[k];
    }
    cloudApply(data);
    cloud.rev = row.rev; cloud.dirty = keepMine;
    if (!first && !keepMine) toast("☁️ Loaded the newer save from your account.");
  }
  cloudRemember();
  cloud.state = cloud.dirty ? "saving" : "saved"; cloud.why = ""; cloudPaint();      // "saved" is only said when nothing is waiting to be sent
  await cloudAdjust();                                                              // v12: coins an admin gave or took (this marks the save as changed when there are any)
  if (cloud.dirty) cloudPush();
}
function adoptGuest() {                  // a new account on a device where someone played as a guest: that progress moves into the account
  const g = read("sgScores_guest", null);
  if (!hasProgress(g)) return;
  write(scoresKey(), g); remove("sgScores_guest"); loadScores(); renderAll();
  toast(`Your guest progress (${(scores.coins || 0).toLocaleString()} SI Coins) now belongs to your account.`, 6000);
}
async function cloudPush() {
  clearTimeout(cloud.timer);
  if (!cloudOn() || cloud.busy || !cloud.dirty) return;
  if (++cloud.tries > 4) { cloud.tries = 0; return cloudFail("the server did not accept it"); }
  const uid = cloud.uid, seq = cloud.seq, data = cloudSnapshot();
  cloud.busy = true; cloud.state = "saving"; cloudPaint();
  let rows = null, error = null;
  try {
    ({ data: rows, error } = cloud.rev === null
      ? await sb.from("saves").insert({ user_id: uid, data, rev: 1 }).select("rev")
      : await sb.from("saves").update({ data, rev: cloud.rev + 1, updated_at: new Date().toISOString() }).eq("user_id", uid).eq("rev", cloud.rev).select("rev"));
  } catch (e) { error = e; }
  cloud.busy = false;
  if (!cloudOn() || cloud.uid !== uid) return;
  if (error && error.code !== "23505") return cloudFail(error);
  if (error || !rows || !rows.length) return cloudPull(false);     // another device wrote first: take its save in, then send again
  cloud.rev = rows[0].rev; cloud.dirty = cloud.seq !== seq; if (!cloud.dirty) cloud.look = []; cloud.tries = 0; cloudRemember();
  cloud.state = cloud.dirty ? "saving" : "saved"; cloud.why = ""; cloudPaint();      // something changed while this save was on its way: it is not all saved yet
  if (cloud.dirty) cloud.timer = setTimeout(cloudPush, 1200);
  else if (Date.now() - cloud.adjAt > 45000) cloudAdjust();                         // v12: a player who stays on the site hears of an admin's change after his next game
}
// The tab is put away or closed: send what is still unsaved at once ("keepalive" lets the request finish after the page is gone).
// The tab comes back: another device may have played in the meantime, so look at the account again.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "hidden") { if (cloudOn() && cloud.state !== "loading") cloudPull(false); return; }
  if (!cloudOn() || !cloud.dirty || cloud.busy || cloud.rev === null || !cloud.token) return;
  clearTimeout(cloud.timer);
  const uid = cloud.uid, seq = cloud.seq, rev = cloud.rev;
  fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/saves?user_id=eq.${uid}&rev=eq.${rev}&select=rev`, { method: "PATCH", keepalive: true,
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + cloud.token, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({ data: cloudSnapshot(), rev: rev + 1, updated_at: new Date().toISOString() }) })
    .then((r) => r.ok ? r.json() : [])
    .then((rows) => { if (rows.length && cloud.uid === uid && cloud.rev === rev) { cloud.rev = rows[0].rev; cloud.dirty = cloud.seq !== seq; cloudRemember(); cloud.state = cloud.dirty ? "saving" : "saved"; cloudPaint(); } })
    .catch(() => {});
});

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
// v11: where Google sends the visitor back to: this page, without any #part. Before, no address was given, so the sign-in
// server used its own "Site URL" setting — and a project that still has the factory value sends everybody to a dead address
// right after they pick their Google account.
const SITE_HOME = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : "";
async function googleSignIn() {
  if (!sb && libMissing) return toast(offlineWhy("Google sign-in"), 5000);
  if (!sb) return toast("Google sign-in needs your Supabase keys — paste SUPABASE_URL + SUPABASE_ANON_KEY at the top of app.js, then run via Live Server (http://), not file://.");
  if (!SITE_HOME) return toast("Google sign-in works on the published site (an https:// address). A page opened from a file on your device cannot be sent back to by Google.", 7000);
  const set = await authSettings();
  if (set?.failed === "net") return toast("Google sign-in: " + onlineErr("failed to fetch") + ".", 6000);
  if (set?.external && set.external.google === false)      // without this check the visitor lands on a page of raw error text
  { if (adminUnlocked) { closeModal("authModal"); return openGoogleHelp(); }      // v12: the owner is shown the steps instead
    return toast("Google sign-in is not switched on for this site yet. Site owner: Settings → Check online features shows the steps.", 9000); }
  try { sessionStorage.setItem("sgGoogleTrip", String(Date.now())); } catch {}
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: SITE_HOME, queryParams: { prompt: "select_account" } } });
  if (error) toast("Google sign-in failed: " + onlineErr(error));
}
// A visitor left for Google a few minutes ago and is back here without being signed in and without an error. The usual cause:
// the project's "Site URL" is still the factory value, so Google's answer went to an address that does not exist.
if (sb && SITE_HOME) setTimeout(() => {
  let t = 0;
  try { t = Number(sessionStorage.getItem("sgGoogleTrip")) || 0; sessionStorage.removeItem("sgGoogleTrip"); } catch {}
  if (t && Date.now() - t < 10 * 60 * 1000 && !sessionUser)
    toast(`Google sign-in did not come back here. If Google sent you to a page that would not load: site owner, set Supabase → Authentication → URL Configuration → Site URL to ${SITE_HOME}`, 12000);
}, 3500);
 $("#googleBtn").addEventListener("click", googleSignIn);
 $("#googleBtn2").addEventListener("click", googleSignIn);

 $("#authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const err = $("#authError");
  const fail = (m, good) => { err.textContent = m; err.style.color = good ? "inherit" : ""; err.classList.remove("hidden"); };   // good: news, not an error
  const name = $("#authName").value.trim();
  const email = $("#authEmail").value.trim();
  const pass = $("#authPassword").value;
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email address.");
  if (pass.length < 6) return fail("Password must be at least 6 characters.");
  if (authMode === "signup" && name.length < 2) return fail("Enter a player name (2+ characters).");
  if (sb) {
    const signup = authMode === "signup", btn = $("#authSubmit"), label = btn.textContent;
    if (btn.disabled) return;                  // the answer to the last press is still on its way
    btn.disabled = true; btn.textContent = signup ? "Creating your account…" : "Signing in…"; err.classList.add("hidden");
    let data = null, error = null;
    try {
      // "emailRedirectTo": the link in the confirmation mail leads back to this page (when the site's address is allowed in Supabase)
      ({ data, error } = signup
        ? await sb.auth.signUp({ email, password: pass, options: Object.assign({ data: { name } }, SITE_HOME ? { emailRedirectTo: SITE_HOME } : {}) })
        : await sb.auth.signInWithPassword({ email, password: pass }));
    } catch (e) { error = e; }
    finally { btn.disabled = false; btn.textContent = label; }
    if (error) return fail(await authErr(error));
    $("#authForm").reset();
    if (!signup || data?.session) return;      // signed in: applySession() closes this window and says welcome
    // v11: the account exists, but nobody is signed in yet, because the project asks for the link in a mail first.
    // Say that here and leave it on the screen. (Before: a three-second note that did not say whether a mail was coming.)
    setAuthMode("signin");
    if (Array.isArray(data?.user?.identities) && !data.user.identities.length) return fail("That email already has an account. Sign in with it here.");
    return fail(`One more step: a mail is on its way to ${email}. Open the link in it and you are signed in. Nothing after a few minutes? Look in the spam folder.`, true);
  }
  const id = "local:" + email.toLowerCase();
  if (isBanned({ id, email })) return fail("This account is banned from the arcade.");
  user = { id, name: authMode === "signup" ? name : (email.split("@")[0] || "Player").slice(0, 24), email, avatar: user?.avatar || null, emoji: user?.emoji || null, provider: "demo" };
  registerAccount(user);
  persistUser(); loadScores(); updateAccountUI();
  $("#authForm").reset(); closeModal("authModal");
  toast(`Welcome, ${user.name}! (demo mode)`);
});
// v11: what the sign-in server answered, in words a player can act on. Its own words for a mail it may not send are
// "Email address … cannot be used as it is not authorized", which reads as if the player had typed the address wrong.
async function authErr(error) {
  const code = String(error?.code || ""), m = String(error?.message || "");
  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(m)) return onlineErr(error).replace(/^t/, "T");
  const set = await authSettings(), google = set?.external?.google ? " Or use Continue with Google." : "";
  if (code === "email_address_not_authorized" || /not authorized/i.test(m))
    return "This site cannot send its sign-up mail to that address yet." + google + " Site owner: Settings → Check online features says how to open sign-up for everybody.";
  if (code === "over_email_send_rate_limit" || /email rate limit/i.test(m))
    return "The site has sent as many sign-up mails as it may for now. Try again in an hour." + google;
  if (code === "email_not_confirmed" || /confirmed/i.test(m)) return "Check your inbox — confirm your email first, then sign in.";
  if (code === "user_already_exists" || /already registered/i.test(m)) return "That email already has an account. Choose Sign in above.";
  return m;
}
async function signOut() {
  if (!activeUser()) { toast("You are not signed in."); return; }
  if (mp.code) mpTeardown(true);
  presenceLeave();
  if (sb && sessionUser) {
    if (cloudOn() && cloud.dirty) await Promise.race([cloudPush(), new Promise((r) => setTimeout(r, 2500))]);   // v11: send what is unsaved first
    await sb.auth.signOut();
  }
  sessionUser = null; cloudStop(); user = null; remove("sgUser");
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
    // (the owner has just run the line that makes him a site admin, and comes back to this tab: "Your account" follows by itself)
    if (!permissionError && adminSelfSaid !== null && adminSelfSaid !== !!permitted && currentPage === "admin") renderAdminSelf();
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
    noteEl.textContent = "Who is online is shown to a site admin's account only. “Your account”, at the top of this page, says where yours stands and what to do.";
    rowsEl.innerHTML = `<tr><td colspan="4"><div class="empty-state">Live data unavailable.</div></td></tr>`;
  }
}
/* ---------- Admin page: where the owner's own account stands (v12) ----------
   The admin password opens this page on one device. It proves nothing to the database (anybody can read a password out of a
   page), so the two parts that reach other people, "Live now" and "SI Coins ±", work only for an account that the database
   lists as a site admin. This panel says where the signed-in account stands and hands the owner the one line to run in
   Supabase, with that account already in it: nothing to type, nothing to get wrong. It also says when the database is still
   without the part that version 12 brought. */
let adminSelfSeq = 0, adminSelfFor = null, adminSelfSaid = null;      // adminSelfFor: the account the panel was last asked about ("" = nobody signed in); adminSelfSaid: what it then said (true = a site admin, false = not one, null = nothing yet)
async function renderAdminSelf() {
  const box = $("#adSelf");
  if (!box) return;
  const seq = ++adminSelfSeq, shown = box.dataset.shown;          // shown: the account whose answer stands in the panel now
  adminSelfFor = sessionUser?.id || ""; adminSelfSaid = null; box.dataset.shown = "";
  box.setAttribute("aria-busy", "true");                           // (a screen reader waits with reading the panel out until the answer is in)
  try { await adminSelfPaint(box, seq, shown); }
  finally { if (seq === adminSelfSeq) box.setAttribute("aria-busy", "false"); }
}
async function adminSelfPaint(box, seq, shown) {
  const mark = (ok) => `<span class="check-mark" aria-hidden="true"${ok === "note" ? ' style="background:rgba(127,127,127,.24)"' : ""}>${ok === "note" ? "i" : ok ? "✓" : "✗"}</span>`;
  const row = (ok, key, title, body) => `<div class="check-row ${ok === "note" ? "note" : ok ? "ok" : "bad"}" data-ad-self="${key}">${mark(ok)}<div><strong>${escapeHTML(title)}</strong>${body || ""}</div></div>`;
  const again = '<button type="button" class="btn btn-small gh-link" data-ad-check>Check again</button>';
  if (!sb) {
    box.innerHTML = row("note", "account", "There is no online server here",
      `<span>${escapeHTML(libMissing ? offlineWhy("This part") : "Paste your Supabase address and key into the first lines of app.js (README).")} The accounts on this device, further down, work without it.</span>`);
    return;
  }
  if (!sessionUser) {
    box.innerHTML = row(false, "account", "You are not signed in",
      `<span>Sign in with your own account. This panel then says whether that account is a site admin, and what to do if it is not.</span><button type="button" class="btn btn-small btn-primary gh-link" data-ad-signin>Sign in</button>`);
    return;
  }
  const me = sessionUser, who = me.email || me.name, g = googleHelpParts();
  if (shown !== me.id) box.innerHTML = '<div class="empty-state">Checking…</div>';        // (an answer about this same account stays up until the new one is in)
  const missing = (e) => /PGRST20[25]|42P01|42883|schema cache|does not exist|could not find/i.test((e?.code || "") + " " + (e?.message || ""));
  let permitted = null, error = null, tool = null;
  try { ({ data: permitted, error } = await sb.rpc("is_site_admin")); } catch (e) { error = e; }
  // the newest part of the database (version 12): the list that the SI Coins tool writes into
  try { const r = await sb.from("coin_adjust").select("user_id").limit(1); tool = !r.error ? true : missing(r.error) ? false : null; } catch { tool = null; }
  if (seq !== adminSelfSeq || sessionUser?.id !== me.id) return;        // a newer look is on its way, or somebody else has signed in meanwhile
  adminSelfSaid = error ? null : !!permitted; box.dataset.shown = me.id;
  const val = (label, v) => `<label class="gh-val">${label}<span><input type="text" readonly value="${escapeHTML(v)}"><button type="button" class="btn btn-small" data-copy-val>Copy</button></span></label>`;
  const editor = `<a class="btn btn-small gh-link" href="${g.dash("sql/new")}" target="_blank" rel="noopener">Open the SQL Editor in Supabase ↗</a>`;
  const setup = "Supabase → SQL Editor → New query → paste the whole of supabase-setup.sql → Run. It is safe to run again.";
  let html;
  if (error && missing(error)) html = row(false, "account", "The database is not set up for the admin page",
    `<span>It does not know what a site admin is yet. Site owner: ${setup} Then press Check again.</span>${editor}${again}`);
  else if (error) html = row("note", "account", "The server could not be asked about your account", `<span>${escapeHTML(onlineErr(error).replace(/^t/, "T").replace(/[^.!?]$/, "$&."))}</span>${again}`);
  else if (permitted) html = row(true, "account", `${who} is a site admin`, "<span>“Live now” and “SI Coins ±” work for this account.</span>");
  else if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(me.id)) html = row("note", "account", `${who} is not a site admin`, "<span>README, “Make yourself a site admin”, says how to change that.</span>");
  else html = row(false, "account", `${who} is not a site admin yet`,
    `<span>Until it is, “Live now” stays empty and “SI Coins ±” is refused. Do this once, as the owner of the Supabase project: open the <b>SQL Editor</b>, press <b>New query</b>, paste the line below and press <b>Run</b>. Supabase answers “Success. No rows returned”. Then press Check again.</span>${val("The line to paste (it names this account)", `insert into public.site_admins(user_id) values ('${me.id}') on conflict do nothing;`)}${editor}${again}`);
  if (tool === false) html += row(false, "db", "The database does not have the SI Coins tool yet",
    `<span>It came with version 12 of the site, in a newer supabase-setup.sql than the one this database was set up with. Site owner: ${setup} Then press Check again.</span>${editor}${again}`);
  else if (tool) html += row(true, "db", "The database has the SI Coins tool");
  box.innerHTML = html;
}
// puts the value next to a small "Copy" button on the clipboard; where copying is not allowed, it marks the value instead
async function copyVal(b) {
  const input = b.parentElement.querySelector("input");
  try { await navigator.clipboard.writeText(input.value); b.textContent = "Copied ✓"; setTimeout(() => { b.textContent = "Copy"; }, 1600); }
  catch { input.focus(); input.select(); toast("It is marked for you: now press Ctrl + C (on a phone: hold a finger on it and choose Copy)."); }
}
async function renderGlobalPlayers() {
  const rowsEl = $("#globalRows"), noteEl = $("#globalNote");
  if (!rowsEl) return;
  if (!sb) { noteEl.textContent = "Global player list needs Supabase (see README)."; rowsEl.innerHTML = `<tr><td colspan="6"><div class="empty-state">Demo mode — no global data.</div></td></tr>`; return; }
  try {
    const { data, error } = await sb.from("scores").select("user_id,name,coins,total_best,updated_at").order("total_best", { ascending: false }).limit(50);
    if (error) throw error;
    globalList = data || [];
    noteEl.textContent = "Every signed-in player whose scores synced to Supabase, ranked by best score. “SI Coins ±” takes coins away from a player, or gives some, wherever that player is. It needs your own account to be a site admin: “Your account”, at the top of this page, says where yours stands.";
    rowsEl.innerHTML = (data && data.length) ? data.map((p, i) =>
      `<tr><td class="rank-tag">#${i + 1}</td><td><div class="player-cell"><span class="mini-avatar">${escapeHTML((p.name || "?").charAt(0).toUpperCase())}</span><strong>${escapeHTML(p.name || "Player")}</strong></div></td>
       <td>${coin(14)} ${(p.coins || 0).toLocaleString()}</td><td><strong>${(p.total_best || 0).toLocaleString()}</strong></td>
       <td>${p.updated_at ? timeAgo(new Date(p.updated_at).getTime()) : "—"}</td>
       <td><button class="btn btn-small" type="button" data-coins="${i}">SI Coins ±</button></td></tr>`).join("")
      : `<tr><td colspan="6"><div class="empty-state">No synced players yet — sign in and finish a game.</div></td></tr>`;
  } catch {
    noteEl.textContent = "Could not load global players — run supabase-setup.sql.";
    rowsEl.innerHTML = `<tr><td colspan="6"><div class="empty-state">Global data unavailable.</div></td></tr>`;
  }
}
/* v12: SI Coins of a player anywhere (Admin Control → Global players → "SI Coins ±").
   The admin password of this page is only a door on this device: anybody can read app.js. So the database decides. It carries
   the change out only for an account that is listed as a site admin (supabase-setup.sql, part 5), and writes it into a list
   from which the player's own device takes it in (cloudAdjust above). */
let globalList = [], coinFor = null;
function openCoinModal(p) {
  coinFor = p;
  $("#coinWho").innerHTML = `<strong>${escapeHTML(p.name || "Player")}</strong> has ${coin(14)} <b id="coinHas">${(p.coins || 0).toLocaleString()}</b> SI Coins on the leaderboard.`;
  $("#coinAmt").value = 100; $("#coinError").classList.add("hidden");
  openModal("coinModal");
}
async function changeCoins(sign) {
  const err = $("#coinError"), fail = (m) => { err.textContent = m; err.classList.remove("hidden"); };
  const amt = Math.round(Number($("#coinAmt").value) || 0), p = coinFor;
  if (!p || !sb) return;
  if (!(amt >= 1 && amt <= 1000000)) return fail("Type a number from 1 to 1,000,000.");
  if (!sessionUser) return fail("Sign in with your own account first (the one you made a site admin). The admin password alone cannot change other players.");
  const btns = [$("#coinTake"), $("#coinGive")];
  if (btns[0].disabled) return;
  btns.forEach((b) => (b.disabled = true)); err.classList.add("hidden");
  let error = null;
  try { ({ error } = await sb.rpc("admin_change_coins", { target: p.user_id, amount: sign * amt })); } catch (e) { error = e; }
  btns.forEach((b) => (b.disabled = false));
  if (error) {
    const m = (error.code || "") + " " + (error.message || "");
    return fail(/PGRST202|could not find the function/i.test(m) ? "This site's database does not have the admin tool yet. Site owner: run supabase-setup.sql again (it is safe to run again)."
      : /42501|site admin/i.test(m) ? "The server refused: the account you are signed in with is not a site admin. “Your account”, at the top of the admin page, says what to do."
      : onlineErr(error).replace(/^t/, "T"));
  }
  closeModal("coinModal");
  toast(sign < 0 ? `Took ${amt.toLocaleString()} SI Coins away from ${p.name || "the player"}. Their device takes it in when it next talks to the server.`
                 : `Gave ${amt.toLocaleString()} SI Coins to ${p.name || "the player"}. Their device takes it in when it next talks to the server.`, 7000);
  renderGlobalPlayers();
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
  // v12: this card works on what this device holds. Say so for an account that lives online and is not the one signed in here.
  $("#pmLocal").classList.toggle("hidden", !(sb && /^[0-9a-f-]{36}$/i.test(String(id)) && activeUser()?.id !== id));
  $("#pmBan").textContent = banned ? "Unban" : "Ban";
  openModal("playerModal");
}
function mutateTarget(fn) {
  const s = targetScores(pmId); fn(s); write("sgScores_" + pmId, s);
  if (activeUser()?.id === pmId) { loadScores(); renderAll(); cloudMark(); }      // (v12: cloudMark, so a change to the signed-in player himself goes into his account at once)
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
 // v12: the other way round. Never below zero; the toast says how many were really taken.
 $("#pmTake").addEventListener("click", () => {
  const amt = Math.max(1, Math.round(Number($("#pmGiftAmt").value) || 0));
  let took = 0;
  mutateTarget((s) => { took = Math.min(Math.max(0, s.coins || 0), amt); s.coins = Math.max(0, s.coins || 0) - took; });
  toast(took ? `Removed ${took.toLocaleString()} SI Coins` : "That player has no SI Coins to remove.");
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
// v12: the tool for players everywhere
 $("#globalRows").addEventListener("click", (e) => { const b = e.target.closest("[data-coins]"); if (b && globalList[b.dataset.coins]) openCoinModal(globalList[b.dataset.coins]); });
 $("#coinTake").addEventListener("click", () => changeCoins(-1));
 $("#coinGive").addEventListener("click", () => changeCoins(1));
 $("#coinAll").addEventListener("click", () => { if (coinFor) $("#coinAmt").value = Math.max(1, coinFor.coins || 0); });
if (adminUnlocked) $("#adminNavBtn").classList.remove("hidden");

/* ============================================================
   MULTIPLAYER — Supabase Realtime rooms
   ============================================================ */
const mpBlank = () => ({ code:null, ch:null, host:false, name:"", key:"", players:[], roster:[], game:null, chosen:null, oppName:"", match:"", last:null, beat:null, joined:false, hadOpp:false });
let mp = mpBlank();
let mpRound = 0, mpMine = 0, mpOpp = 0, mpMsg = null, mpPicks = {}, mpGoAt = 0;

function mpTeardown(notify) {
  if (notify && mp.code) sendRaw("leave", { name: mp.name }); // v9: say goodbye while the channel is still joined
  // v9: Supabase query builders are lazy — without .then() this DELETE was never sent and dead servers stayed listed.
  if (mp.code && mp.host && sb) sb.from("rooms").delete().eq("code", mp.code).then(() => {});
  if (mp.ch) { try { mp.ch.untrack(); sb?.removeChannel(mp.ch); } catch {} }
  clearInterval(mp.beat);
  mp = mpBlank();
  mpRound = 0; mpMine = 0; mpOpp = 0; mpPicks = {};
  if (currentPage === "multi") renderMultiPage();
}
const mpLive = () => !!mp.ch && mp.ch.state === "joined" && (!sb?.realtime?.isConnected || sb.realtime.isConnected());
function sendRaw(type, data = {}) {
  // v11: the last move of the running match is remembered, so it can be sent again after a lost connection (see mpResend).
  // While the connection is down nothing is sent at all: the move goes out when both players are back.
  if (!["leave", "start", "end", "go"].includes(type)) mp.last = { type, data };
  if (!mpLive()) return;
  try { mp.ch.send({ type:"broadcast", event:"msg", payload:{ type, ...data } }); } catch {}
}
/* v11: a phone that loses its connection for a moment misses whatever was sent meanwhile — live messages are not kept
   by the server. So whenever the other player (re)appears in the room, each side sends its last move again, and the host
   repeats which match is on. Every game ignores a move it already has, so a repeat does no harm. */
let mpResendAt = 0;
function mpResend() {
  if (!mpLive() || performance.now() - mpResendAt < 300) return;
  mpResendAt = performance.now();
  try {
    if (mp.host) mp.ch.send({ type:"broadcast", event:"msg", payload: mp.game ? { type:"start", game: mp.game, match: mp.match } : { type:"end" } });
    if (mp.game && mp.last) mp.ch.send({ type:"broadcast", event:"msg", payload:{ type: mp.last.type, ...mp.last.data } });
  } catch {}
}
function mpUpdateRow(fields) {
  if (sb && mp.code) sb.from("rooms").update(fields).eq("code", mp.code).then(() => refreshServerList());
}
// v11: one press is enough. While the answer to "Create server" or "Join" is on its way, the button says so and further
// presses do nothing. (A server that is asleep takes seconds to fail. Before, every press started one more attempt: a pile
// of the same error message, or two servers from a double click.)
let mpWorking = false;
function mpBusy(sel, label) {
  const b = $(sel), was = b.textContent;
  mpWorking = true; b.disabled = true; b.textContent = label;
  return () => { mpWorking = false; b.disabled = false; b.textContent = was; };
}
function createRoom() {
  if (!sb) return toast(libMissing ? offlineWhy("Multiplayer") : "Multiplayer needs your Supabase keys in app.js + the rooms SQL.", 5000);
  if (mpWorking) return;
  const done = mpBusy("#mpCreate", "Creating…");
  const code = Array.from({ length:4 }, () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[rand(0, 30)]).join("");
  const name = activeUser()?.name || "Guest";
  sb.from("rooms").delete().lt("created_at", new Date(Date.now() - 2 * 3600 * 1000).toISOString()).then(() => {});
  sb.from("rooms").insert({ code, host:name, players:1, status:"lobby" }).then(({ error }) => {
    done();
    if (error) return toast(/PGRST205|42P01|schema cache/.test((error.code || "") + (error.message || "")) ? "Servers are not set up on this site yet. Site owner: run supabase-setup.sql." : "Could not create server: " + onlineErr(error), 6000);
    joinRoom(code, true);
  }, (e) => { done(); toast("Could not create server: " + onlineErr(e), 6000); });
}
async function joinRoom(code, isHost = false) {
  code = (code || "").toUpperCase().trim();
  if (!sb) return toast(libMissing ? offlineWhy("Multiplayer") : "Multiplayer needs your Supabase keys in app.js + the rooms SQL.", 5000);
  if (!code) return toast("Enter a server code first.");
  if (!isHost) { // v9: look the code up first — a typo or a full server no longer drops you into an empty room
    if (mpWorking) return;
    const done = mpBusy("#mpJoinBtn", "Joining…");
    let rows = [], error = null;
    try { ({ rows, error } = await openRooms()); } catch (e) { error = e; } finally { done(); }
    if (error) return toast("Could not check that server: " + onlineErr(error), 6000);
    const data = rows.find((r) => r.code === code);
    if (!data) return toast(`No open server with the code ${code} — check it and try again.`);
    if ((data.players || 0) >= 2 || data.status === "playing") return toast(`Server ${code} is full.`);
  }
  if (mp.code) mpTeardown(false);
  const name = activeUser()?.name || "Guest";
  const key = name + "-" + rand(1000, 9999);
  mp = Object.assign(mpBlank(), { code, host:isHost, name, key });
  // v11: the host touches its row every 15 seconds. The database stamps the time (its own clock), and a server whose host
  // closed the tab drops off everybody's list within 45 seconds instead of staying there for two hours.
  if (isHost) mp.beat = setInterval(() => { if (mp.code === code && mp.host) mpUpdateRow({ players: mp.players.length || 1 }); }, 15000);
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
      if (opp && !mp.hadOpp) mpResend();                   // v11: the other player is (back) in the room
      mp.hadOpp = !!opp;
      // v9: the other player's tab closed in the middle of a match — say so instead of waiting silently forever
      if (mp.game && !opp && mp.roster.length && $("#mpStatus")) $("#mpStatus").textContent = `${mp.oppName || "Your opponent"} disconnected — press “Leave server” to go back to the lobby.`;
    })
    .on("broadcast", { event:"msg" }, ({ payload }) => { if (mp.ch === ch) handleMpMsg(payload); })
    .subscribe((status) => {
      if (mp.ch !== ch) return;
      if (status !== "SUBSCRIBED") {                       // v11: say when the live connection is gone (the library reconnects by itself)
        if (mp.joined && (status === "CHANNEL_ERROR" || status === "TIMED_OUT") && $("#mpPlayers")) $("#mpPlayers").innerHTML = '<span class="empty-state">Connection lost — reconnecting…</span>';
        return;
      }
      ch.track({ name, host:isHost });
      toast(mp.joined ? `Reconnected to server ${code}.` : isHost ? `Server ${code} created — share the code!` : `Joined server ${code}!`);
      if (mp.joined) mp.hadOpp = false;                   // after a reconnect the next roster update sends the last move again
      mp.joined = true;
      renderRoomUI();
    });
  renderMultiPage();
}
function startMpGame(game) {
  if (!mp.host) return;
  mp.game = game; mpRound = 1; mpMine = 0; mpOpp = 0; mpPicks = {};
  mp.match = String(Date.now()); mp.last = null;
  mpUpdateRow({ status:"playing" });
  sendRaw("start", { game, match: mp.match });
  renderMpGame();
}
function endMpGame() {
  mp.game = null; mpPicks = {}; mp.match = ""; mp.last = null;
  mpUpdateRow({ status:"lobby" });
  $("#mpHostControls")?.classList.remove("hidden");
  $("#mpWaiting")?.classList.remove("hidden");
  if ($("#mpStage")) $("#mpStage").innerHTML = "";
  renderRoomUI();
}
function handleMpMsg(m) {
  switch (m.type) {
    case "start":
      if (m.match && m.match === mp.match && mp.game === m.game) break;   // v11: the host repeating which match is on — we are already in it
      mp.game = m.game; mp.match = m.match || ""; mp.last = null; mpRound = 1; mpMine = 0; mpOpp = 0; mpPicks = {};
      renderMpGame(); break;
    case "end": if (mp.game) endMpGame(); break;
    case "leave": toast(`${m.name || "Your opponent"} left the server.`); mpTeardown(false); break;
    case "ttt": mpTTTRemote(m.i); break;
    case "rps": mpPicks[m.host ? "host" : "guest"] = m.pick; mpRPSResolve(); break;
    case "go": mpGoAt = performance.now(); mpReactionShowGo(); break;
    case "ms": mpPicks[m.host ? "host" : "guest"] = m.ms; mpReactionResolve(); break;
    case "atk": mpPicks.atk = m; mpBLResolve(); break;
    case "dive": mpPicks.dive = m; mpBLResolve(); break;
    case "chm": mpChessRemote(m); break;
    case "chr": if (mpCh && !mpCh.over && mp.game === "chess") mpChessEnd(mpCh.my, "resignation"); break;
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
/* v11: the open servers, judged by the database's own clock (function open_rooms in supabase-setup.sql): a server is open
   while its host has touched it in the last 45 seconds. A project that still has the older setup has no such function; then the
   old rule is used (every row from the last two hours), so the site keeps working until the setup file is run again. */
let mpOldSetup = false;
async function openRooms() {
  if (!mpOldSetup) {
    const { data, error } = await sb.rpc("open_rooms");
    if (!error) return { rows: data || [] };
    if (error.code !== "PGRST202" && !/open_rooms/.test(error.message || "")) return { rows: [], error };
    mpOldSetup = true;
  }
  const { data, error } = await sb.from("rooms").select("*").order("created_at", { ascending:false }).limit(20);
  return { rows: (data || []).filter(r => Date.now() - new Date(r.created_at).getTime() < 2 * 3600 * 1000), error };
}
async function refreshServerList() {
  const box = $("#serverList");
  if (!box || !sb || mp.code) return;
  const { rows: fresh, error } = await openRooms();
  if (mp.code) return;
  if (error) { // v9: tell a connection problem apart from a missing table
    const down = onlineErr(error) !== String(error.message || "");
    box.innerHTML = `<div class="server-empty">${!down ? "The server list is not set up on this site yet. Site owner: run supabase-setup.sql (Settings → Online features explains it)."
      : netLooksFine() ? "Can't reach the online server. Your internet looks fine, so the site's server is asleep or gone. Site owner: Settings → Check online features says what to do."
      : "Can't reach the online server — check your internet connection, then press Refresh."}</div>`;
    return;
  }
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
  if (mp.game === "chess") return mpChessInit(stage);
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

/* ----- MP game: Chess (v11) — the full-rules board of the Chess Arena, played by the two people in the room ----- */
let mpCh = null;
function mpChessInit(stage) {
  if (mpCh && mpCh.widget) mpCh.widget.destroy();
  const my = mp.host ? "w" : "b";
  mpCh = { st: chessStartState(), my, last: null, over: "", msg: "", keys: {}, n: 0, widget: null };
  mpCh.keys[chPosKey(mpCh.st)] = 1;
  stage.innerHTML = mpFrame(`♞ Chess Duel — you play <b>${my === "w" ? "White" : "Black"}</b>`, `
    <div class="chess-board-wrap mp-chess" id="mpChessWrap"></div>
    <div class="game-controls"><button class="btn" id="mpChResign" type="button">Resign 🏳</button><button class="btn btn-primary hidden" id="mpEndBtn" type="button">Back to lobby ↩</button></div>`);
  mpCh.widget = chessBoardWidget($("#mpChessWrap"), {
    id: "mpChBoard",
    st: () => mpCh.st, orient: () => my, canMove: () => !mpCh.over && mpCh.st.turn === my,
    marks: () => ({ last: mpCh.last }),
    onMove: (m) => { sendRaw("chm", { n: mpCh.n + 1, mv: chMoveStr(m) }); mpChessApply(m); }
  });
  mpCh.widget.render(); mpChessStatus();
  $("#mpChResign").addEventListener("click", () => { if (mpCh.over) return; sendRaw("chr"); mpChessEnd(chOpp(my), "resignation"); });
  $("#mpEndBtn").addEventListener("click", () => { if (mp.host) { sendRaw("end"); endMpGame(); } });
}
function mpChessApply(m) {
  Sound.play(m.captured ? 300 : 520, .06);
  mpCh.st = chMake(mpCh.st, m); mpCh.last = { from: m.from, to: m.to }; mpCh.n++;
  const key = chPosKey(mpCh.st);
  mpCh.keys[key] = (mpCh.keys[key] || 0) + 1;
  const check = chInCheck(mpCh.st, mpCh.st.turn);
  if (!chLegal(mpCh.st).length) return mpChessEnd(check ? chOpp(mpCh.st.turn) : null, check ? "checkmate" : "stalemate");
  if (chInsufficient(mpCh.st)) return mpChessEnd(null, "not enough pieces left to give mate");
  if (mpCh.keys[key] >= 3) return mpChessEnd(null, "the same position three times");
  if (mpCh.st.half >= 100) return mpChessEnd(null, "fifty moves without a capture or a pawn move");
  mpCh.widget.render(m.to); mpChessStatus();
}
function mpChessRemote(msg) {
  if (!mpCh || mpCh.over || mp.game !== "chess") return;
  if (msg.n !== mpCh.n + 1 || mpCh.st.turn === mpCh.my) return;   // a repeat of a move that is already on the board
  const m = chFindMove(mpCh.st, String(msg.mv || ""));
  if (!m) return;                                                  // not a legal move in this position: ignored
  mpCh.widget.clear(); mpChessApply(m);
}
function mpChessEnd(winner, why) {       // winner: "w", "b" or null for a draw
  if (!mpCh || mpCh.over) return;
  const me = winner === mpCh.my, draw = winner === null, opp = mp.oppName || "your opponent";
  mpCh.over = why;
  mpCh.msg = draw ? `🤝 Draw — ${why}.` : me ? `🏆 You win by ${why}!` : `💀 ${escapeHTML(opp)} wins by ${why}.`;
  me ? Sound.win() : draw ? Sound.play(440, .15) : Sound.lose();
  recordScore("chess", draw ? 60 : me ? 200 : 0, draw ? `Online draw vs ${opp}` : me ? `Online win vs ${opp}` : `Online loss vs ${opp}`);
  mpCh.widget.clear(); mpCh.widget.render(); mpChessStatus();
  $("#mpChResign")?.classList.add("hidden");
  if (mp.host) $("#mpEndBtn")?.classList.remove("hidden");
}
function mpChessStatus() {
  const el = $("#mpStatus");
  if (!el || !mpCh) return;
  el.innerHTML = mpCh.over ? mpCh.msg
    : (mpCh.st.turn === mpCh.my ? "Your move" : `Waiting for ${escapeHTML(mp.oppName || "your opponent")}…`) + (chInCheck(mpCh.st, mpCh.st.turn) ? " — check!" : "");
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
  if (name === "admin") { renderAdmin(); renderAdminSelf(); renderLiveUsers(); renderGlobalPlayers(); adminTimer = setInterval(() => { if (currentPage === "admin") renderLiveUsers(); }, 8000); }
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
let lbCache = { at: 0, data: null, busy: false, fail: false };
function paintLeaderboard() {
  const reg = read("sgAccounts", {}), data = lbCache.data;
  let rows = [
    { name:"NovaPlayer", score:1260, status:"TOP PLAYER" },
    { name:"PixelFox",   score:1010, status:"ON A STREAK" },
    { name:"NeonWolf",   score:875,  status:"RISING STAR" },
    { name:"ByteKnight", score:740,  status:"PLAYER" }
  ];
  const online = !!(data && data.length);
  if (online) rows = data.map(d => ({ uid: d.user_id, name: d.name || "Player", score: d.total_best || 0, status: `${(d.coins || 0).toLocaleString()} SI` }));
  const me = activeUser();
  const mine = online && sessionUser ? rows.find(r => r.uid === sessionUser.id) : null;
  if (mine) Object.assign(mine, { me: true, name: me.name, score: Math.max(mine.score, overallBest()), vip: reg[me.id]?.vip }); // v9: no duplicate "YOU" row
  else if (me && overallBest() > 0) rows.push({ name: me.name, score: overallBest(), me: true, vip: reg[me.id]?.vip, status: "YOU" });
  rows.sort((a, b) => b.score - a.score);
  $("#lbSub").textContent = online ? (lbCache.fail ? "Global leaderboard — the online server did not answer just now, so these are the standings from a moment ago." : "LIVE global leaderboard — every signed-in player's best score.")
    : !sb ? "Example players — the live board needs the online server."
    : lbCache.fail ? "Example players — the online server did not answer, so the live board cannot be shown right now."
    : lbCache.at ? "Example players — the live board shows up once the first signed-in player finishes a game."
    : "Example players — asking the online server for the live board…";
  $("#lbNote").textContent = online ? (sessionUser ? "Your scores upload automatically when you finish a game." : "Sign in to put your own score on the board.") : "Named entries are examples.";
  $("#leaderRows").innerHTML = rows.map((p, i) =>
    `<tr class="${p.me ? "me-row" : ""}">
      <td class="rank-tag">#${i + 1}</td>
      <td><div class="player-cell"><span class="mini-avatar">${p.me ? miniAvatarHTML() : escapeHTML(p.name.charAt(0).toUpperCase())}</span><strong>${escapeHTML(p.name)}</strong>${p.vip ? ' <span class="owned-pill">VIP</span>' : ""}</div></td>
      <td><strong>${p.score.toLocaleString()}</strong></td>
      <td>${p.me ? '<span class="status-pill">YOU</span>' : escapeHTML(p.status || "")}</td>
    </tr>`).join("");
}
async function renderLeaderboard() {
  paintLeaderboard();                      // v11: the table is drawn at once from what is known; live rows follow when they arrive
  // v11: guests see the live board too (the database lets anyone read it). The server is asked only while the board is on
  // screen, one request at a time, at most every 20 s (5 s after a failure) - not on every redraw of the site.
  if (!sb || currentPage !== "leaderboard" || lbCache.busy || Date.now() - lbCache.at < (lbCache.fail ? 5000 : 20000)) return;
  lbCache.busy = true;
  let data = null, fail = false;
  try {
    const res = await sb.from("scores").select("user_id,name,total_best,coins").order("total_best", { ascending: false }).limit(12);
    if (res.error) fail = true; else data = res.data;
  } catch { fail = true; }
  lbCache = { at: Date.now(), data: fail ? lbCache.data : data, busy: false, fail };       // a refresh that fails does not wipe the real standings off the page
  paintLeaderboard();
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
function saveSettings() {
  const changed = Object.keys(settings).filter((k) => JSON.stringify(settings[k]) !== JSON.stringify(settingsSeen[k]));
  settingsSeen = JSON.parse(JSON.stringify(settings));
  write("sgSettings", settings); applySettings(); cloudMark(changed);
}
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

/* ---------- Chess in 3D (v11) ----------
   A second way to look at the same board. The flat board stays in the page (the keyboard, screen readers and the test
   scripts use it); the 3D picture is drawn from the same position on a WebGL canvas that takes its place on screen.
   Nothing is loaded from outside: the pieces are turned from the short outline lists below.
   The lighting is worked out for every pixel of every frame:
     - a warm lamp that follows the pointer or finger, and circles slowly on its own when nobody points;
     - a glow in the accent colour over the piece that is picked up, and a red one over a king in check;
     - a shine on the pieces and the board, and under every piece a shadow that moves with the lamp. */
const CH3D_PROFILE = {      // outline of each piece from the foot to the top: [radius, height] pairs, spun round the axis
  p: [[0,0],[.30,0],[.32,.04],[.30,.09],[.21,.13],[.15,.22],[.115,.36],[.10,.45],[.175,.48],[.175,.51],[.10,.54],[.145,.59],[.175,.66],[.15,.74],[.085,.80],[0,.82]],
  r: [[0,0],[.34,0],[.36,.04],[.34,.09],[.25,.13],[.215,.24],[.20,.52],[.22,.60],[.285,.64],[.285,.82],[.215,.82],[.215,.73],[0,.73]],
  n: [[0,0],[.34,0],[.36,.04],[.34,.09],[.26,.13],[.22,.20],[.24,.25],[0,.27]],
  b: [[0,0],[.33,0],[.35,.04],[.33,.09],[.23,.13],[.165,.25],[.12,.52],[.10,.62],[.19,.65],[.19,.68],[.11,.71],[.15,.78],[.175,.86],[.145,.95],[.075,1.03],[.045,1.05],[.07,1.08],[.045,1.115],[0,1.13]],
  q: [[0,0],[.36,0],[.38,.04],[.36,.09],[.26,.13],[.185,.27],[.13,.62],[.11,.76],[.21,.79],[.21,.82],[.13,.85],[.16,.94],[.245,1.07],[.20,1.09],[.12,1.05],[.085,1.11],[.105,1.17],[.07,1.22],[0,1.25]],
  k: [[0,0],[.37,0],[.39,.04],[.37,.09],[.27,.13],[.195,.28],[.14,.66],[.12,.82],[.22,.85],[.22,.88],[.14,.91],[.17,1.00],[.245,1.12],[.20,1.16],[.08,1.18],[0,1.18]]
};
const CH3D_HEIGHT = { p: .82, r: .82, n: 1.0, b: 1.13, q: 1.25, k: 1.42 };
const CH3D_RADIUS = (() => {            // how wide each piece is at every height (steps of 2 cm): the widest point of its outline there
  const out = {};
  for (const t of Object.keys(CH3D_PROFILE)) {
    const P = CH3D_PROFILE[t], n = Math.ceil(CH3D_HEIGHT[t] / .02) + 2, r = new Float32Array(n);
    for (let i = 0; i < P.length - 1; i++) {
      const [r0, y0] = P[i], [r1, y1] = P[i + 1], lo = Math.min(y0, y1), hi = Math.max(y0, y1);
      for (let k = Math.max(0, Math.floor(lo / .02)); k <= Math.min(n - 1, Math.ceil(hi / .02)); k++) {
        const f = hi - lo < 1e-6 ? -1 : Math.max(0, Math.min(1, (k * .02 - y0) / (y1 - y0)));
        r[k] = Math.max(r[k], f < 0 ? Math.max(r0, r1) : r0 + (r1 - r0) * f);
      }
    }
    if (t === "n") for (let k = Math.floor(.25 / .02); k < n; k++) r[k] = Math.max(r[k], k * .02 < .88 ? .27 : .15);      // the knight's head
    if (t === "k") for (let k = Math.floor(1.18 / .02); k < n; k++) r[k] = Math.max(r[k], .1);                           // the king's cross
    out[t] = r;
  }
  return out;
})();
const chess3dLive = new Set();          // the 3D pictures that exist right now (each one holds a WebGL context, and browsers allow only a few)
function chess3dMeshes() {
  // every mesh is a flat list: x,y,z, nx,ny,nz for each corner of each triangle
  const lathe = (pts, segs) => {
    const out = [], n = pts.length;
    const nor = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dr, dy) || 1;
      return [dy / len, -dr / len];
    });
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < segs; s++) {
      const a0 = s / segs * 6.28318531, a1 = (s + 1) / segs * 6.28318531;
      const v = (j, a) => [pts[j][0] * Math.cos(a), pts[j][1], pts[j][0] * Math.sin(a), nor[j][0] * Math.cos(a), nor[j][1], nor[j][0] * Math.sin(a)];
      const A = v(i, a0), B = v(i + 1, a0), C = v(i + 1, a1), D = v(i, a1);
      if (pts[i + 1][0] > 0) out.push(...A, ...B, ...C);             // a ring that starts or ends on the axis is a fan of single triangles
      if (pts[i][0] > 0) out.push(...A, ...C, ...D);
    }
    return out;
  };
  const box = (x0, y0, z0, x1, y1, z1) => {
    const out = [], q = (n, a, b, c, d) => { for (const p of [a, b, c, a, c, d]) out.push(...p, ...n); };
    q([0, 1, 0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]); q([0, -1, 0], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    q([1, 0, 0], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]); q([-1, 0, 0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    q([0, 0, 1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); q([0, 0, -1], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]);
    return out;
  };
  // the knight's head: a side view (z = towards the nose, y = up) cut out of a slab; the cheeks swell towards the middle and the
  // corners are rounded off by the way the surface is lit (each corner point carries its own "which way do I face" arrow)
  const head = () => {
    const P = [[-.21,.25],[.21,.25],[.235,.40],[.13,.52],[.33,.50],[.40,.585],[.37,.69],[.20,.84],[.13,.94],[.085,1.03],[.015,.93],[-.11,.84],[-.215,.66],[-.25,.44]];
    const n = P.length, cz = .02, cy = .60, T = .14, t = .075, out = [];
    const N2 = P.map((p, i) => {                                         // the outward direction of the outline at each of its points
      const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; let dz = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dz, dy) || 1;
      return [dy / l, -dz / l];                                         // [towards z, towards y]
    });
    const inner = P.map(([z, y]) => [cz + (z - cz) * .6, cy + (y - cy) * .6]);
    const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
    const push = (...vs) => { for (const v of vs) out.push(...v); };
    for (const s of [1, -1]) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const rim = (k) => [s * t, P[k][1], P[k][0], ...unit(s * .6, N2[k][1] * .8, N2[k][0] * .8)];
      const mid = (k) => [s * T, inner[k][1], inner[k][0], ...unit(s, N2[k][1] * .22, N2[k][0] * .22)];
      push(rim(i), rim(j), mid(j)); push(rim(i), mid(j), mid(i));          // the swelling cheek
      push(mid(i), mid(j), [s * T, cy, cz, s, 0, 0]);                      // its flat middle
      if (s === 1) {                                                      // the narrow band round the outside
        const other = (k) => [-t, P[k][1], P[k][0], ...unit(-.6, N2[k][1] * .8, N2[k][0] * .8)];
        push(rim(i), rim(j), other(j)); push(rim(i), other(j), other(i));
      }
    }
    return out;
  };
  const flat = (pts) => { const out = []; for (const p of pts) out.push(p[0], 0, p[1], 0, 1, 0); return out; };
  const ring = (r0, r1, segs = 32) => {
    const pts = [];
    for (let s = 0; s < segs; s++) {
      const a = s / segs * 6.28318531, b = (s + 1) / segs * 6.28318531, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      pts.push([r0 * ca, r0 * sa], [r1 * ca, r1 * sa], [r1 * cb, r1 * sb], [r0 * ca, r0 * sa], [r1 * cb, r1 * sb], [r0 * cb, r0 * sb]);
    }
    return flat(pts);
  };
  const sq = (h) => flat([[-h, -h], [-h, h], [h, h], [-h, -h], [h, h], [h, -h]]);
  const frameSq = (() => { const o = .5, i = .43; return flat([[-o,-o],[-o,-i],[o,-i],[-o,-o],[o,-i],[o,-o], [-o,i],[-o,o],[o,o],[-o,i],[o,o],[o,i], [-o,-i],[-o,i],[-i,i],[-o,-i],[-i,i],[-i,-i], [i,-i],[i,i],[o,i],[i,-i],[o,i],[o,-i]]); })();
  const M = {}, extra = { n: head(), k: box(-.035, 1.18, -.035, .035, 1.42, .035).concat(box(-.105, 1.275, -.035, .105, 1.345, .035)) };
  for (const t of Object.keys(CH3D_PROFILE)) {
    M[t] = lathe(CH3D_PROFILE[t], 22).concat(extra[t] || []);
    M[t + "s"] = lathe(CH3D_PROFILE[t], 9).concat(extra[t] || []);      // a rougher copy: nobody counts the corners of a shadow
  }
  M.top = sq(4); M.cell = sq(.5); M.dot = ring(0, .15); M.ring = ring(.36, .46); M.cursor = frameSq;
  M.frame = box(-4.32, -.34, -4.32, 4.32, -.012, 4.32);
  for (const k of Object.keys(M)) M[k] = new Float32Array(M[k]);
  return M;
}
function chess3d(wrap, after, pick, lost) {
  for (const v of chess3dLive) if (!v.canvas.isConnected) v.destroy();      // boards that have left the page give their context back first
  const holder = document.createElement("div"), cv = document.createElement("canvas"), lab = document.createElement("canvas");
  holder.className = "chess-3d-box"; cv.className = "chess-3d"; lab.className = "chess-3d-labels";
  cv.setAttribute("aria-hidden", "true"); lab.setAttribute("aria-hidden", "true");
  let gl = null;
  try { gl = cv.getContext("webgl", { antialias: true, alpha: true, stencil: true }); } catch {}
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec3 aP,aN;uniform mat4 uVP,uM;varying vec3 vW,vN;void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=mat3(uM)*aN;gl_Position=uVP*w;}"));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision mediump float;varying vec3 vW,vN;
uniform vec3 uEye,uA,uB,uLp[3],uLc[3];uniform float uBoard,uShine,uSpec,uRim,uFlat,uAlpha;
void main(){
  vec3 base=uA;
  if(uBoard>.5){vec2 c=floor(vW.xz+4.);base=mod(c.x+c.y,2.)<.5?uA:uB;}
  if(uFlat>.5){gl_FragColor=vec4(base,uAlpha);return;}
  vec3 n=normalize(vN),v=normalize(uEye-vW);
  vec3 room=normalize(vec3(-.5,.8,.35));float rd=max(dot(n,room),0.);
  vec3 col=base*mix(vec3(.20,.19,.25),vec3(.48,.49,.56),n.y*.5+.5)+base*vec3(.40,.43,.54)*rd;
  if(rd>0.)col+=vec3(.42,.48,.62)*uSpec*pow(max(dot(n,normalize(room+v)),0.),uShine);
  for(int i=0;i<3;i++){
    vec3 d=uLp[i]-vW;float q=dot(d,d);vec3 l=d*inversesqrt(q);float df=max(dot(n,l),0.);
    float sp=df>0.?pow(max(dot(n,normalize(l+v)),0.),uShine):0.;
    col+=(base*df+vec3(sp*uSpec))*uLc[i]/(1.+.06*q);
  }
  col+=base*pow(1.-max(dot(n,v),0.),3.)*uRim;
  gl_FragColor=vec4(1.-exp(-col*1.6),uAlpha);
}`));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { try { gl.getExtension("WEBGL_lose_context")?.loseContext(); } catch {} return null; }
  gl.useProgram(prog);
  const U = {};
  for (const n of ["uVP", "uM", "uEye", "uA", "uB", "uLp[0]", "uLc[0]", "uBoard", "uShine", "uSpec", "uRim", "uFlat", "uAlpha"]) U[n] = gl.getUniformLocation(prog, n);
  const aP = gl.getAttribLocation(prog, "aP"), aN = gl.getAttribLocation(prog, "aN");
  const meshes = chess3dMeshes(), buf = {};
  for (const k of Object.keys(meshes)) { buf[k] = { b: gl.createBuffer(), n: meshes[k].length / 6 }; gl.bindBuffer(gl.ARRAY_BUFFER, buf[k].b); gl.bufferData(gl.ARRAY_BUFFER, meshes[k], gl.STATIC_DRAW); }
  gl.enableVertexAttribArray(aP); gl.enableVertexAttribArray(aN);
  holder.append(cv, lab); after.after(holder);
  const pen = lab.getContext("2d");

  // ---- small matrix kit (column-major, as WebGL wants it) ----
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const trs = (x, y, z, ry = 0, s = 1) => { const c = Math.cos(ry) * s, n = Math.sin(ry) * s; return new Float32Array([c, 0, -n, 0, 0, s, 0, 0, n, 0, c, 0, x, y, z, 1]); };
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const sqX = (s) => (s % 8) - 3.5, sqZ = (s) => Math.floor(s / 8) - 3.5;
  const proj = (x, y, z) => { const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; return [(VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w, (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w, w]; };

  // ---- what is shown ----
  let state = null, actors = [], first = true, alive = true, rafId = 0, timerId = 0, dirty = true, frames = 0, lastT = 0;
  let scale = 1, eager = false, labKey = "";                 // scale: the picture is drawn smaller (and stretched) on a device that cannot keep up
  const pace = { sum: 0, n: 0, stage: 0, before: 0, slow: false };
  const cam = { base: 0, baseTo: 0, off: 0, pitch: .92, dist: 14, sy: 0, fov: .62 };   // base: the side the player sits on; off: how far the board was turned by hand
  let eye = [0, 0, 1], F = [0, 0, -1], R = [1, 0, 0], Up = [0, 1, 0], VP = null, asp = 1;
  const lamp = { x: 2, z: 2, h: 4.4, tx: 2, tz: 2, at: -1e9 };
  const KEY = [];                         // the corners that must stay inside the picture: the frame, and the heads of the tallest pieces
  for (const x of [-1, 1]) for (const z of [-1, 1]) KEY.push([x * 4.32, 0, z * 4.32], [x * 4.32, -.34, z * 4.32], [x * 3.85, 1.46, z * 3.85]);

  function camera() {
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), yaw = cam.base + cam.off;
    eye = [cam.dist * Math.sin(yaw) * cp, cam.dist * sp, cam.dist * Math.cos(yaw) * cp];
    const fl = Math.hypot(...eye); F = eye.map((v) => -v / fl);
    R = [-F[2], 0, F[0]]; const rl = Math.hypot(R[0], R[2]); R = [R[0] / rl, 0, R[2] / rl];
    Up = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
    const V = new Float32Array([R[0], Up[0], -F[0], 0, R[1], Up[1], -F[1], 0, R[2], Up[2], -F[2], 0,
      -(R[0] * eye[0] + R[1] * eye[1] + R[2] * eye[2]), -(Up[0] * eye[0] + Up[1] * eye[1] + Up[2] * eye[2]), F[0] * eye[0] + F[1] * eye[1] + F[2] * eye[2], 1]);
    const t = 1 / Math.tan(cam.fov / 2), n = 2, f = 90, P = new Float32Array(16);
    P[0] = t / asp; P[5] = t; P[9] = -cam.sy; P[10] = (f + n) / (n - f); P[11] = -1; P[14] = 2 * f * n / (n - f);
    VP = mul(P, V);
  }
  // the camera steps back or forward, and the picture slides up or down, until the whole board just fills the canvas
  function fit() {
    for (let i = 0; i < 3; i++) {
      camera();
      let xm = 0, y0 = 1e9, y1 = -1e9;
      for (const k of KEY) { const p = proj(k[0], k[1], k[2]); xm = Math.max(xm, Math.abs(p[0])); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      cam.sy -= (y0 + y1) / 2;
      cam.dist = Math.max(9, Math.min(70, cam.dist * Math.max(xm, (y1 - y0) / 2) / .97));
    }
    camera();
  }
  function resize() {
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.max(2, Math.round(w * dpr * scale)), H = Math.max(2, Math.round(h * dpr * scale));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; dirty = true; }
    asp = w / h;
    return true;
  }
  // pieces are "actors" that glide from where they are drawn to where the position says they stand
  function cast(b) {
    const want = []; for (let i = 0; i < 64; i++) if (b[i]) want.push(i);
    const free = actors.filter((a) => !a.dying), next = actors.filter((a) => a.dying), open = [];
    for (const s of want) { const i = free.findIndex((a) => a.sq === s && a.code === b[s]); if (i >= 0) next.push(free.splice(i, 1)[0]); else open.push(s); }
    for (const s of open) {
      let best = -1, bd = 1e9;
      free.forEach((a, i) => { if (a.code !== b[s]) return; const d = Math.hypot(a.x - sqX(s), a.z - sqZ(s)); if (d < bd) { bd = d; best = i; } });
      if (best >= 0) { const a = free.splice(best, 1)[0]; Object.assign(a, { sq: s, fx: a.x, fz: a.z, t: 0, len: bd }); next.push(a); }
      else next.push({ code: b[s], sq: s, x: sqX(s), z: sqZ(s), y: 0, lift: 0, fx: sqX(s), fz: sqZ(s), t: 1, len: 0, born: first ? 1 : 0, alpha: 1 });
    }
    for (const a of free) { a.dying = true; next.push(a); }           // a captured piece fades away
    actors = next;
    if (first || settings.motion === false) {
      actors = actors.filter((a) => !a.dying);
      for (const a of actors) { a.t = 1; a.born = 1; a.x = sqX(a.sq); a.z = sqZ(a.sq); a.y = 0; }
    }
    first = false;
  }
  function update(s) {
    const turned = state && state.orient !== s.orient;
    state = s; cast(s.b);
    cam.baseTo = s.orient === "w" ? 0 : Math.PI;
    if (!turned || settings.motion === false) cam.base = cam.baseTo;      // "Flip board" swings the camera round; everything else leaves it alone
    dirty = true; kick();
  }
  function draw(mesh, M, o) {
    const m = buf[mesh];
    gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
    gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 24, 12);
    gl.uniformMatrix4fv(U.uM, false, M);
    gl.uniform3fv(U.uA, o.a); gl.uniform3fv(U.uB, o.b || o.a);
    gl.uniform1f(U.uBoard, o.board ? 1 : 0); gl.uniform1f(U.uFlat, o.flat ? 1 : 0); gl.uniform1f(U.uAlpha, o.alpha === undefined ? 1 : o.alpha);
    gl.uniform1f(U.uShine, o.shine || 30); gl.uniform1f(U.uSpec, o.spec || 0); gl.uniform1f(U.uRim, o.rim || 0);
    gl.drawArrays(gl.TRIANGLES, 0, m.n);
  }
  // a knight is turned so that its head is seen from the side, the way it is drawn in every chess book
  const model = (a) => trs(a.x, a.y + a.lift, a.z, (chColor(a.code) === "w" ? Math.PI : 0) + (chType(a.code) === "n" ? 1.5708 : 0), .2 + .8 * a.born);
  function labels() {                     // a–h and 1–8 on the rim of the board, written on a see-through sheet over the picture
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const key = [w, h, dpr, cam.base + cam.off, cam.pitch, cam.dist, cam.sy].map((v) => Math.round(v * 1000)).join(",");
    if (key === labKey) return;
    labKey = key;
    if (lab.width !== Math.round(w * dpr) || lab.height !== Math.round(h * dpr)) { lab.width = Math.round(w * dpr); lab.height = Math.round(h * dpr); }
    pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.clearRect(0, 0, w, h);
    pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillStyle = "rgba(255,244,225,.72)";
    const t = 1 / Math.tan(cam.fov / 2);
    const put = (txt, x, z) => { const p = proj(x, -.012, z), px = Math.max(7, Math.min(15, .27 * t / p[2] * h / 2)); pen.font = `800 ${px.toFixed(1)}px system-ui,sans-serif`; pen.fillText(txt, (p[0] * .5 + .5) * w, (.5 - p[1] * .5) * h); };
    const hx = eye[0] / Math.hypot(eye[0], eye[2]), hz = eye[2] / Math.hypot(eye[0], eye[2]);
    for (const side of [-1, 1]) {         // only on the edges that face the viewer: the far ones are behind the pieces
      const az = Math.max(0, Math.min(1, (side * hz + .25) * 4)), ax = Math.max(0, Math.min(1, (side * hx + .25) * 4));
      for (let i = 0; i < 8; i++) {
        if (az > 0) { pen.globalAlpha = az; put("abcdefgh"[i], i - 3.5, side * 4.16); }
        if (ax > 0) { pen.globalAlpha = ax; put(String(8 - i), side * 4.16, i - 3.5); }
      }
    }
    pen.globalAlpha = 1;
  }
  function frame(now) {
    rafId = 0;
    if (!alive) return;
    if (!cv.isConnected) return destroy();                            // the board was taken off the page
    const gap = now - lastT, dt = Math.min(.05, gap / 1000 || .016); lastT = now;
    if (document.visibilityState === "hidden" || !state) return;
    if (!resize()) { if (!window.ResizeObserver) kick(500); return; }  // not on screen: the size watcher below starts the drawing again
    const motion = settings.motion !== false;
    // A device that cannot keep up gets a smaller picture. It is measured by the time from one frame to the next while something moves.
    // If a smaller picture is no faster (the pixels were not what held it up), the full-size picture comes back.
    if (eager && gap < 1000) { pace.sum += gap; pace.n++; }
    if (pace.n >= 24) {
      const avg = pace.sum / pace.n; pace.sum = pace.n = 0; pace.slow = avg > 45;
      if (pace.stage === 0) { if (avg > 45) { pace.before = avg; pace.stage = 1; scale = .7; } }
      else if (pace.stage === 1) { if (avg > pace.before * .8) { scale = 1; pace.stage = 3; } else if (avg > 45) { pace.before = avg; pace.stage = 2; scale = .5; } else pace.stage = 3; }
      else if (pace.stage === 2) { if (avg > pace.before * .8) scale = .7; pace.stage = 3; }
      resize();
    }
    // the lamp: over the spot that is pointed at, otherwise a slow circle
    const idle = now - lamp.at > 2600;
    if (idle && motion) { const a = now / 3200; lamp.tx = Math.sin(a) * 3.4; lamp.tz = Math.cos(a) * 3.4; }
    const k = 1 - Math.exp(-dt * 7), lx = lamp.x, lz = lamp.z;
    lamp.x += (lamp.tx - lamp.x) * k; lamp.z += (lamp.tz - lamp.z) * k;
    const lampMoves = Math.abs(lamp.x - lx) + Math.abs(lamp.z - lz) > .0005;
    let moving = false;
    if (Math.abs(cam.baseTo - cam.base) > .001) { cam.base += (cam.baseTo - cam.base) * (1 - Math.exp(-dt * 6)); moving = true; } else cam.base = cam.baseTo;
    for (const a of actors) {
      if (a.t < 1) { a.t = Math.min(1, a.t + dt / (.2 + .035 * a.len)); moving = true; }
      const e = a.t * a.t * (3 - 2 * a.t);
      a.x = a.fx + (sqX(a.sq) - a.fx) * e; a.z = a.fz + (sqZ(a.sq) - a.fz) * e;
      a.y = Math.sin(Math.PI * a.t) * (chType(a.code) === "n" ? .55 : .14) * Math.min(1, a.len);
      const up = !a.dying && a.sq === state.selected ? .2 : 0;        // the piece in the hand floats a little above the board
      if (Math.abs(up - a.lift) > .002 && motion) { a.lift += (up - a.lift) * (1 - Math.exp(-dt * 16)); moving = true; } else a.lift = up;
      if (a.born < 1) { a.born = Math.min(1, a.born + dt * 5); moving = true; }
      if (a.dying) { a.alpha -= dt * 4.5; moving = true; }
    }
    actors = actors.filter((a) => !a.dying || a.alpha > 0);
    const glow = state.selected >= 0 || state.check >= 0;              // these two lights breathe
    if (!moving && !lampMoves && !dirty && !(glow && motion)) { eager = false; if (motion) kick(idle ? 40 : 0); return; }
    dirty = false; frames++;
    fit(); labels();
    const theme = CHESS_BOARDS[has(CHESS_BOARDS, settings.board) ? settings.board : "classic"], accent = rgb((ACCENTS[settings.accent] || ACCENTS.purple)[0]);
    const pulse = motion ? .78 + .22 * Math.sin(now / 260) : 1;
    const Lp = new Float32Array([lamp.x, lamp.h, lamp.z, 0, 9, 0, 0, 9, 0]), Lc = new Float32Array([2.5, 2.25, 1.9, 0, 0, 0, 0, 0, 0]);
    const sel = state.selected >= 0 ? actors.find((a) => a.sq === state.selected && !a.dying) : null;
    if (sel) { Lp.set([sel.x, 1.5, sel.z + .01], 3); Lc.set(accent.map((c) => c * 2.6 * pulse), 3); }
    if (state.check >= 0) { Lp.set([sqX(state.check), 1.7, sqZ(state.check)], 6); Lc.set([2.6 * pulse, .25, .2], 6); }
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uEye, eye); gl.uniform3fv(U["uLp[0]"], Lp); gl.uniform3fv(U["uLc[0]"], Lc);
    const I = trs(0, 0, 0);
    draw("frame", I, { a: [.19, .13, .095], shine: 24, spec: .25 });
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);       // remember where the playing surface is
    draw("top", I, { a: rgb(theme.light), b: rgb(theme.dark), board: true, shine: 60, spec: .5 });
    // shadows: every piece flattened onto the board along the rays of the lamp; each pixel is darkened once
    gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2);
    const S = new Float32Array([lamp.h, 0, 0, 0, -lamp.x, 0, -lamp.z, -1, 0, 0, lamp.h, 0, 0, 0, 0, lamp.h]);
    for (const a of actors) draw(chType(a.code) + "s", mul(S, model(a)), { a: [0, 0, .02], flat: true, alpha: .36 * Math.max(0, a.alpha) });
    gl.disable(gl.STENCIL_TEST);
    // marks on the squares
    const mark = (s, mesh, col, alpha) => { if (s >= 0 && s < 64) draw(mesh, trs(sqX(s), .004, sqZ(s)), { a: col, flat: true, alpha }); };
    if (state.last) { mark(state.last.from, "cell", [.98, .86, .30], .42); mark(state.last.to, "cell", [.98, .86, .30], .42); }
    mark(state.selected, "cell", accent, .5); mark(state.check, "cell", [.95, .2, .2], .5 + .2 * pulse);
    mark(state.hintFrom, "cell", [.2, .85, .5], .55); mark(state.hintTo, "cell", [.2, .85, .5], .55); mark(state.wrong, "cell", [.95, .2, .2], .6);
    if (state.legal) for (const s in state.targets) mark(Number(s), state.targets[s] ? "ring" : "dot", state.targets[s] ? [.9, .25, .25] : [.08, .1, .16], state.targets[s] ? .8 : .5);
    mark(state.focus, "cursor", [1, 1, 1], .9);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true);
    // the pieces
    for (const a of actors) {
      const white = chColor(a.code) === "w";
      if (a.alpha >= 1) gl.disable(gl.BLEND); else gl.enable(gl.BLEND);
      draw(chType(a.code), model(a), white ? { a: [.95, .91, .82], shine: 46, spec: .55, rim: .25, alpha: Math.max(0, a.alpha) } : { a: [.17, .16, .20], shine: 64, spec: .95, rim: .55, alpha: Math.max(0, a.alpha) });
    }
    gl.disable(gl.BLEND);
    // what comes next: at full speed while something moves; the lamp's own slow circle needs only every other frame
    eager = moving || (lampMoves && !idle);
    if (eager) kick(); else if (motion) kick(pace.slow ? 90 : 33);
  }
  function kick(wait) {
    if (!alive || rafId) return;
    if (timerId) { if (wait) return; clearTimeout(timerId); timerId = 0; }
    if (wait) timerId = setTimeout(() => { timerId = 0; if (alive) rafId = requestAnimationFrame(frame); }, wait);
    else rafId = requestAnimationFrame(frame);
  }
  function unkick() { if (rafId) cancelAnimationFrame(rafId); if (timerId) clearTimeout(timerId); rafId = timerId = 0; }

  // ---- pointer: a tap picks a square, a drag turns the board, moving the pointer moves the lamp ----
  function ray(ev) {
    const r = cv.getBoundingClientRect(), nx = (ev.clientX - r.left) / r.width * 2 - 1, ny = 1 - (ev.clientY - r.top) / r.height * 2 - cam.sy, th = Math.tan(cam.fov / 2);
    const d = [0, 1, 2].map((i) => F[i] + R[i] * nx * th * asp + Up[i] * ny * th), l = Math.hypot(...d);
    return d.map((v) => v / l);
  }
  // the spot of the board under the pointer
  function spotAt(ev) { const d = ray(ev), tp = -eye[1] / d[1]; return { x: eye[0] + d[0] * tp, z: eye[2] + d[2] * tp, ok: tp > 0 }; }
  // Which square is meant? The line of sight through the pointer is followed through every piece: each piece is as wide, at
  // every height, as its outline (CH3D_RADIUS). The first piece it enters is the one that was clicked; if it enters none, it is
  // the square of the board under the pointer. (Worked out here in numbers rather than read back from the picture: that is exact
  // on every graphics chip and never makes the browser wait for it.)
  function squareAt(ev) {
    if (!state || !resize()) return -1;
    fit();
    const d = ray(ev); let best = -1, bt = 1e9;
    for (const a of actors) {
      if (a.dying) continue;
      const t = chType(a.code), s = .2 + .8 * a.born, by = a.y + a.lift, R = .42 * s;
      const ox = eye[0] - a.x, oz = eye[2] - a.z, A = d[0] * d[0] + d[2] * d[2], B = ox * d[0] + oz * d[2], D = B * B - A * (ox * ox + oz * oz - R * R);
      if (A < 1e-9 || D < 0) continue;                                    // the line of sight misses the upright tube round this piece
      const q = Math.sqrt(D), t0 = Math.max(0, (-B - q) / A), t1 = Math.min(bt, (-B + q) / A);
      for (let i = 0; i <= 28 && t0 < t1; i++) {
        const tt = t0 + (t1 - t0) * i / 28, h = (eye[1] + d[1] * tt - by) / s;
        if (h < 0 || h > CH3D_HEIGHT[t]) continue;
        if (Math.hypot(eye[0] + d[0] * tt - a.x, eye[2] + d[2] * tt - a.z) / s <= CH3D_RADIUS[t][Math.round(h / .02)]) { bt = tt; best = a.sq; break; }
      }
    }
    if (best < 0) { const h = spotAt(ev), c = Math.floor(h.x + 4), row = Math.floor(h.z + 4); if (h.ok && c >= 0 && c < 8 && row >= 0 && row < 8) best = row * 8 + c; }
    return best;
  }
  const aim = (ev) => { const h = spotAt(ev); if (h.ok) { lamp.tx = Math.max(-5, Math.min(5, h.x)); lamp.tz = Math.max(-5, Math.min(5, h.z)); lamp.at = performance.now(); kick(); } };
  let down = null;
  const onDown = (e) => { down = { x: e.clientX, y: e.clientY, off: cam.off, pitch: cam.pitch, drag: false, id: e.pointerId, mouse: e.pointerType === "mouse" }; aim(e); };
  const onMove = (e) => {
    if (down && e.pointerId === down.id) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.drag && Math.hypot(dx, dy) > 7) { down.drag = true; cv.classList.add("turning"); try { cv.setPointerCapture(e.pointerId); } catch {} }
      if (down.drag) {
        cam.off = down.off - dx * .008;
        if (down.mouse) cam.pitch = Math.max(.5, Math.min(1.35, down.pitch + dy * .006));
        dirty = true; kick(); return;
      }
    }
    aim(e);
  };
  const onUp = (e) => {
    if (!down || e.pointerId !== down.id) return;
    const wasDrag = down.drag; down = null; cv.classList.remove("turning");
    if (wasDrag) return;
    const s = squareAt(e);
    if (s >= 0) pick(s);
  };
  const onCancel = () => { down = null; cv.classList.remove("turning"); };
  const reset = () => { cam.off = 0; cam.pitch = .92; dirty = true; kick(); };      // back to the starting view
  const onLost = (e) => { e.preventDefault(); if (alive) { destroy(); if (lost) lost(); } };   // the browser took the 3D context away
  cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointermove", onMove); cv.addEventListener("pointerup", onUp);
  cv.addEventListener("pointercancel", onCancel); cv.addEventListener("webglcontextlost", onLost);
  const ro = window.ResizeObserver ? new ResizeObserver(() => { dirty = true; kick(); }) : null;
  if (ro) ro.observe(cv);
  const onShow = () => { dirty = true; kick(); };
  document.addEventListener("visibilitychange", onShow);

  function destroy() {
    if (!alive) return;
    alive = false; unkick(); chess3dLive.delete(api);
    if (ro) ro.disconnect();
    document.removeEventListener("visibilitychange", onShow);
    try { gl.getExtension("WEBGL_lose_context")?.loseContext(); } catch {}
    holder.remove();
  }
  // where a square is on the screen (the test scripts click there), and a few numbers for them to look at
  cv.__view = {
    screenOf(s, y = 0) {            // y: height above the board (a piece is best clicked on its body, not on the square under it)
      resize(); fit();
      const p = proj(sqX(s), y, sqZ(s)), r = cv.getBoundingClientRect();
      return { x: r.left + (p[0] * .5 + .5) * r.width, y: r.top + (.5 - p[1] * .5) * r.height };
    },
    pixel(x, y) {                   // the colour of the picture at a point of the page, from a frame drawn this instant
      unkick(); dirty = true; frame(performance.now());
      const r = cv.getBoundingClientRect(), px = new Uint8Array(4);
      gl.readPixels(Math.floor((x - r.left) / r.width * cv.width), cv.height - 1 - Math.floor((y - r.top) / r.height * cv.height), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return Array.from(px);
    },
    info: () => ({ pieces: actors.filter((a) => !a.dying).length,
      board: actors.filter((a) => !a.dying).reduce((o, a) => { o[a.sq] = chColor(a.code) === "w" ? chType(a.code).toUpperCase() : chType(a.code); return o; }, Array(64).fill(".")).join(""),
      lifted: actors.filter((a) => a.lift > .1).map((a) => a.sq), moving: actors.some((a) => a.t < 1 || a.dying) || Math.abs(cam.baseTo - cam.base) > .001, frames, lamp: [lamp.x, lamp.z], yaw: cam.base + cam.off, pitch: cam.pitch, dist: cam.dist, scale, stage: pace.stage, slow: pace.slow, heights: CH3D_HEIGHT })
  };
  const setFocus = (s) => { if (state && state.focus !== s) { state.focus = s; dirty = true; kick(); } };   // the square the keyboard is on
  const api = { update, destroy, reset, setFocus, canvas: cv };
  chess3dLive.add(api);
  return api;
}

/* --- Board widget: draws a position and turns clicks / keyboard into legal moves --- */
/* api: { st(), orient(), canMove(), marks() -> { last, hintFrom, hintTo, wrong }, onMove(move) } */
function chessBoardWidget(wrap, api) {
  wrap.innerHTML = `
    <div class="chess-view" role="group" aria-label="Board view">
      <button type="button" class="chess-view-btn chess-view-reset hidden" data-view-reset>⟲ Reset view</button>
      <button type="button" class="chess-view-btn" data-view="2d" aria-pressed="true">2D</button>
      <button type="button" class="chess-view-btn" data-view="3d" aria-pressed="false">3D</button>
    </div>
    <div class="chess-board" id="${api.id || "chBoard"}" role="grid" aria-label="Chess board"></div>
    <p class="chess-3d-tip hidden">${window.matchMedia && matchMedia("(pointer:coarse)").matches ? "Swipe sideways to turn the board · the lamp follows your finger" : "Drag to turn and tilt the board · the lamp follows your pointer"}</p>
    <div class="chess-promo hidden" id="${api.id ? api.id + "Promo" : "chPromo"}">
      <div class="chess-promo-title">Promote to</div>
      <div class="chess-promo-btns"${api.id ? "" : ' id="chPromoBtns"'}></div>
      <button class="btn btn-small chess-promo-cancel"${api.id ? "" : ' id="chPromoCancel"'} type="button">Cancel</button>
    </div>`;
  const board = wrap.querySelector(".chess-board"), promoEl = wrap.querySelector(".chess-promo"), promoBtns = wrap.querySelector(".chess-promo-btns");
  let selected = -1, selMoves = [], promo = null;
  let view = null, viewAsked = false;          // v11: the 3D picture of the same board, when it is switched on

  // v11: 2D / 3D. The choice is a setting, so it is remembered (and follows the account).
  function showView(on, quiet) {
    if (on && !view) {
      view = chess3d(wrap, board, pickSq, () => { view = null; showView(false, true); toast("The browser closed the 3D picture, so the board is back in 2D. Press 3D to open it again."); });
      if (!view && !quiet) toast("3D needs WebGL, and this browser has it switched off. The board stays in 2D.", 5000);
    }
    if (!on && view) { view.destroy(); view = null; }
    wrap.classList.toggle("is-3d", !!view);
    wrap.querySelectorAll("[data-view]").forEach((b) => { const act = (b.dataset.view === "3d") === !!view; b.classList.toggle("active", act); b.setAttribute("aria-pressed", String(act)); });
    wrap.querySelector(".chess-3d-tip").classList.toggle("hidden", !view);
    wrap.querySelector("[data-view-reset]").classList.toggle("hidden", !view);
  }
  wrap.querySelector(".chess-view").addEventListener("click", (e) => {
    if (e.target.closest("[data-view-reset]")) { if (view) view.reset(); return; }
    const b = e.target.closest("[data-view]");
    if (!b) return;
    const on = b.dataset.view === "3d";
    showView(on);
    if (!!settings.chess3d !== !!view) { settings.chess3d = !!view; saveSettings(); }
    render();
  });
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
    if (!viewAsked) { viewAsked = true; showView(!!settings.chess3d, true); }
    if (view) view.update({ b: st.b, orient, selected, targets: Object.fromEntries(selMoves.map((m) => [m.to, !!m.captured])), last: mk.last || null, check: checkSq,
      hintFrom: mk.hintFrom ?? -1, hintTo: mk.hintTo ?? -1, wrong: mk.wrong ?? -1, legal: settings.legal !== false,
      focus: focusSq() });
  }
  // the 3D picture shows which square the keyboard is on (the flat board, which holds the keyboard focus, cannot be seen then)
  function focusSq() { const el = document.activeElement; return el && board.contains(el) && el.dataset.sq !== undefined ? Number(el.dataset.sq) : -1; }
  board.addEventListener("focusin", () => { if (view) view.setFocus(focusSq()); });
  board.addEventListener("focusout", () => { setTimeout(() => { if (view) view.setFocus(focusSq()); }, 0); });
  function showPromo() {
    promoBtns.innerHTML = ["q", "r", "b", "n"].map((t) =>
      `<button type="button" class="chess-promo-btn" data-promo="${t}" aria-label="Promote to ${CHESS_NAMES[t]}">${chPieceHTML(promo.color === "w" ? t.toUpperCase() : t)}</button>`).join("");
    promoEl.classList.remove("hidden");
  }
  board.addEventListener("click", (e) => { const cell = e.target.closest("[data-sq]"); if (cell) pickSq(Number(cell.dataset.sq)); });
  function pickSq(sq) {                        // a square was chosen, on the flat board or in the 3D picture
    if (promo || !api.canMove()) return;
    const st = api.st();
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
  }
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
    if (e.target.closest(".chess-promo-cancel")) { promo = null; promoEl.classList.add("hidden"); return; }
    const b = e.target.closest("[data-promo]");
    if (!b || !promo) return;
    const piece = promo.color === "w" ? b.dataset.promo.toUpperCase() : b.dataset.promo;
    const move = selMoves.find((m) => m.to === promo.to && m.promo === piece);
    clear();
    if (move) api.onMove(move); else render();
  });
  return { render, clear, destroy: () => { if (view) { view.destroy(); view = null; } } };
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
      widget.destroy();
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
    destroy() { alive = false; token++; clearTimeout(timer); widget.destroy(); mount.innerHTML = ""; }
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
// v11: Blue Lock has two ways to play. "Rival Battle" is a real four-a-side match (the block after this one);
// "Striker Duel" is the penalty duel below. This block also holds what both share: the strikers, the pixel font and the figures.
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
  let mode = read("sgBLMode", "match") === "duel" ? "duel" : "match", stopMatch = null;      // which of the two games; the match looks after itself (blMatch)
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
    $("#blBar").innerHTML = "";
    $("#blStage").innerHTML = `<div class="bl-modes" role="group" aria-label="Kind of game">
      <button type="button" class="bl-mode" data-blmode="match"><b>⚽ Rival Battle</b><small>A real 4-a-side match. First to ${BM.WIN} goals. Three cameras, and you can turn them.</small></button>
      <button type="button" class="bl-mode" data-blmode="duel"><b>🎯 Striker Duel</b><small>Penalties: 5 shots, 5 saves.</small></button></div>
      <div class="game-choice-list bl-cards">${BL_CARDS.map(c =>
      `<button class="game-choice${saved === c.id ? " selected" : ""}" data-bl="${c.id}"><canvas class="bl-face" width="32" height="40" data-face="${c.id}" aria-hidden="true"></canvas>${c.name}<span class="rarity-mini">${c.rarity} TIER</span><br><small class="bl-role" style="color:${c.color}">${c.role}</small><br><small class="bl-desc">${c.desc}</small></button>`).join("")}</div>`;
    $$("#blStage [data-face]").forEach(el => blFigure(el.getContext("2d"), { x: 16, y: 38, H: 35, view: "front", look: blLook(BL_CARDS.find(c => c.id === el.dataset.face)), armL: .3, armR: .3 }));
    const paintMode = () => {
      $$("#blStage [data-blmode]").forEach(b => { const on = b.dataset.blmode === mode; b.classList.toggle("selected", on); b.setAttribute("aria-pressed", String(on)); });
      $("#blRound").textContent = mode === "match" ? "RIVAL BATTLE · CHOOSE YOUR STRIKER" : "STRIKER DUEL · CHOOSE YOUR STRIKER";
      $$("#blStage [data-bl]").forEach(b => { const c = BL_CARDS.find(c => c.id === b.dataset.bl); b.querySelector(".bl-desc").textContent = mode === "match" ? BM_TRAIT[c.id] : c.desc; });
    };
    $$("#blStage [data-blmode]").forEach(b => b.addEventListener("click", () => { mode = b.dataset.blmode; write("sgBLMode", mode); paintMode(); }));
    paintMode();
    $$("#blStage [data-bl]").forEach(b => b.addEventListener("click", () => {
      card = BL_CARDS.find(c => c.id === b.dataset.bl);
      write("sgBLCard", card.id);
      $("#blStage").innerHTML = ""; cv.classList.remove("hidden"); mount.querySelector(".bl-stage").classList.add("playing");
      if (mode === "match") { stopMatch = blMatch({ card, rival, cv, mount, log }); return; }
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
    if (currentGame !== "bluelock" || !card || phase === "full" || stopMatch) return;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyA", "KeyD", "KeyW", "KeyS", "Space"].includes(e.code)) {
      e.preventDefault(); keys[e.code] = true;
      if (e.code === "Space" && !e.repeat && phase === "s_aim" && !charging) { charging = true; charge = 0; }
    }
  }, sig);
  window.addEventListener("keyup", (e) => { if (currentGame !== "bluelock") return; keys[e.code] = false; if (e.code === "Space" && card && phase !== "full") { e.preventDefault(); strike(); } }, sig);
  gameCleanup = () => { cancelAnimationFrame(raf); abort.abort(); if (stopMatch) stopMatch(); };
  selectScreen();
}

/* ---------- Blue Lock: Rival Battle (v11) ----------
   The real match: four against four on a small pitch, in the same chunky pixels as the Striker Duel.
   (v12: the ball and the players have weight, and the pitch is drawn in depth by a camera that can turn all the way round it.)
   You are one player for the whole match (your striker); the other seven think for themselves.
   As in the series, the first team to five goals wins; if nobody gets there, whoever leads when the clock runs out. */
const BM = { L: 52, W: 32, GH: 3.2, BAR: 2.3, TIME: 150, WIN: 5, DT: 1 / 120,        // pitch 52 x 32 m, half goal width, bar height, seconds, goals to win
  SHOT: [12.5, 8.5], KEEP: { see: .13, slow: .2, dive: 1, reach: 1.5, stand: 1.1 }, SLIDE: .65,     // shot speed (m/s: base + per power), the keeper's reactions, how often your slide wins the ball
  // v12, the physics. DRAG: how hard the air holds a flying ball back (times its speed squared). ROLL: how grass slows a rolling
  // ball (a steady part, and a part that grows with its speed). BOUNCE: how much of its height a bounce keeps. CURL: how fast the
  // spin of a curled shot turns its flight (radians a second).
  // POST: how near the middle of a post or the bar the ball has to come to hit it (metres). ACC: how hard a player can push off
  // the grass (m/s²: your striker, who has to answer your thumb at once, and everybody else). NET: how deep the goal is.
  DRAG: .011, ROLL: [1.1, .42], BOUNCE: .55, CURL: .4, POST: .2, ACC: [38, 28], NET: 1.6 };
const BM_LEVEL = { "Team Z": .9, "Barou XI": .95, "The Ubers": 1, "PxG": 1.04 };      // how sharp the rival team is
const BM_TRAIT = {
  isagi: "Spatial Vision: finds the open corner by himself.", bachira: "Dribbler: quick, and very hard to tackle.",
  nagi: "Perfect Trap: controls any ball; the steadiest shot.", rin: "Complete Striker: a hard shot that rarely strays.",
  chigiri: "The fastest runner on the pitch.", kunigami: "Cannon: keepers can only punch his shot away."
};

/* --- match core: no page and no canvas in here, so the test scripts can play whole matches with it in Node --- */
function bmNew(card, rival, rnd = Math.random) {
  const lv = BM_LEVEL[rival] || 1, P = [];
  for (const team of [0, 1]) for (const [x, y, role] of [[21, 16, "st"], [16, 7, "wg"], [10, 21, "bk"], [1.1, 16, "gk"]]) {
    const me = P.length === 0;
    P.push({ i: P.length, team, role, me, hx: team ? BM.L - x : x, hy: team ? BM.W - y : y, x: 0, y: 0, vx: 0, vy: 0, fx: 1, fy: 0,
      sp: role === "gk" ? 4.4 : me ? 5.9 + (card.speed - 1) * 2.2 : team ? 5.55 * lv : 5.7,
      cool: 0, safe: 0, down: 0, lunge: 0, tried: false, tk: 0, wait: 0, hold: 0, react: 0, seen: -1, dive: 0, run: 0, kickT: 0 });
  }
  const m = { card, rival, lv, rnd, P, clock: 0, phase: "intro", pt: 0, time: BM.TIME, score: [0, 0], kick: 0, kicks: 0,
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: -1, last: -1, prev: -1, to: -1, toT: 0, shot: false, id: 0, spin: 0, curl: 0, hit: 0 },
    charge: 0, charging: false, pShoot: false, pPass: false, call: 0, chase: [-1, -1], restart: null,
    flow: 0, flowT: 0, stats: { goals: 0, flowGoals: 0, assists: 0, steals: 0, shots: 0, team: 0 }, ev: [] };
  bmKickoff(m, 0);
  return m;
}
const bmD = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const bmClamp = (v, a, b) => Math.max(a, Math.min(b, v));
function bmKickoff(m, team) {               // everybody back to his own half; `team` has the ball on the centre spot
  for (const p of m.P) Object.assign(p, { x: p.hx, y: p.hy, vx: 0, vy: 0, fx: p.team ? -1 : 1, fy: 0, cool: 0, safe: 0, down: 0, lunge: 0, dive: 0, tk: 0, wait: .4, hold: .6 });
  const k = m.P[team ? 4 : 0];
  k.x = BM.L / 2 + (team ? .7 : -.7); k.y = BM.W / 2;
  Object.assign(m.ball, { x: BM.L / 2, y: BM.W / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: k.i, last: k.i, prev: -1, to: -1, shot: false, curl: 0 });
  k.safe = 2.5; m.phase = "intro"; m.pt = 0; m.charge = 0; m.charging = false; m.call = 0;      // (1.3 s of that pass before the whistle)
}
function bmLane(m, p, x, y, w) {            // is the straight way from p to (x, y) free of the other team?
  const dx = x - p.x, dy = y - p.y, l2 = dx * dx + dy * dy || 1;
  for (const o of m.P) {
    if (o.team === p.team || o.down > 0) continue;
    const t = ((o.x - p.x) * dx + (o.y - p.y) * dy) / l2;
    if (t > .08 && t < 1 && Math.hypot(o.x - p.x - dx * t, o.y - p.y - dy * t) < w) return false;
  }
  return true;
}
function bmTake(m, p) {                     // p now has the ball at his feet (or in his gloves)
  const b = m.ball;
  if (b.last !== p.i) { b.prev = b.last; b.last = p.i; }
  Object.assign(b, { owner: p.i, vz: 0, z: 0, to: -1, shot: false, curl: 0 });
  p.safe = p.me ? .7 : .35; p.wait = .22 + m.rnd() * .2; p.hold = .7 + m.rnd() * .5;
}
function bmKick(m, p, ang, speed, lift, to, shot, curl = 0) {     // curl: spin that bends the flight (radians a second)
  const b = m.ball, cx = Math.cos(ang), cy = Math.sin(ang);
  Object.assign(b, { owner: -1, x: p.x + cx * .9, y: p.y + cy * .9, z: .12, vx: cx * speed, vy: cy * speed, vz: lift, last: p.i, to, toT: 0, shot, curl, id: ++m.kicks });
  p.cool = .32; p.kickT = .25; p.fx = cx; p.fy = cy;
  m.ev.push({ t: shot ? "shot" : "kick", by: p.i });
}
function bmPass(m, p, q) {                  // along the ground to a team-mate, aimed at where he will be when it arrives
  const d = bmD(p, q), sp = bmClamp(7 + d * .75, 10, 19), t = d / sp * .8;
  bmKick(m, p, Math.atan2(q.y + q.vy * t - p.y, q.x + q.vx * t - p.x), sp, d > 23 ? 4.5 : 0, q.i, false);
}
function bmShoot(m, p, power, aim) {        // aim: -1 = the post on the far side of the pitch (y = 0), 1 = the near one, 0 = the striker picks the side the keeper is not on
  const dir = p.team ? -1 : 1, c = m.card, me = p.me, flow = me && m.flowT > 0, k = m.P[p.team ? 3 : 7];
  const pw = Math.min(1, power), speed = (BM.SHOT[0] + BM.SHOT[1] * pw) * (me ? c.pace * (flow ? 1.05 : 1) : .97);
  const lift = pw < .5 ? .5 : 1.1 + (pw - .5) * 5 + Math.max(0, power - 1) * 30;
  let ang = Math.atan2(p.fy, p.fx), curl = 0;
  if (!me || p.fx * dir > .15) {
    const a = Math.abs(aim) > .3 ? Math.sign(aim) * .93 : (k.y > BM.W / 2 ? -1 : 1) * (me ? (c.id === "isagi" ? .92 : .8) : p.role === "st" ? .66 + m.rnd() * .27 : .5 + m.rnd() * .4);
    const tx = (p.team ? 0 : BM.L) - p.x, ty = BM.W / 2 + a * (BM.GH - .3) - p.y;
    ang = Math.atan2(ty, tx);
    // v12: a shot at a corner is struck across the ball. It sets off wide of the post and bends back inside it, so it passes
    // the keeper further out than a straight shot would. You curl it whenever you pick a corner; the others do it now and then.
    if (power <= 1 && (me ? Math.abs(aim) > .3 : m.rnd() < .4)) {
      let da = ang - Math.atan2(BM.W / 2 - p.y, tx); da = Math.atan2(Math.sin(da), Math.cos(da));
      curl = -Math.sign(da) * BM.CURL * (me ? 1 : .6) * Math.min(1, Math.abs(da) * 8);
      // Where to aim so that it still arrives where it was meant to? Fly a copy of the ball there, and turn the aim by what it misses.
      const D = Math.hypot(tx, ty), ux = tx / D, uy = ty / D;
      let a0 = ang;
      for (let n = 0; n < 3; n++) {
        const t = { x: Math.cos(a0) * .9, y: Math.sin(a0) * .9, z: .12, vx: Math.cos(a0) * speed, vy: Math.sin(a0) * speed, vz: lift, curl };
        for (let i = 0; i < 300 && t.x * ux + t.y * uy < D && (t.vx || t.vy); i++) bmFly(t, BM.DT);
        a0 -= (t.y * ux - t.x * uy) / D;
      }
      ang = a0;
    }
  }
  const wild = (me ? .07 * c.steady * (c.id === "rin" ? .7 : 1) * (flow ? .5 : 1) : .085 / (p.team ? m.lv : 1)) * (power > 1 ? 2.4 : 1);
  bmKick(m, p, ang + (m.rnd() + m.rnd() - 1) * wild, speed, lift, -1, true, curl);
  if (me) m.stats.shots++;
}
function bmFlow(m, n) {                     // good things fill the Flow meter; when it is full you play 20 seconds in Flow
  if (m.flowT > 0) return;
  m.flow = Math.min(3, m.flow + n);
  if (m.flow >= 3) { m.flow = 0; m.flowT = 20; m.ev.push({ t: "flow" }); }
}
function bmTackle(m, p, car) {              // a computer player goes for the ball at car's feet
  p.tk = .95;
  const d = bmD(p, car) + .01, rel = (car.vx * (car.x - p.x) + car.vy * (car.y - p.y)) / d;             // > 0: the carrier is running away from him, < 0: straight at him
  const slow = Math.hypot(car.vx, car.vy) < 1.5;                                                          // standing on the ball is asking for it
  const ch = (p.team ? .45 * m.lv : .38) * (slow ? 1.7 : rel > 2.5 ? .55 : rel < -2.5 ? 1.3 : 1) * (car.me && m.card.id === "bachira" ? .6 : 1);
  if (m.rnd() < ch) { bmTake(m, p); car.down = .3; car.cool = .5; m.charging = false; m.ev.push({ t: "tackle", by: p.i, on: car.i }); }
  else { p.down = .4; m.ev.push({ t: "beaten", by: car.i, on: p.i }); }
}
function bmPassTarget(m, inp) {             // the team-mate you would pass to right now: the one you are pointing at
  const p = m.P[0], mag = Math.hypot(inp.mx, inp.my), ax = mag > .2 ? inp.mx / mag : p.fx, ay = mag > .2 ? inp.my / mag : p.fy;
  let best = null, bs = .15;
  for (const q of m.P) {
    if (q.team !== 0 || q.me) continue;
    const d = bmD(p, q); if (d < 2 || d > 36) continue;
    const s = ((q.x - p.x) * ax + (q.y - p.y) * ay) / d - d / 70 - (q.role === "gk" ? .25 : 0);
    if (s > bs) { bs = s; best = q; }
  }
  return best;
}
function bmGoal(m, team) {                  // `team` has scored
  const b = m.ball; let s = b.last >= 0 ? m.P[b.last] : null, a = b.prev >= 0 ? m.P[b.prev] : null;
  if (s && s.team !== team && a && a.team === team) { s = a; a = null; }       // a shot that goes in off the keeper or a defender is still the shooter's goal
  const ev = { t: "goal", team, by: s && s.team === team ? s.i : -1, assist: s && a && s.team === team && a.team === team && a !== s ? a.i : -1, flow: m.flowT > 0 };
  m.score[team]++;
  if (team === 0) {
    if (ev.by === 0) { m.stats.goals++; if (ev.flow) m.stats.flowGoals++; bmFlow(m, 2); }
    else { m.stats.team++; if (ev.assist === 0) { m.stats.assists++; bmFlow(m, 1); } }
  }
  m.ev.push(ev); m.phase = "goal"; m.pt = 0; m.kick = 1 - team; m.charging = false;
}
function bmOut(m, where) {                  // the ball left the pitch: who brings it back, and from where
  const b = m.ball, lastTeam = b.last >= 0 ? m.P[b.last].team : 1, top = b.y < BM.W / 2;
  let r;
  if (where === "side") r = { team: 1 - lastTeam, x: bmClamp(b.x, 1.5, BM.L - 1.5), y: top ? .4 : BM.W - .4, name: "KICK-IN" };
  else {
    const def = where === "end0" ? 0 : 1;                                // whose goal line it crossed
    r = lastTeam === def ? { team: 1 - def, x: def ? BM.L - .5 : .5, y: top ? .5 : BM.W - .5, name: "CORNER" } : { team: def, x: def ? BM.L - 4.5 : 4.5, y: BM.W / 2, name: "GOAL KICK" };
  }
  m.restart = r; m.phase = "dead"; m.pt = 0; m.charging = false; b.owner = -1; b.to = -1; b.shot = false;
  m.ev.push({ t: "out", name: r.name, team: r.team });
}
function bmRestart(m) {                     // the nearest player of the team (the keeper for a goal kick) stands on the spot with the ball
  const r = m.restart; let taker = r.name === "GOAL KICK" ? m.P[r.team ? 7 : 3] : null, bd = 1e9;
  if (!taker) for (const p of m.P) if (p.team === r.team && p.role !== "gk") { const d = Math.hypot(p.x - r.x, p.y - r.y); if (d < bd) { bd = d; taker = p; } }
  const cx = BM.L / 2 - r.x, cy = BM.W / 2 - r.y, cl = Math.hypot(cx, cy) || 1;
  Object.assign(taker, { x: r.x, y: r.y, vx: 0, vy: 0, down: 0, lunge: 0, cool: 0, fx: cx / cl, fy: cy / cl });
  for (const o of m.P) {                                                // the other team gives him five metres
    if (o.team === r.team) continue;
    const dx = o.x - r.x, dy = o.y - r.y, d = Math.hypot(dx, dy);
    if (d < 5) {
      let nx = r.x + (d > .1 ? dx / d : cx / cl) * 5, ny = r.y + (d > .1 ? dy / d : cy / cl) * 5;
      // (v12) …but never off the pitch: a man who stood between the ball and the line moves away along the line instead
      if (ny < .5 || ny > BM.W - .5) { ny = bmClamp(ny, .5, BM.W - .5); nx = r.x + (nx >= r.x ? 1 : -1) * Math.sqrt(Math.max(0, 25 - (ny - r.y) ** 2)); }
      if (nx < .5 || nx > BM.L - .5) { nx = bmClamp(nx, .5, BM.L - .5); ny = bmClamp(r.y + (ny >= r.y ? 1 : -1) * Math.sqrt(Math.max(0, 25 - (nx - r.x) ** 2)), .5, BM.W - .5); }
      o.x = nx; o.y = ny;
    }
  }
  Object.assign(m.ball, { x: r.x, y: r.y, vx: 0, vy: 0 });
  bmTake(m, taker); taker.safe = 1.1; taker.wait = .4; taker.hold = .5;
  m.phase = "play"; m.restart = null; m.ev.push({ t: "whistle" });
}
function bmKeeper(m, p, dt) {               // a goalkeeper's mind: returns where he wants to go [x, y, how fast]
  const b = m.ball, dir = p.team ? -1 : 1, gx = p.team ? BM.L - 1.1 : 1.1, cy = BM.W / 2, lv = p.team ? m.lv : .97;
  if (b.owner === p.i) {                    // ball in his gloves: he looks for a free man, then gets rid of it
    p.hold -= dt;
    if (p.hold <= 0 && m.phase === "play") {
      let best = null, bs = -1e9;
      for (const q of m.P) {
        if (q.team !== p.team || q === p) continue;
        let open = 99; for (const o of m.P) if (o.team !== p.team) open = Math.min(open, bmD(o, q));
        const s = Math.min(open, 7) + (bmLane(m, p, q.x, q.y, 1.4) ? 4 : -6) + (q.me ? 1.5 : 0) + m.rnd() * 2;
        if (s > bs) { bs = s; best = q; }
      }
      if (best && bs > 5) bmPass(m, p, best); else bmKick(m, p, Math.atan2((m.rnd() - .5) * 14, dir * 20), 20, 9.5, -1, false);
    }
    return [gx + dir * 2 , cy, .5];
  }
  const mx = gx - dir * 1.1, bd = Math.hypot(b.x - mx, b.y - cy) || 1;          // (mx, cy) = the middle of his goal line
  const at = (r) => [mx + Math.max(.6, Math.abs(b.x - mx) / bd * r) * dir, cy + bmClamp((b.y - cy) / bd * r, -BM.GH * .85, BM.GH * .85)];   // a spot r metres out, on the line from there to the ball
  const car = b.owner >= 0 ? m.P[b.owner] : null;
  if (!car && b.vx * dir < -5) {            // the ball is coming his way: where will it pass him?
    const t = (p.x - b.x) / b.vx, yc = b.y + b.vy * t, tl = (gx - dir * 1.1 - b.x) / b.vx, yl = b.y + b.vy * tl;
    if (t > 0 && t < 1.7 && Math.abs(yl - cy) < BM.GH + 1.6) {
      if (p.seen !== b.id) { p.seen = b.id; p.react = (BM.KEEP.see + m.rnd() * BM.KEEP.slow + (m.rnd() < .1 ? .3 : 0)) / lv; }       // he needs a moment to see it (now and then a long one)
      if (p.react > 0) return [p.x, p.y, 0];
      p.dive = .25;                         // …then he throws himself at it
      return [p.x, yc, BM.KEEP.dive * Math.min(1.06, lv)];
    }
  }
  if (!car && Math.hypot(b.x - (gx - dir * 1.1), b.y - cy) < 10 && Math.hypot(b.vx, b.vy) < 9) {       // a loose ball in his area: he comes for it if he is first
    let nd = 99; for (const o of m.P) if (o.team !== p.team) nd = Math.min(nd, bmD(o, b));
    if (bmD(p, b) < nd + 1) return [b.x, b.y, 1.1];
  }
  if (car && car.team !== p.team) {
    const dg = Math.hypot(car.x - (gx - dir * 1.1), car.y - cy);
    if (dg < 10.5 && Math.abs(car.y - cy) < 8) {          // an attacker is through: he comes out at his feet, and smothers the ball if he gets there
      const db = bmD(p, b);
      if (db < 2 && car.safe < .4 && p.tk <= 0) {          // he dives at the attacker's feet: from close he holds the ball, at full stretch he can only knock it away
        p.tk = .55; p.dive = .25;
        if (m.rnd() < (db < 1.15 ? .88 : .6)) {
          m.ev.push({ t: "save", by: p.i, on: car.i, feet: true });
          if (db < 1.15) bmTake(m, p);
          else { if (b.last !== p.i) { b.prev = b.last; b.last = p.i; } Object.assign(b, { owner: -1, vx: dir * (5 + m.rnd() * 3), vy: (m.rnd() - .5) * 10, vz: 2, to: -1, shot: false }); p.cool = .4; }
          car.down = .35; car.cool = .5; m.charging = false;
        } else p.down = .45;
      }
      return [...at(Math.min(dg + .5, 1.6 + Math.min(4.2, (11.5 - dg) * .75))), 1];
    }
  }
  return [...at(1.6), .8];
}
function bmThink(m, p, dt) {                // an outfield computer player's mind: returns [x, y, speed] and kicks or tackles on the way
  const b = m.ball, P = m.P, dir = p.team ? -1 : 1, ogx = p.team ? BM.L : 0, gx = BM.L - ogx, cy = BM.W / 2;
  const car = b.owner >= 0 ? P[b.owner] : null, live = m.phase === "play";
  if (car === p && live) {
    let near = 99, no = null;
    for (const o of P) if (o.team !== p.team && o.down <= 0) { const d = bmD(p, o); if (d < near) { near = d; no = o; } }
    const dg = Math.hypot(gx - p.x, cy - p.y);
    p.wait -= dt;
    if (p.wait <= 0) {
      p.wait = .16 + m.rnd() * .16;
      const me = P[0];
      if (p.team === 0 && m.call > 0 && bmD(p, me) > 3 && bmLane(m, p, me.x, me.y, 1)) { m.call = 0; bmPass(m, p, me); return [p.x, p.y, 0]; }      // you asked for it
      const range = p.team ? 13.5 : 11;                                 // your own team-mates shoot only from close in: the rest is yours
      if (dg < range && Math.abs(p.y - cy) < 8 && (dg < range - 4 || near < 2.4 || m.rnd() < .22)) { bmShoot(m, p, .72 + m.rnd() * .28, 0); return [p.x, p.y, 0]; }
      if (near < 2.6 || m.rnd() < (p.role === "bk" ? .3 : .1)) {
        let best = null, bs = -1e9;
        for (const q of P) {
          if (q.team !== p.team || q === p || q.role === "gk") continue;
          const d = bmD(p, q); if (d < 4 || d > 30 || !bmLane(m, p, q.x, q.y, 1.3)) continue;
          let open = 99; for (const o of P) if (o.team !== q.team) open = Math.min(open, bmD(o, q));
          const s = (q.x - p.x) * dir * .5 + Math.min(open, 6) * 1.2 + (q.me ? 3 : 0) + m.rnd() * 2;
          if (s > bs) { bs = s; best = q; }
        }
        if (best && (near < 2.6 || bs > 7)) { bmPass(m, p, best); return [p.x, p.y, 0]; }
        if (near < 1.7 && Math.abs(p.x - ogx) < 16) { bmKick(m, p, Math.atan2((m.rnd() - .5) * 16, dir * 20), 18, 7, -1, false); return [p.x, p.y, 0]; }   // under pressure near his own goal: away with it
      }
    }
    // dribble at the goal, swerving round whoever stands in the way
    let ax = gx - p.x, ay = cy + bmClamp(p.y - cy, -4, 4) - p.y; const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al;
    if (no && near < 5) {
      const ox = no.x - p.x, oy = no.y - p.y;
      if (ox * ax + oy * ay > 0) { const side = ax * oy - ay * ox > 0 ? -1 : 1, k = 1.3 * (1 - near / 5); ax += -ay * side * k; ay += ax * side * k; }
    }
    return [p.x + ax * 6, bmClamp(p.y + ay * 6, 1.5, BM.W - 1.5), 1];
  }
  if (live && m.chase[p.team] === p.i) {
    if (car && car.team !== p.team) {       // close him down from the goal side, and go for the ball when near enough
      if (bmD(p, car) < 1.3 && p.tk <= 0 && car.safe <= 0 && car.role !== "gk") bmTackle(m, p, car);
      return [car.x + Math.sign(ogx - car.x) * .8 + car.vx * .15, car.y + car.vy * .15, 1];
    }
    if (!car) { const t = Math.min(.8, bmD(p, b) / 9); return [b.x + b.vx * t, b.y + b.vy * t, 1]; }
  }
  // otherwise: keep the team's shape around the ball
  const att = car ? car.team === p.team : b.last >= 0 && P[b.last].team === p.team, bx = b.x, by = b.y;
  let tx, ty;
  if (att) {
    if (p.role === "wg") { tx = bx + dir * 10; ty = by < cy ? BM.W * .74 : BM.W * .26; }
    else if (p.role === "bk") { tx = bx - dir * 11; ty = cy + (by - cy) * .4; }
    else { tx = bx + dir * 9; ty = cy + (cy - by) * .25; }
  } else {
    if (p.role === "bk") { tx = ogx + (bx - ogx) * .5; ty = cy + (by - cy) * .55; }
    else if (p.role === "wg") { tx = ogx + (bx - ogx) * .72; ty = by < cy ? cy + 4 : cy - 4; }
    else { tx = ogx + (bx - ogx) * .9 + dir * 3; ty = cy + (by - cy) * .3; }
  }
  tx += Math.sin(m.clock * .7 + p.i * 2.1) * 1.5; ty += Math.cos(m.clock * .6 + p.i * 1.7) * 1.5;
  return [bmClamp(tx, p.role === "bk" ? Math.min(ogx + dir * 7, ogx + dir * 30) : 4, p.role === "bk" ? Math.max(ogx + dir * 7, ogx + dir * 30) : BM.L - 4), bmClamp(ty, 3, BM.W - 3), .9];
}
function bmFly(b, dt) {                     // v12: one step of a ball that nobody has: the air, its spin, landing, rolling. Says true when it bounced hard.
  let hard = false;
  if (b.z > 0 || b.vz !== 0) {              // in the air: the faster it flies the harder the air holds it back, and spin bends its way
    const k = BM.DRAG * Math.hypot(b.vx, b.vy, b.vz) * dt;
    b.vx -= b.vx * k; b.vy -= b.vy * k; b.vz -= b.vz * k;
    if (b.curl) { const w = b.curl * dt, vx = b.vx; b.vx -= b.vy * w; b.vy += vx * w; }
    b.vz -= 9.8 * dt;
  }
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.z <= 0) {                           // it lands: a bounce keeps part of the height, costs a little pace and most of the spin
    b.z = 0;
    if (b.vz < -1.3) { hard = b.vz < -3.5; b.vz *= -BM.BOUNCE; b.vx *= .84; b.vy *= .84; b.curl *= .4; }
    else b.vz = 0;
  }
  if (b.z === 0 && b.vz === 0) {            // rolling: the grass slows it steadily, and it comes to rest
    const v = Math.hypot(b.vx, b.vy);
    if (v > 0) { const nv = Math.max(0, v - (BM.ROLL[0] + BM.ROLL[1] * v) * dt); b.vx *= nv / v; b.vy *= nv / v; }
    b.curl = 0;
  }
  return hard;
}
function bmFrame(m, px, py, pz) {           // v12: posts and bar are solid. (px, py, pz) = where the ball was one step ago. It comes back off the woodwork, or goes in off it.
  const b = m.ball, cy = BM.W / 2, R = BM.POST, gx = b.x < BM.L / 2 ? 0 : BM.L;
  if (b.hit > 0) b.hit -= BM.DT;
  if (Math.abs(b.x - gx) > 1.5 && Math.abs(px - gx) > 1.5) return;
  const sx = b.x - px, sy = b.y - py, sz = b.z - pz;
  let h = null;
  for (const s of [-1, 1]) {                // the two posts stand upright, from the grass to the bar: the nearest the ball came to one on this step
    const qy = cy + s * BM.GH, l2 = sx * sx + sy * sy, t = l2 > 0 ? bmClamp(((gx - px) * sx + (qy - py) * sy) / l2, 0, 1) : 1;
    const hx = px + sx * t, hy = py + sy * t, hz = pz + sz * t, d = Math.hypot(hx - gx, hy - qy);
    if (d < R && hz < BM.BAR + R && (!h || d < h.d)) h = { d, x: gx, y: qy, z: hz, nx: (hx - gx) / (d || 1), ny: (hy - qy) / (d || 1), nz: 0 };
  }
  if (!h) {                                 // the bar lies level, from post to post
    const l2 = sx * sx + sz * sz, t = l2 > 0 ? bmClamp(((gx - px) * sx + (BM.BAR - pz) * sz) / l2, 0, 1) : 1;
    const hx = px + sx * t, hy = py + sy * t, hz = pz + sz * t, d = Math.hypot(hx - gx, hz - BM.BAR);
    if (d < R && Math.abs(hy - cy) < BM.GH + R) h = { d, bar: true, x: gx, y: hy, z: BM.BAR, nx: (hx - gx) / (d || 1), ny: 0, nz: (hz - BM.BAR) / (d || 1) };
  }
  if (!h) return;
  if (h.d < 1e-6) {                         // dead centre: it comes straight back the way it came
    const l = Math.hypot(sx, h.bar ? 0 : sy, h.bar ? sz : 0) || 1;
    h.nx = -sx / l; h.ny = h.bar ? 0 : -sy / l; h.nz = h.bar ? -sz / l : 0;
  }
  const vn = b.vx * h.nx + b.vy * h.ny + b.vz * h.nz;
  if (vn >= 0) return;                      // it is on its way off the wood already (the step after a hit starts on the surface): let it go
  b.x = h.x + h.nx * R; b.y = h.y + h.ny * R; b.z = Math.max(0, h.z + h.nz * R);        // put it on the surface of the wood…
  { const k = 1.5 * vn; b.vx -= k * h.nx; b.vy -= k * h.ny; b.vz -= k * h.nz; }            // …and turn its speed round the way a hard round bar does (half the bounce is lost)
  b.vy += (m.rnd() - .5) * 1.2; b.curl *= -.3; b.shot = false; b.to = -1;
  if (b.hit <= 0) m.ev.push({ t: "post", bar: !!h.bar });
  b.hit = .2;
}
function bmStep(m, inp, dt) {               // one small step of the whole match; inp = { mx, my, pass, shoot } from the player
  const P = m.P, b = m.ball, cy = BM.W / 2;
  m.pt += dt; m.clock += dt;
  if (m.phase === "full") return;
  for (const p of P) for (const k of ["cool", "safe", "down", "tk", "kickT", "react", "dive"]) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
  m.call = Math.max(0, m.call - dt);
  if (m.flowT > 0) m.flowT = Math.max(0, m.flowT - dt);
  if (m.phase === "intro") { if (m.pt >= 1.3) { m.phase = "play"; m.ev.push({ t: "whistle" }); } m.pShoot = inp.shoot; m.pPass = inp.pass; return; }
  if (m.phase === "goal") {                 // the ball rolls into the net, everybody stops; then the next kick-off, or full time
    for (const p of P) { p.vx *= 1 - Math.min(1, dt * 5); p.vy *= 1 - Math.min(1, dt * 5); p.x += p.vx * dt; p.y += p.vy * dt; }
    {                                       // v12: the net catches the ball: it takes the pace out of it, and the ball drops and lies still
      const gx = b.x < BM.L / 2 ? 0 : BM.L, s = gx ? 1 : -1, slow = 1 - Math.min(1, dt * 2.5);
      b.vz -= 9.8 * dt; b.vx *= slow; b.vy *= slow; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if ((b.x - gx) * s > BM.NET) { b.x = gx + s * BM.NET; b.vx *= -.12; b.vy *= .5; b.vz *= .6; }                          // the back of the net
      if ((b.x - gx) * s < .1) { b.x = gx + s * .1; if (b.vx * s < 0) b.vx *= -.3; }                                          // it does not come out again
      if (Math.abs(b.y - cy) > BM.GH - .15) { b.y = cy + Math.sign(b.y - cy) * (BM.GH - .15); b.vy *= -.12; b.vx *= .5; }     // the side netting
      if (b.z > BM.BAR - .15) { b.z = BM.BAR - .15; if (b.vz > 0) b.vz *= -.12; }                                             // the roof of the net
      if (b.z <= 0) { b.z = 0; b.vz = b.vz < -1.5 ? -b.vz * .35 : 0; }
    }
    if (m.pt >= 2.4) { if (Math.max(m.score[0], m.score[1]) >= BM.WIN || m.time <= 0) { m.phase = "full"; m.pt = 0; m.ev.push({ t: "full" }); } else bmKickoff(m, m.kick); }
    return;
  }
  const live = m.phase === "play", me = P[0];
  // who goes for the ball: for each team the computer player who is nearest to it (a pass belongs to the man it was meant for)
  if (b.to >= 0 && (b.toT += dt) > 2.2) b.to = -1;
  for (const t of [0, 1]) {
    m.chase[t] = -1;
    if (!live || (b.owner >= 0 && P[b.owner].team === t)) continue;
    if (b.to >= 0 && P[b.to].team === t) { if (!P[b.to].me) m.chase[t] = b.to; continue; }
    let bd = 1e9;
    for (const p of P) if (p.team === t && !p.me && p.role !== "gk" && p.down <= 0) { const d = bmD(p, b); if (d < bd) { bd = d; m.chase[t] = p.i; } }
  }
  // you
  const mag = Math.hypot(inp.mx, inp.my), ix = mag > 1 ? inp.mx / mag : inp.mx, iy = mag > 1 ? inp.my / mag : inp.my;
  const sDown = inp.shoot && !m.pShoot, sUp = !inp.shoot && m.pShoot, pDown = inp.pass && !m.pPass;
  m.pShoot = inp.shoot; m.pPass = inp.pass;
  if (live && me.down <= 0 && me.lunge <= 0) {
    if (b.owner === 0) {
      if (sDown) { m.charging = true; m.charge = 0; }
      if (m.charging) {
        m.charge = Math.min(1.2, m.charge + dt * 1.25);
        if (sUp || m.charge >= 1.2) { m.charging = false; bmShoot(m, me, Math.max(.3, m.charge), iy); }
      }
      if (pDown && b.owner === 0) { m.charging = false; const q = bmPassTarget(m, inp); if (q) bmPass(m, me, q); else bmKick(m, me, Math.atan2(mag > .2 ? iy : me.fy, mag > .2 ? ix : me.fx), 13, 0, -1, false); }
    } else {
      m.charging = false;
      if (sDown && me.tk <= 0) {            // no ball: the same button is a sliding tackle
        const l = mag > .2 ? mag : 1, dx = mag > .2 ? inp.mx / l : me.fx, dy = mag > .2 ? inp.my / l : me.fy;
        Object.assign(me, { lunge: .3, tried: false, tk: .75, vx: dx * 9.6, vy: dy * 9.6, fx: dx, fy: dy });
        m.ev.push({ t: "lunge" });
      }
      if (pDown) m.call = 1.6;              // …and the pass button asks a team-mate for the ball
    }
  } else if (!live) m.charging = false;
  // everybody moves
  for (const p of P) {
    let wx = 0, wy = 0, top = p.sp;
    if (p.me) { wx = ix; wy = iy; top *= (b.owner === 0 ? .93 : 1) * (m.charging ? .8 : 1) * (m.flowT > 0 ? 1.08 : 1); }
    else {
      const [tx, ty, f] = p.role === "gk" ? bmKeeper(m, p, dt) : bmThink(m, p, dt), dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
      if (d > .25) { const k = p.dive > 0 ? 1 : Math.min(1, d / 1.5); wx = dx / d * k; wy = dy / d * k; }
      top *= f * (b.owner === p.i ? .93 : 1);
    }
    if (p.lunge > 0) {                      // sliding: no steering; did the slide reach the ball?
      p.lunge -= dt; p.vx *= 1 - dt * 2.2; p.vy *= 1 - dt * 2.2;
      const car = b.owner >= 0 ? P[b.owner] : null;
      if (car && car.team !== p.team && !p.tried && car.role !== "gk" && Math.hypot(p.x - b.x, p.y - b.y) < 1.25) {
        p.tried = true;
        if (m.rnd() < BM.SLIDE) { bmTake(m, p); car.down = .45; car.cool = .6; p.lunge = 0; m.stats.steals++; bmFlow(m, 1); m.ev.push({ t: "steal", by: p.i, on: car.i }); }
      }
      if (p.lunge <= 0 && b.owner !== p.i) p.down = .45;                  // a slide that misses costs time: he has to get up again
    } else {
      if (p.down > 0) { wx = wy = 0; }
      if (p.down > 0 || p.dive > 0) { const k = Math.min(1, dt * (p.down > 0 ? 12 : 20)); p.vx += (wx * top - p.vx) * k; p.vy += (wy * top - p.vy) * k; }
      else {                                // v12: a body has weight. He pushes off the grass, and needs a moment to stop or to turn round
        const dvx = wx * top - p.vx, dvy = wy * top - p.vy, dv = Math.hypot(dvx, dvy);
        if (dv > 0) { const st = Math.min(dv, (p.me ? BM.ACC[0] : BM.ACC[1] * (p.role === "gk" ? 1.4 : 1)) * dt); p.vx += dvx / dv * st; p.vy += dvy / dv * st; }
      }
    }
    p.x = bmClamp(p.x + p.vx * dt, -2, BM.L + 2); p.y = bmClamp(p.y + p.vy * dt, -1.5, BM.W + 1.5);
    const v = Math.hypot(p.vx, p.vy);
    p.run += v * dt;
    if (v > .7 && p.kickT <= 0) { const k = Math.min(1, dt * 14); p.fx += (p.vx / v - p.fx) * k; p.fy += (p.vy / v - p.fy) * k; }
    else if (v <= .7 && !p.me && b.owner !== p.i) { const k = Math.min(1, dt * 6), d = bmD(p, b) || 1; p.fx += ((b.x - p.x) / d - p.fx) * k; p.fy += ((b.y - p.y) / d - p.fy) * k; }   // standing still: watch the ball
    const fl = Math.hypot(p.fx, p.fy) || 1; p.fx /= fl; p.fy /= fl;
  }
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {          // nobody stands inside anybody else
    const a = P[i], c = P[j], dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
    if (d < .7 && d > .001) {
      const k = (.7 - d) / d / 2; a.x -= dx * k; a.y -= dy * k; c.x += dx * k; c.y += dy * k;
      const nx = dx / d, ny = dy / d, rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;       // v12: shoulder to shoulder. Running into each other costs both of them speed
      if (rv < 0 && a.lunge <= 0 && c.lunge <= 0) { const j = rv * .3; a.vx += j * nx; a.vy += j * ny; c.vx -= j * nx; c.vy -= j * ny; }
    }
  }
  if (b.owner >= 0 && P[b.owner].role === "gk") {                     // a keeper with the ball in his hands is left alone: the other team steps back
    const k = P[b.owner];
    for (const o of P) {
      if (o.team === k.team) continue;
      const dx = o.x - k.x, dy = o.y - k.y, d = Math.hypot(dx, dy);
      if (d < 3.2) { const ux = d > .05 ? dx / d : (k.team ? -1 : 1), uy = d > .05 ? dy / d : 0; o.x = bmClamp(k.x + ux * 3.2, .3, BM.L - .3); o.y = bmClamp(k.y + uy * 3.2, .3, BM.W - .3); }
    }
  }
  // the ball
  if (m.phase === "dead") {                 // out of play: it rolls on for a moment, is put on the spot, and the game goes on
    if (m.pt < .4) {                        // (it does not get far: there are boards round the pitch)
      b.vx *= 1 - Math.min(1, dt * 7); b.vy *= 1 - Math.min(1, dt * 7);
      b.x = bmClamp(b.x + b.vx * dt, -2.2, BM.L + 2.2); b.y = bmClamp(b.y + b.vy * dt, -1.8, BM.W + 1.8); b.z = Math.max(0, b.z + (b.vz -= 9.8 * dt) * dt);
    }
    else Object.assign(b, { x: m.restart.x, y: m.restart.y, z: 0, vx: 0, vy: 0, vz: 0 });
    if (m.pt >= 1) bmRestart(m);
    return;
  }
  if (b.owner >= 0) {
    const o = P[b.owner], gk = o.role === "gk", k = Math.min(1, dt * 18);
    const d = gk ? .35 : .72 + .2 * Math.sin(o.run * 5) + Math.min(.3, Math.hypot(o.vx, o.vy) * .045);        // (v12) the faster he runs, the further ahead he knocks it
    b.x += (o.x + o.fx * d - b.x) * k; b.y += (o.y + o.fy * d - b.y) * k; b.z = gk ? .9 : 0; b.vx = o.vx; b.vy = o.vy; b.vz = 0;
    b.spin += Math.hypot(o.vx, o.vy) * dt * 2.2;
  } else {
    const px = b.x, py = b.y, pz = b.z;
    if (bmFly(b, dt)) m.ev.push({ t: "bounce" });
    bmFrame(m, px, py, pz);
    b.spin += Math.hypot(b.vx, b.vy) * dt * 2.2;
    let who = null, wd = 1e9;                                           // who gets to it first
    for (const p of P) {
      if (p.cool > 0 || p.down > 0) continue;
      const gk = p.role === "gk" && Math.abs(p.x - (p.team ? BM.L : 0)) < 9.5, d = Math.hypot(p.x - b.x, p.y - b.y);
      const r = gk ? (p.dive > 0 ? BM.KEEP.reach : BM.KEEP.stand) : b.to === p.i ? 1.25 : p.lunge > 0 ? 1.2 : .9;
      if (d <= r && b.z <= (gk ? BM.BAR + .15 : 1.3) && d < wd) { wd = d; who = p; }
    }
    if (who) {
      const p = who, gk = p.role === "gk", v = Math.hypot(b.vx - p.vx, b.vy - p.vy), from = b.last >= 0 ? P[b.last] : null, wasShot = b.shot && from && from.team !== p.team;
      if (gk && wasShot && (v > 21.5 || wd > 1 || (from.me && m.card.id === "kunigami"))) {        // too hard to hold, or only his fingertips on it: pushed away, and the ball is still in play
        if (b.last !== p.i) { b.prev = b.last; b.last = p.i; }
        b.vx *= -.3; b.vy = (b.y > p.y ? 1 : -1) * (4 + m.rnd() * 4); b.vz = 3; b.shot = false; b.to = -1; p.cool = .5;
        m.ev.push({ t: "save", by: p.i, punch: true, on: from.i });
      } else if (!gk && v > 18 && b.to !== p.i && p.lunge <= 0 && !(p.me && m.card.id === "nagi")) {       // too fast to control: it bounces off him
        if (b.last !== p.i) { b.prev = b.last; b.last = p.i; }
        {                                   // v12: it comes off his body the way it hit it, with most of the pace gone, and pops up
          const far = wd > .05, nx = far ? (b.x - p.x) / wd : -Math.sign(b.vx || 1), ny = far ? (b.y - p.y) / wd : 0, vn = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny;
          if (vn < 0) { b.vx -= 1.35 * vn * nx; b.vy -= 1.35 * vn * ny; }
          b.vx = b.vx * .5 + p.vx * .3; b.vy = b.vy * .5 + p.vy * .3 + (m.rnd() - .5) * 2; b.vz = 1 + m.rnd() * 2.5; b.curl = 0;
        }
        b.shot = false; b.to = -1; p.cool = .3;
        m.ev.push({ t: "block", by: p.i });
      } else {
        if (wasShot && gk) m.ev.push({ t: "save", by: p.i, on: from.i });
        else if (from && from.team !== p.team && !b.shot) m.ev.push({ t: "win", by: p.i });
        bmTake(m, p);
        if (p.lunge > 0) p.lunge = 0;
      }
    }
  }
  // over a line?
  if (b.x < 0 || b.x > BM.L) {
    const left = b.x < 0, dy = Math.abs(b.y - cy);
    if (dy < BM.GH && b.z < BM.BAR) bmGoal(m, left ? 1 : 0);            // between the posts and under the bar (a ball that touches the woodwork has been sent back by bmFrame)
    else bmOut(m, left ? "end0" : "end1");
  } else if (b.y < 0 || b.y > BM.W) bmOut(m, "side");
  if (m.phase === "play" && (m.time -= dt) <= 0) { m.time = 0; m.phase = "full"; m.pt = 0; m.ev.push({ t: "full" }); }
}
function bmCoins(m) {                       // what the match is worth: your own goals count most
  const c = m.card, k = BL_MULT[c.rarity], s = m.stats, win = m.score[0] > m.score[1], draw = m.score[0] === m.score[1];
  const earned = Math.round(((s.goals - s.flowGoals) * c.goal * 2 + s.flowGoals * c.goal * 3 + s.assists * 50 + s.team * 25) * k + Math.min(8, s.steals) * 8);
  return { earned, bonus: win ? 200 : draw ? 70 : 0, win, draw };
}

/* --- match screen: the pixel picture, the sounds and the controls around the core above --- */
function bmFigure(g, x, y, L, o, k = 1) {   // a small player (about 13 px tall at k = 1; k makes him bigger or smaller); x, y = the spot between his feet
  // o: face 0 right · 1 towards you · 2 left · 3 away · step 0-3 (running) or -1 · pose "" | "flat" (sliding, diving, on the ground) | "cheer" | "kick" · s = -1 | 1 (which way he lies)
  const R = [], r = (x0, y0, w, h, col) => R.push([x + x0 * k, y + y0 * k, w * k, h * k, col]), ink = "#0a0f1e", hand = L.gloves || L.skin;
  if (o.pose === "flat") {
    const s = o.s || 1, hx = (a, w) => (s > 0 ? a : -a - w + 1);
    r(hx(-7, 1), -3, 1, 2, L.boots); r(hx(-6, 4), -3, 4, 2, L.socks); r(hx(-2, 1), -4, 1, 3, L.shorts); r(hx(-1, 4), -4, 4, 3, L.kit);
    r(hx(3, 4), -5, 4, 4, L.skin); r(hx(3, 4), -5, 4, 1, L.hair); r(hx(3, 2), -4, 2, 1, L.hair); r(hx(7, 2), -4, 2, 1, hand);
  } else {
    const face = o.face, fx = face === 0 ? 1 : face === 2 ? -1 : 0, lift = o.step < 0 ? 0 : [0, -1, 0, 1][o.step];
    for (const s of [-1, 1]) {
      const up = lift === s || (o.pose === "kick" && s === 1) ? 1 : 0, lx = (s < 0 ? -2 : 1) + (up ? fx : 0);
      r(lx, -3, 2, 2 - up, L.socks); r(lx, -1 - up, 2, 1, L.boots);
    }
    if (o.pose === "kick" && fx) r(fx * 3, -2, 1, 1, L.boots);
    r(-2, -4, 5, 1, L.shorts); r(-2, -8, 5, 4, L.kit); r(-2, -8, 5, 1, L.kit2);
    for (const s of [-1, 1]) {
      if (o.pose === "cheer") { r(s * 3, -11, 1, 2, hand); r(s * 3, -9, 1, 1, L.kit); continue; }
      const sw = lift === -s ? 1 : 0;
      r(s * 3, -8 + sw, 1, 1, L.kit); r(s * 3, -7 + sw, 1, 2, hand);
    }
    r(-2, -12, 5, 4, L.skin);
    if (face === 3) { r(-2, -12, 5, 3, L.hair); r(-2, -10, 5, 1, L.hair2); if (L.cut === "long") r(-2, -9, 5, 2, L.hair); }
    else if (face === 1) {
      r(-2, -12, 5, 1, L.hair); r(-2, -11, 1, 1, L.hair); r(2, -11, 1, 1, L.hair);
      if (L.cut === "long") { r(-3, -11, 1, 4, L.hair); r(3, -11, 1, 4, L.hair); }
      if (L.cut === "bob") { r(-2, -10, 1, 1, L.hair2); r(2, -10, 1, 1, L.hair2); }
      r(-1, -10, 1, 1, ink); r(1, -10, 1, 1, ink);
    } else {
      r(-2, -12, 5, 1, L.hair); r(fx > 0 ? -2 : 1, -11, 2, 2, L.hair);
      if (L.cut === "long") r(fx > 0 ? -3 : 2, -11, 2, 4, L.hair);
      if (L.cut === "bob") r(fx > 0 ? -2 : 2, -9, 1, 1, L.hair2);
      r(fx, -10, 1, 1, ink);
    }
    if (L.cut === "spiky") for (const sx of [-2, 0, 2]) r(sx, -13, 1, 1, L.hair);
  }
  g.fillStyle = ink; for (const q of R) g.fillRect(q[0] - 1, q[1] - 1, q[2] + 2, q[3] + 2);       // one dark outline round the whole figure…
  for (const q of R) { g.fillStyle = q[4]; g.fillRect(q[0], q[1], q[2], q[3]); }                 // …then the colours
}
function blMatch(env) {                     // env: { card, rival, cv, mount, log }; returns a function that stops the match
  const { card, rival, cv, mount, log } = env, $m = (s) => mount.querySelector(s);
  const m = bmNew(card, rival), screen = cv.getContext("2d"), sheet = document.createElement("canvas");
  sheet.width = 256; sheet.height = 160;
  const g = sheet.getContext("2d"), rawRect = g.fillRect.bind(g);
  g.fillRect = (x, y, w, h) => { const x0 = Math.round(x), y0 = Math.round(y); rawRect(x0, y0, Math.round(x + w) - x0, Math.round(y + h) - y0); };   // snap everything to whole pixels
  const touch = matchMedia("(pointer:coarse)").matches, TOP = 9, FOC = 236, CX = 128, CY = 86;       // the score bar is 9 px high; the lens (a spot 1 m away and 1 m to the side is FOC pixels from the middle of the picture)
  const mates = BL_CARDS.filter((c) => c !== card), short = (c) => c.name.split(" ").slice(-1)[0];
  const [ra, rb] = BL_TEAMS[rival] || BL_TEAMS["Team Z"], rivalKit = rival === "PxG" ? Object.assign(blRivalLook(rival), { kit: rb, socks: rb, kit2: ra, shorts: ra }) : blRivalLook(rival);
  const looks = [blLook(card), blLook(mates[0]), blLook(mates[1]), blLook(mates[2], true), rivalKit, rivalKit, rivalKit, blRivalLook(rival, true)];
  const names = [short(card), short(mates[0]), short(mates[1]), short(mates[2]), rival, rival, rival, rival];
  const crowd = blCrowdArt(), keys = {}, pad = { x: 0, y: 0, pass: false, shoot: false };
  // v12, the camera. It looks at a spot on the pitch (fx, fy) from `dist` metres away, turned by `yaw` and tilted down by `tilt`.
  // Three ways of following the match; on top of each the player can turn it as far round as he likes (`turn`).
  const CAMS = [["tv", "TV"], ["striker", "STRIKER"], ["sky", "SKY"]], camName = () => CAMS.find((c) => c[0] === cam.mode)[1];
  const cam = { mode: CAMS.some((c) => c[0] === read("sgBLCam", "tv")) ? read("sgBLCam", "tv") : "tv", turn: 0, turning: 0, spin: 0, ctrl: -Math.PI / 2,
    yaw: -Math.PI / 2 - (settings.motion ? 1 : 0), tilt: settings.motion ? .95 : .5, dist: settings.motion ? 56 : 30, fx: BM.L / 2, fy: BM.W / 2 };      // it starts high above the pitch and swoops in for the kick-off
  const inp = { mx: 0, my: 0, pass: false, shoot: false }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let trail = [], scorer = -1;
  let raf = 0, last = 0, acc = 0, scale = 0, clock = 0, paused = false, done = false, stopped = false;
  let banner = null, cheer = 0, shake = 0, netT = [9, 9], sparks = [], tip = "", lastHud = "";
  const abort = new AbortController(), sig = { signal: abort.signal };

  cv.setAttribute("aria-label", "Blue Lock rival battle: a four-a-side football match. Arrow keys or W A S D move your striker, SPACE shoots or tackles, SHIFT passes. Z and X turn the camera round the pitch, C changes the camera.");
  $m("#blRound").textContent = `RIVAL BATTLE · FIRST TO ${BM.WIN}`;
  $m("#blHelp").textContent = touch
    ? "Hold SHOOT to load a shot and let go. Steer towards a corner of the goal as you let go and the shot bends into it. PASS goes to the team-mate you are running towards. Drag the pitch, or press ⟲ ⟳, to turn the camera."
    : "Run: arrow keys or W A S D. SPACE: hold to load a shot and let go — steer towards a corner of the goal as you let go and the shot bends into it. Without the ball SPACE is a sliding tackle (from the front or the side). SHIFT or E: pass to the team-mate you are running towards; without the ball it calls for a pass. Camera: Z and X turn it (or drag the pitch), C changes it. P: pause.";
  const padEl = document.createElement("div");
  padEl.className = "bm-pad" + (touch ? "" : " hidden");
  padEl.innerHTML = `<div class="bm-stick" id="bmStick" aria-label="Run"><i></i></div><div class="bm-btns"><button type="button" class="bm-btn" id="bmPass">PASS</button><button type="button" class="bm-btn bm-shoot" id="bmShoot">SHOOT</button></div>`;
  cv.after(padEl);
  // v12: the camera buttons, between the pitch and the pad
  const camEl = document.createElement("div");
  camEl.className = "bm-cam";
  camEl.innerHTML = `<button type="button" class="bm-cb" id="bmTurnL" aria-label="Turn the camera to the left">⟲</button><button type="button" class="bm-cb bm-cmode" id="bmCam" aria-label="Change the camera">CAMERA: ${camName()}</button><button type="button" class="bm-cb" id="bmTurnR" aria-label="Turn the camera to the right">⟳</button>`;
  cv.after(camEl);

  function hud() {
    const t = Math.ceil(m.time), txt = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`, key = [txt, m.score, m.flow, m.flowT > 0, m.ball.owner === 0].join("|");
    if (key === lastHud) return;
    lastHud = key;
    $m("#blScore").textContent = `⏱ ${txt}`;
    $m("#blBar").innerHTML = `<span>YOU</span><b>${m.score[0]}</b><span class="vs">VS</span><b>${m.score[1]}</b><span>${escapeHTML(rival)}</span>`;
    $m("#blFlowWrap").innerHTML = m.flowT > 0 ? '<span class="bl-flow">FLOW STATE</span>' : m.flow > 0 ? `<small style="color:#94a3b8">flow ${m.flow}/3</small>` : "";
    const has = m.ball.owner === 0;
    padEl.querySelector("#bmShoot").textContent = has ? "SHOOT" : "TACKLE"; padEl.querySelector("#bmPass").textContent = has ? "PASS" : "CALL";
  }
  function say(text, col, sub, life = 1.5) { if (!(banner && banner.life > 1.2 && life <= 1.2)) banner = { text, col, sub: sub || "", t: 0, life }; }   // short words (life up to 1.2 s) are written small at the top; the big ones get the band across the middle
  function events() {                      // what the core reports → sounds, banners and the line of text under the pitch
    for (const e of m.ev) {
      if (e.t === "whistle") Sound.play(1750, .16, "square", .03);
      else if (e.t === "kick") Sound.play(150, .05, "square", .04);
      else if (e.t === "shot") Sound.play(92, .12, "sine", .09);
      else if (e.t === "lunge" || e.t === "tackle" || e.t === "steal") {
        Sound.play(300, .05, "square", .04);
        if (e.t === "steal") { tip = "You won the ball!"; log('<span class="bl-save">Tackle! You won the ball.</span>'); }
        else if (e.t === "tackle" && e.on === 0) log('<span class="bl-miss">Tackled — you lost the ball. Pass before they close in, or run round them.</span>');
      }
      else if (e.t === "save") {
        Sound.play(220, .1, "triangle", .06);
        if (m.P[e.by].team === 1) { say(e.punch ? "PUNCHED!" : "SAVED!", "#fb7185", "", .9); if (e.on === 0) log(`<span class="bl-miss">${e.feet ? "The keeper dived at your feet." : e.punch ? "Pushed away — the ball is still in play!" : "Saved. Shoot from closer, or steer towards a corner of the goal as you let go."}</span>`); }
        else say("SAVE!", "#67e8f9", "", .9);
      }
      else if (e.t === "post") { Sound.play(e.bar ? 740 : 880, .16, "triangle", .05); say(e.bar ? "BAR!" : "POST!", "#fde047", "", .9); shake = .5; }
      else if (e.t === "bounce") Sound.play(110, .04, "sine", .03);
      else if (e.t === "out") say(e.name, "#e2e8f0", e.team === 0 ? "YOUR BALL" : rival.toUpperCase(), .9);
      else if (e.t === "flow") { Sound.play(660, .1); setTimeout(() => Sound.play(990, .16), 100); say("FLOW STATE!", "#22d3ee", "FASTER · STEADIER · GOALS PAY x1.5", 1.6); log('<span class="bl-save">FLOW STATE: 20 seconds of your best football.</span>'); }
      else if (e.t === "goal") {
        netT[e.team ? 0 : 1] = 0; shake = 1; scorer = e.by;
        const who = e.by >= 0 ? names[e.by] : "";
        if (e.team === 0) {
          Sound.win(); cheer = 1;
          say("GOAL!", "#4ade80", e.by === 0 ? `${names[0].toUpperCase()}${e.flow ? " · FLOW x1.5" : ""}` : e.by > 0 ? `${who.toUpperCase()}${e.assist === 0 ? " · YOUR ASSIST" : ""}` : "OWN GOAL", 2.3);
          log(`<span class="bl-goal">GOAL! ${e.by === 0 ? "You score" : e.by > 0 ? escapeHTML(who) + " scores" + (e.assist === 0 ? " from your pass" : "") : "An own goal"} — ${m.score[0]}–${m.score[1]}.</span>`);
        } else {
          Sound.play(180, .25, "sawtooth", .05);
          say("GOAL...", "#fb7185", rival.toUpperCase(), 2.3);
          log(`<span class="bl-miss">${escapeHTML(rival)} score — ${m.score[0]}–${m.score[1]}.</span>`);
        }
      }
      else if (e.t === "full") { Sound.play(1750, .12, "square", .03); setTimeout(() => Sound.play(1750, .3, "square", .03), 180); }
    }
    m.ev.length = 0;
  }
  function finish() {
    done = true;
    const c = bmCoins(m), s = m.stats, total = c.earned + c.bonus;
    $m("#blRound").textContent = "FULL TIME"; $m("#blHelp").textContent = ""; padEl.classList.add("hidden"); camEl.classList.add("hidden");
    log(`<b>Full time:</b> ${m.score[0]}–${m.score[1]} — ${c.win ? "🏆 YOU WIN vs " + escapeHTML(rival) + " (+" + c.bonus + " bonus)" : c.draw ? "🤝 Draw (+" + c.bonus + ")" : "💀 " + escapeHTML(rival) + " win"} · your goals ${s.goals}, assists ${s.assists}, tackles won ${s.steals}.`);
    recordScore("bluelock", total, `Match ${m.score[0]}-${m.score[1]} ${c.win ? "W" : c.draw ? "D" : "L"} vs ${rival} · ${s.goals}G as ${short(card)}`, () => gameBlueLock());
  }

  /* ----- drawing (v12): the pitch in depth, seen by a camera that can stand anywhere round it -----
     Everything on the pitch is painted pixel by pixel into one small picture (256 x 160), which is then blown up in
     whole-number steps, so every pixel stays a sharp square. Grass, lines and stands are found by following each pixel's
     line of sight to the ground or to a wall. Goals, players and the ball are put on top, the far ones first. */
  const img = g.createImageData(256, 160), px = new Uint32Array(img.data.buffer), crowdPx = new Uint32Array(crowd.getContext("2d").getImageData(0, 0, 256, 64).data.buffer);
  const inks = {}, col = (s) => inks[s] || (inks[s] = (() => { const n = parseInt(s.slice(1), 16); return (0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >>> 16) >>> 0; })());
  const pen = { c: 0, set fillStyle(s) { this.c = col(s); }, fillRect(x, y, w, h) {       // a brush that paints whole pixels into the picture (bmFigure draws with it)
    let x0 = Math.round(x), y0 = Math.round(y), x1 = Math.round(x + w), y1 = Math.round(y + h);
    if (x0 < 0) x0 = 0; if (y0 < TOP) y0 = TOP; if (x1 > 256) x1 = 256; if (y1 > 160) y1 = 160;
    for (let yy = y0; yy < y1; yy++) { let o = yy * 256 + x0; for (let xx = x0; xx < x1; xx++) px[o++] = this.c; }
  } };
  const box = (x, y, w, h, c) => { pen.c = c; pen.fillRect(x, y, w, h); };
  const tint = (x, y, c, a) => {             // one pixel, mixed with what is under it (a = how much of the new colour)
    if (x < 0 || x > 255 || y < TOP || y > 159) return;
    const o = y * 256 + x, d = px[o], i = 1 - a;
    px[o] = (0xff000000 | ((d >>> 16 & 255) * i + (c >>> 16 & 255) * a) << 16 | ((d >>> 8 & 255) * i + (c >>> 8 & 255) * a) << 8 | ((d & 255) * i + (c & 255) * a)) >>> 0;
  };
  const V = {};                              // the camera for this frame: where it stands (c) and its directions (f forward, r to the right, u up; h = forward along the ground)
  let jx = 0, jy = 0, edge = [], cost = 0;   // the picture shakes after a goal; what is pointed to at the edges; how long a picture takes to paint (ms)
  function camSet() {
    const ch = Math.cos(cam.yaw), sh = Math.sin(cam.yaw), ct = Math.cos(cam.tilt), st = Math.sin(cam.tilt);
    V.hx = ch; V.hy = sh; V.rx = -sh; V.ry = ch;
    V.fx = ct * ch; V.fy = ct * sh; V.fz = -st; V.ux = st * ch; V.uy = st * sh; V.uz = ct;
    V.cx = cam.fx - cam.dist * ct * ch; V.cy = cam.fy - cam.dist * ct * sh; V.cz = Math.max(1.5, cam.dist * st);
  }
  function proj(x, y, z = 0) {               // a spot in the stadium → where it is in the picture (s = pixels to the metre there); nothing when it is behind the camera
    const dx = x - V.cx, dy = y - V.cy, dz = z - V.cz, d = dx * V.fx + dy * V.fy + dz * V.fz;
    if (d < .7) return null;
    return { x: CX + jx + FOC * (dx * V.rx + dy * V.ry) / d, y: CY + jy - FOC * (dx * V.ux + dy * V.uy + dz * V.uz) / d, d, s: FOC / d };
  }
  const WALL = 4, STAND = 9, WX0 = -WALL, WX1 = BM.L + WALL, WY0 = -WALL, WY1 = BM.W + WALL;     // the stands: 4 m behind the lines, 9 m high
  const K = { g1: col("#2f8f41"), g2: col("#287f39"), g1b: col("#37a04c"), g2b: col("#236f36"), off: col("#1c5a2b"), track: col("#39415a"), line: col("#e9f5e9"),
    board: col("#0d47a1"), boardInk: col("#e8f1ff"), sky0: col("#111c40"), sky1: col("#0a1230"), sky2: col("#050a1c"), star: col("#9fb0e6"), out: col("#03060d"),
    ink: col("#0a0f1e"), white: col("#f7f9ff"), net: col("#e9f1ff"), wood: col("#f4f7ff"), black: col("#000000") };
  function wallAt(dx, dy, dz) {              // a line of sight that does not end on the grass: the stands, or the night sky above them
    let t = 1e9, side = 0, k;
    if (dx > 1e-6) { k = (WX1 - V.cx) / dx; if (k > 0) { t = k; side = 1; } } else if (dx < -1e-6) { k = (WX0 - V.cx) / dx; if (k > 0) { t = k; side = 2; } }
    if (dy > 1e-6) { k = (WY1 - V.cy) / dy; if (k > 0 && k < t) { t = k; side = 3; } } else if (dy < -1e-6) { k = (WY0 - V.cy) / dy; if (k > 0 && k < t) { t = k; side = 4; } }
    if (side) {                              // (a stand the camera itself is standing in is never met: only the far side of each wall is looked for)
      const x = V.cx + dx * t, y = V.cy + dy * t, z = V.cz + dz * t;
      if ((side < 3 ? y > WY0 - .01 && y < WY1 + .01 : x > WX0 - .01 && x < WX1 + .01) && z <= STAND) {
        if (z < 0) return K.out;
        const u = (side === 1 ? y : side === 2 ? -y : side === 3 ? -x : x) + side * 9.5 + 200;      // along the wall, from left to right as you look at it
        if (z < 1) { const q = u % 6.86; return z > .3 && z < .72 && ((q > .85 && q < 2.15) || (q > 2.43 && q < 2.86)) ? K.boardInk : K.board; }      // the boards along the front
        let v = STAND - z;
        if (cheer > .05 && settings.motion) v += Math.abs(Math.sin(clock * 11 + Math.floor(u * .875) * .7)) * cheer * .28;       // a goal: the crowd is on its feet
        return crowdPx[((v * 7 | 0) & 63) * 256 + ((u * 7 | 0) & 255)];
      }
    }
    const el = dz / (Math.hypot(dx, dy) || 1e-6);     // how steeply the line of sight climbs
    if (el < 0) return K.out;
    const a = Math.atan2(dy, dx) * 236 | 0, e = el * 236 | 0;
    if ((((a * 73856093) ^ (e * 19349663)) >>> 0) % 421 === 0) return K.star;      // stars keep their place in the sky, so they wheel when the camera turns
    return el < .2 ? K.sky0 : el < .45 ? K.sky1 : K.sky2;
  }
  function scene() {                         // the ground and whatever stands round it
    const L = BM.L, W = BM.W, cy = W / 2, cxs = CX + jx, cys = CY + jy, sdx = V.rx / FOC, sdy = V.ry / FOC;
    for (let sy = TOP; sy < 160; sy++) {
      const ys = (cys - sy) / FOC, b0x = V.fx + ys * V.ux, b0y = V.fy + ys * V.uy, dz = V.fz + ys * V.uz;
      let dx = b0x - cxs * sdx, dy = b0y - cxs * sdy, o = sy * 256;
      if (dz > -1e-3) { for (let sx = 0; sx < 256; sx++, dx += sdx, dy += sdy) px[o++] = wallAt(dx, dy, dz); continue; }
      const t = -V.cz / dz, ax = t * sdx, ay = t * sdy;                   // one pixel to the right is this far along the ground…
      const ys2 = ys - 1 / FOC, t2 = -V.cz / (V.fz + ys2 * V.uz), rdx = t2 * (V.fx + ys2 * V.ux) - t * b0x, rdy = t2 * (V.fy + ys2 * V.uy) - t * b0y;      // …and one row down is this far
      // A line is 20 cm wide, and never thinner than a pixel, however far away it is (or it would flicker in and out).
      const wx = Math.max(.1, .55 * Math.max(Math.abs(ax), Math.abs(rdx))), wy = Math.max(.1, .55 * Math.max(Math.abs(ay), Math.abs(rdy)));
      const near = Math.max(Math.abs(ax), Math.abs(ay), Math.abs(rdx), Math.abs(rdy)) < .3;
      let gx = V.cx + t * dx, gy = V.cy + t * dy;
      for (let sx = 0; sx < 256; sx++, gx += ax, gy += ay, dx += sdx, dy += sdy, o++) {
        if (gx < WX0 || gx > WX1 || gy < WY0 || gy > WY1) { px[o] = wallAt(dx, dy, dz); continue; }
        if (gx < -wx || gx > L + wx || gy < -wy || gy > W + wy) { px[o] = gx < WX0 + 1.2 || gx > WX1 - 1.2 || gy < WY0 + 1.2 || gy > WY1 - 1.2 ? K.track : K.off; continue; }
        const ex = gx < L / 2 ? gx : L - gx, dyc = gy > cy ? gy - cy : cy - gy;       // how far from the nearer goal line, and from the middle of the pitch
        let c = 0;
        if (ex < wx || Math.abs(gx - L / 2) < wx || gy < wy || W - gy < wy) c = K.line;                    // goal lines, halfway line, touchlines
        else if (ex < 9.5 + wx && dyc < 9 + wy) {                                                         // the two areas, and the spot
          if (Math.abs(ex - 9.5) < wx || Math.abs(dyc - 9) < wy) c = K.line;
          else if (dyc < 5 + wy && ex < 3.5 + wx && (Math.abs(ex - 3.5) < wx || Math.abs(dyc - 5) < wy)) c = K.line;
          else if (Math.abs(ex - 7) < Math.max(.16, wx) && dyc < Math.max(.16, wy)) c = K.line;
        } else {
          const qx = gx - L / 2, qy = gy - cy, r2 = qx * qx + qy * qy;
          if (r2 < 32) {                                                                                  // the centre circle
            const r = Math.sqrt(r2);
            if (r < .32) c = K.line;
            else { const nx = qx / r, ny = qy / r; if (Math.abs(r - 4.5) < Math.max(.1, .55 * Math.max(Math.abs(ax * nx + ay * ny), Math.abs(rdx * nx + rdy * ny)))) c = K.line; }
          }
        }
        if (!c) {                                                                                         // grass, mown in stripes 4 m wide; close up you see the tufts
          const st = (gx * .25 | 0) & 1;
          c = st ? K.g1 : K.g2;
          if (near && (((gx * 2 | 0) * 7919 + (gy * 2 | 0) * 104729) & 31) === 0) c = st ? K.g1b : K.g2b;
        }
        px[o] = c;
      }
    }
  }
  function seg(xa, ya, xb, yb, c, a, w) {    // a straight run of pixels (a < 1: see-through)
    if ((xa < 0 && xb < 0) || (xa > 255 && xb > 255) || (ya < TOP && yb < TOP) || (ya > 159 && yb > 159)) return;
    const n = Math.min(600, Math.ceil(Math.max(Math.abs(xb - xa), Math.abs(yb - ya)))) || 1;
    for (let i = 0; i <= n; i++) {
      const x = Math.round(xa + (xb - xa) * i / n), y = Math.round(ya + (yb - ya) * i / n);
      if (a < 1) tint(x, y, c, a); else if (w > 1) box(x - (w >> 1), y - (w >> 1), w, w, c); else if (x >= 0 && x < 256 && y >= TOP && y < 160) px[y * 256 + x] = c;
    }
  }
  function line3(x1, y1, z1, x2, y2, z2, c, a = 1, w = 1) {      // a straight line between two spots in the stadium
    const d1 = (x1 - V.cx) * V.fx + (y1 - V.cy) * V.fy + (z1 - V.cz) * V.fz, d2 = (x2 - V.cx) * V.fx + (y2 - V.cy) * V.fy + (z2 - V.cz) * V.fz, N = .75;
    if (d1 < N && d2 < N) return;
    if (d1 < N) { const k = (N - d1) / (d2 - d1); x1 += (x2 - x1) * k; y1 += (y2 - y1) * k; z1 += (z2 - z1) * k; }        // the part behind the camera is cut off
    else if (d2 < N) { const k = (N - d2) / (d1 - d2); x2 += (x1 - x2) * k; y2 += (y1 - y2) * k; z2 += (z1 - z2) * k; }
    const p = proj(x1, y1, z1), q = proj(x2, y2, z2);
    if (p && q) seg(p.x, p.y, q.x, q.y, c, a, w);
  }
  function blob(cx, cy, rx, ry, c, a) {      // a filled oval (a < 1: see-through, for shadows)
    for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) {
      const ux = (x - cx) / rx, uy = (y - cy) / ry;
      if (ux * ux + uy * uy <= 1) { if (a < 1) tint(x, y, c, a); else if (x >= 0 && x < 256 && y >= TOP && y < 160) px[y * 256 + x] = c; }
    }
  }
  function shadow(x, y, rad) { const p = proj(x, y, 0); if (p && p.x > -20 && p.x < 276) { const rx = Math.max(1.2, p.s * rad); blob(Math.round(p.x), Math.round(p.y), rx, Math.max(.8, rx * Math.min(1, V.cz / p.d)), K.black, .3); } }
  function ballDraw() {
    const b = m.ball;
    for (let i = 0; i < trail.length; i++) { const q = proj(trail[i][0], trail[i][1], trail[i][2] + .22); if (q) tint(Math.round(q.x), Math.round(q.y), K.white, .12 + i * .1); }      // a streak behind a hard shot
    const p = proj(b.x, b.y, b.z + .22); if (!p) return;
    const r = Math.max(1.5, Math.min(9, p.s * .26)), x = Math.round(p.x), y = Math.round(p.y), lit = m.flowT > 0 && b.last === 0 ? col("#a5f3fc") : K.white;
    if (r < 2.2) { box(x - 2, y - 1, 5, 3, K.ink); box(x - 1, y - 2, 3, 5, K.ink); box(x - 1, y - 1, 3, 3, lit); box(x + Math.round(Math.cos(b.spin)), y + Math.round(Math.sin(b.spin)), 1, 1, col("#1b2440")); }
    else { blob(x, y, r + 1, r + 1, K.ink, 1); blob(x, y, r, r, lit, 1); const d = Math.max(1, Math.round(r * .45)); box(x + Math.round(Math.cos(b.spin) * r * .5) - (d >> 1), y + Math.round(Math.sin(b.spin) * r * .5) - (d >> 1), d, d, col("#1b2440")); }
  }
  function goal3(left, withBall) {           // a goal: frame and net, each line put where the camera sees it
    const gx = left ? 0 : BM.L, s = left ? -1 : 1, ya = BM.W / 2 - BM.GH, yb = BM.W / 2 + BM.GH, H = BM.BAR, t = netT[left ? 0 : 1];
    const bx = gx + s * (BM.NET + (t < 1.2 && settings.motion ? Math.sin(t * 30) * Math.exp(-t * 4) * .4 : 0)), A = .42;      // the back of the net shakes when a ball has gone in
    const back = () => { for (let i = 0; i <= 8; i++) line3(bx, ya + i * (yb - ya) / 8, 0, bx, ya + i * (yb - ya) / 8, H, K.net, A); for (let i = 1; i <= 4; i++) line3(bx, ya, H * i / 4, bx, yb, H * i / 4, K.net, A); };
    const sides = () => { for (const y of [ya, yb]) { for (let i = 1; i <= 2; i++) line3(gx + (bx - gx) * i / 3, y, 0, gx + (bx - gx) * i / 3, y, H, K.net, A); for (let i = 1; i <= 4; i++) line3(gx, y, H * i / 4, bx, y, H * i / 4, K.net, A); } };
    const roof = () => { for (let i = 1; i <= 2; i++) line3(gx + (bx - gx) * i / 3, ya, H, gx + (bx - gx) * i / 3, yb, H, K.net, A); for (let i = 1; i <= 7; i++) line3(gx, ya + i * (yb - ya) / 8, H, bx, ya + i * (yb - ya) / 8, H, K.net, A); };
    const frame = () => { const p = proj(gx, BM.W / 2, 0), w = p ? Math.max(1, Math.min(3, Math.round(p.s * .13))) : 1; line3(gx, ya, 0, gx, ya, H, K.wood, 1, w); line3(gx, yb, 0, gx, yb, H, K.wood, 1, w); line3(gx, ya, H, gx, yb, H, K.wood, 1, w); };
    // the far parts first: seen from the pitch that is the back of the net, seen from behind the goal it is the frame
    if ((V.cx - gx) * s > 0) { frame(); roof(); sides(); if (withBall) ballDraw(); back(); }
    else { back(); sides(); roof(); if (withBall) ballDraw(); frame(); }
  }
  function mark(x, y, z, colour, who) {      // an arrow at the edge of the picture for something that is outside it
    const dx = x - V.cx, dy = y - V.cy, dz = z - V.cz, d = dx * V.fx + dy * V.fy + dz * V.fz, rx = dx * V.rx + dy * V.ry, up = dx * V.ux + dy * V.uy + dz * V.uz;
    let sx = d > .7 ? CX + FOC * rx / d : null, sy = d > .7 ? CY - FOC * up / d : null;
    if (sx !== null && sx >= 2 && sx <= 253 && sy >= TOP + 2 && sy <= 157) return;
    // which way to it? Straight from the middle of the picture. (Something behind the camera lies below the picture.)
    let vx = d > .7 ? sx - CX : rx, vy = d > .7 ? sy - CY : -up; const l = Math.hypot(vx, vy) || 1; vx /= l; vy /= l;
    const k = Math.min(vx > 0 ? (250 - CX) / vx : vx < 0 ? (5 - CX) / vx : 1e9, vy > 0 ? (154 - CY) / vy : vy < 0 ? (TOP + 6 - CY) / vy : 1e9);
    const ex = Math.round(CX + vx * k), ey = Math.round(CY + vy * k), flat = Math.abs(ex - 5) < 2 || Math.abs(ex - 250) < 2, side = flat ? (ex < 128 ? "left" : "right") : ey < 80 ? "top" : "bottom";
    box(ex - 5, ey - 5, 11, 11, K.ink);
    for (let i = 0; i < 4; i++) {            // a small triangle whose point shows the way
      if (side === "left") box(ex + 2 - i, ey - 4 + i, 1, 9 - i * 2, colour); else if (side === "right") box(ex - 2 + i, ey - 4 + i, 1, 9 - i * 2, colour);
      else if (side === "top") box(ex - 4 + i, ey + 2 - i, 9 - i * 2, 1, colour); else box(ex - 4 + i, ey - 2 + i, 9 - i * 2, 1, colour);
    }
    edge.push({ who, side, x: ex, y: ey });
  }
  function draw() {
    const t0 = performance.now(), b = m.ball, me = m.P[0], cyc = BM.W / 2;
    jx = shake > 0 && settings.motion ? Math.round((Math.random() - .5) * shake * 4) : 0; jy = shake > 0 && settings.motion ? Math.round((Math.random() - .5) * shake * 4) : 0;
    camSet(); scene(); edge = [];
    for (const [x, y] of [[WX0, WY0], [WX1, WY0], [WX0, WY1], [WX1, WY1]]) {                  // four floodlights, one in each corner
      const p = proj(x, y, 16); if (!p) continue;
      line3(x, y, STAND, x, y, 16, col("#2b3350"), 1, 1);
      const w = Math.max(2, Math.round(p.s * 1.6)), h = Math.max(1, Math.round(p.s * .8)), lx = Math.round(p.x), ly = Math.round(p.y);
      for (let yy = -h - 1; yy <= h + 1; yy++) for (let xx = -w - 1; xx <= w + 1; xx++) tint(lx + xx, ly + yy, col("#dbe7ff"), .22);
      box(lx - w + 1, ly - h + 1, w * 2 - 1, h * 2 - 1, col("#f3f7ff"));
    }
    const inNet = m.phase === "goal" && (b.x < 0 || b.x > BM.L) ? (b.x < 0 ? 0 : 1) : -1;      // a ball lying in a net is painted with that goal, between its net and its frame
    for (const left of [true, false]) if ((V.cx - (left ? 0 : BM.L)) * (left ? -1 : 1) <= 0) goal3(left, inNet === (left ? 0 : 1));      // a goal seen from the pitch is behind everybody
    for (const p of m.P) shadow(p.x, p.y, .5);
    if (inNet < 0) shadow(b.x, b.y, .22);
    if (m.phase === "play" || m.phase === "intro") {                                          // the ring under your own player, and marks round the team-mate a pass would go to
      const c = col(card.color);
      for (let a = 0; a < 20; a += 2) line3(me.x + Math.cos(a / 20 * 6.2832) * .95, me.y + Math.sin(a / 20 * 6.2832) * .95, 0, me.x + Math.cos((a + 1) / 20 * 6.2832) * .95, me.y + Math.sin((a + 1) / 20 * 6.2832) * .95, 0, c);      // a dashed ring on the grass
      const q = b.owner === 0 ? bmPassTarget(m, inp) : null;
      if (q) for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = proj(q.x + (V.rx * i + V.hx * j * .6) * .9, q.y + (V.ry * i + V.hy * j * .6) * .9, 0); if (p) box(p.x - (i < 0 ? 0 : 1), p.y, 2, 1, K.white); }
    }
    const list = [];
    for (const p of m.P) { const q = proj(p.x, p.y, 0); if (q && q.x > -24 && q.x < 280 && q.y > TOP - 4 && q.y < 220) list.push({ d: q.d, p, q }); }
    if (inNet < 0) { const q = proj(b.x, b.y, 0); if (q) list.push({ d: q.d - .05, ball: true }); }
    list.sort((a, c) => c.d - a.d);                                                           // the far ones first
    for (const it of list) {
      if (it.ball) { ballDraw(); continue; }
      const p = it.p, q = it.q, v = Math.hypot(p.vx, p.vy), flat = p.lunge > 0 || p.down > 0 || (p.role === "gk" && p.dive > 0 && v > 2.5);
      const al = p.fx * V.hx + p.fy * V.hy, sd = p.fx * V.rx + p.fy * V.ry;                   // which way he faces, as the camera sees it: away from it, or across the picture
      const face = Math.abs(sd) > Math.abs(al) * 1.2 ? (sd > 0 ? 0 : 2) : al > 0 ? 3 : 1;
      const happy = m.phase === "goal" && (m.kick === 1) === (p.team === 0), sad = m.phase === "goal" && !happy, k = q.s * .138;
      bmFigure(pen, Math.round(q.x), Math.round(q.y) - (happy && settings.motion ? Math.round(Math.abs(Math.sin(clock * 9 + p.i)) * 2 * k) : 0), looks[p.i], {
        face: m.phase === "full" || happy ? 1 : face, step: v > .7 && !sad ? Math.floor(p.run * 1.6) % 4 : -1,
        pose: flat ? "flat" : happy ? "cheer" : p.kickT > .1 ? "kick" : "", s: (v > .5 ? p.vx * V.rx + p.vy * V.ry : sd) >= 0 ? 1 : -1 }, k);
    }
    for (const left of [true, false]) if ((V.cx - (left ? 0 : BM.L)) * (left ? -1 : 1) > 0) goal3(left, inNet === (left ? 0 : 1));       // a goal the camera stands behind is in front of everybody
    // above your player: the arrow, and the power bar while a shot is loading
    const top = proj(me.x, me.y, 2.0);
    if (top && top.x > 3 && top.x < 252 && top.y > TOP + 8) {
      const ax = Math.round(top.x), ay = Math.round(top.y) - 6 - (settings.motion ? Math.round(Math.abs(Math.sin(clock * 5))) : 0), ac = col(m.flowT > 0 ? "#22d3ee" : card.color);
      box(ax - 3, ay - 1, 7, 3, K.ink); box(ax - 2, ay + 1, 5, 2, K.ink); box(ax - 1, ay + 2, 3, 2, K.ink);
      box(ax - 2, ay, 5, 1, ac); box(ax - 1, ay + 1, 3, 1, ac); box(ax, ay + 2, 1, 1, ac);
      if (m.charging) {
        const w = 22, bx = Math.max(2, Math.min(256 - w - 2, ax - w / 2)), by = ay - 6, k = m.charge / 1.2;
        box(bx - 1, by - 1, w + 2, 5, K.ink); box(bx, by, w, 3, col("#334155"));
        box(bx + Math.round(w * .5 / 1.2), by, Math.round(w * .5 / 1.2), 3, col("#14532d"));                 // the good part of the bar
        box(bx, by, Math.round(w * k), 3, col(m.charge > 1 ? "#fb7185" : m.charge >= .5 ? "#4ade80" : "#fde047"));
      }
    }
    if (m.phase === "play" || m.phase === "intro" || m.phase === "dead") { mark(me.x, me.y, 1, col(card.color), "me"); mark(b.x, b.y, b.z + .22, K.white, "ball"); }
    for (const q of sparks) box(q.x, q.y, 2, 2, col(q.col));
    g.putImageData(img, 0, 0);
    // the bar along the top: clock, score, Flow
    g.fillStyle = "#04070f"; g.fillRect(0, 0, 256, TOP);
    const t = Math.ceil(m.time);
    blText(g, `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`, 3, 2, 1, m.time < 20 ? "#fb7185" : "#bfdbfe");
    blText(g, `YOU ${m.score[0]}-${m.score[1]} ${rival.replace(/^The /, "")}`, "c128", 2, 1, "#fff");
    for (let i = 0; i < 3; i++) { g.fillStyle = m.flowT > 0 ? "#22d3ee" : i < m.flow ? "#fbbf24" : "#27324f"; g.fillRect(232 + i * 7, 2, 5, 5); }
    blText(g, "FLOW", 213, 2, 1, m.flowT > 0 ? "#22d3ee" : "#7384ad");
    if (m.phase === "intro" && !banner) { g.fillStyle = "rgba(4,7,18,.55)"; g.fillRect(0, 58, 256, 30); blText(g, "KICK OFF", "c128", 62, 3, "#fff", "#0a0f1e"); blText(g, m.kick === 0 && m.score[0] + m.score[1] === 0 ? `FIRST TO ${BM.WIN} GOALS WINS` : `${m.score[0]} - ${m.score[1]}`, "c128", 80, 1, "#bfdbfe"); }
    if (banner && banner.life <= 1.2) blText(g, banner.sub ? `${banner.text} - ${banner.sub}` : banner.text, "c128", 24, 2, banner.col, "#0a0f1e");
    else if (banner) {
      const k = banner.text.length > 7 ? 3 : 4, pop = settings.motion ? Math.round(Math.max(0, 1 - banner.t * 5) * 5) : 0, h = 5 * k + (banner.sub ? 14 : 6);
      g.fillStyle = "rgba(4,7,18,.6)"; g.fillRect(0, 62 - pop, 256, h);
      blText(g, banner.text, "c128", 65 - pop, k, banner.col, "#0a0f1e");
      if (banner.sub) blText(g, banner.sub, "c128", 65 - pop + 5 * k + 3, 1, "#e2e8f0");
    }
    if (m.phase === "full") {
      const c = bmCoins(m);
      g.fillStyle = "rgba(4,7,18,.6)"; g.fillRect(0, TOP, 256, 151);
      if (!done) {                                                 // the big letters stay until the result card comes up over the pitch
        blText(g, "FULL TIME", "c128", 30, 4, "#fff", "#0a0f1e"); blText(g, `${m.score[0]} - ${m.score[1]}`, "c128", 60, 5, c.win ? "#4ade80" : c.draw ? "#fde047" : "#fb7185", "#0a0f1e");
        blText(g, c.win ? "YOU WIN!" : c.draw ? "DRAW" : `${rival} WIN`, "c128", 96, 2, "#e2e8f0", "#0a0f1e");
      }
    }
    if (paused) { g.fillStyle = "rgba(4,7,18,.6)"; g.fillRect(0, TOP, 256, 151); blText(g, "PAUSED", "c128", 66, 4, "#fff", "#0a0f1e"); blText(g, "PRESS P TO GO ON", "c128", 92, 1, "#bfdbfe"); }
    screen.imageSmoothingEnabled = false; screen.drawImage(sheet, 0, 0, cv.width, cv.height);
    cost += (performance.now() - t0 - cost) * .1;
  }
  /* ----- the camera's work (v12) ----- */
  function camMove(dt) {
    const b = m.ball, me = m.P[0], L = BM.L, W = BM.W, lively = settings.motion;
    cam.turn += (cam.turning + (keys.KeyX || keys.Period ? 1 : 0) - (keys.KeyZ || keys.Comma ? 1 : 0)) * dt * 2.2;
    // where to look: at the ball, leaning towards your player
    let fx = b.x + bmClamp((me.x - b.x) / 2, -9, 9), fy = b.y + bmClamp((me.y - b.y) / 2, -6, 6), yaw = -Math.PI / 2, tilt = .5, dist = 30;
    if (cam.mode === "striker") {            // behind your striker. With the ball he looks at the goal he attacks; the further away the ball is, the more he looks at the ball
      const tb = Math.hypot(b.x - me.x, b.y - me.y) || 1, k = b.owner === 0 ? 0 : bmClamp((tb - 5) / 12, 0, .9), gx = L + 3 - me.x, gy = (W / 2 - me.y) * .5, gl = Math.hypot(gx, gy) || 1;
      yaw = Math.atan2(gy / gl * (1 - k) + (b.y - me.y) / tb * k, gx / gl * (1 - k) + (b.x - me.x) / tb * k);
      tilt = .4; dist = 13.5; fx = me.x + Math.cos(yaw + cam.turn) * 5; fy = me.y + Math.sin(yaw + cam.turn) * 5;
    } else if (cam.mode === "sky") { tilt = 1.02; dist = 38; fx = bmClamp(fx, 14, L - 14); fy = W / 2 + (fy - W / 2) * .35; }      // from high up: the whole width, most of the length
    else {                                   // like on television: a camera on the long side that swings round to follow the play
      fx = bmClamp(fx, 7, L - 7); fy = W / 2 + (fy - W / 2) * .6 + 1.5;
      if (lively) yaw += (fx - L / 2) / (L / 2) * .5;
    }
    yaw += cam.turn;
    if (m.phase === "goal" || m.phase === "full") {
      if (lively) cam.spin += dt * (m.phase === "goal" ? 2.5 : .3);                  // a goal: once right round the scorer; full time: a slow turn round the pitch
      yaw += cam.spin;
      if (m.phase === "goal") {              // (it looks at a spot 7 m beyond him, so that he dances under the big letters and not behind them)
        const p = scorer >= 0 ? m.P[scorer] : b;
        fx = bmClamp(p.x, 3, L - 3) + Math.cos(yaw) * 7; fy = p.y + Math.sin(yaw) * 7; tilt = .42; dist = 17;
      } else { fx = L / 2; fy = W / 2; tilt = .62; dist = 37; }
    } else cam.spin = 0;
    const k = lively ? 1 - Math.exp(-dt * 4.5) : 1, ky = lively ? 1 - Math.exp(-dt * (cam.mode === "striker" ? 3.2 : 6)) : 1;
    cam.fx += (fx - cam.fx) * k; cam.fy += (fy - cam.fy) * k; cam.tilt += (tilt - cam.tilt) * k; cam.dist += (dist - cam.dist) * k;
    cam.yaw = wrap(cam.yaw + wrap(yaw - cam.yaw) * ky);                              // always the short way round
    // "Up" on the keys or the stick runs away from the camera. On television and from the sky that way stays put while the
    // camera swings after the ball; behind the striker it is wherever the camera looks at that moment.
    cam.ctrl = cam.mode === "striker" ? cam.yaw : -Math.PI / 2 + cam.turn;
    // a streak behind a ball that is flying fast
    if (b.owner < 0 && Math.hypot(b.vx, b.vy) > 11 && m.phase === "play") { trail.push([b.x, b.y, b.z]); if (trail.length > 5) trail.shift(); } else if (trail.length) trail.shift();
  }
  function nextCam() {
    cam.mode = CAMS[(CAMS.findIndex((c) => c[0] === cam.mode) + 1) % CAMS.length][0]; cam.turn = 0;
    write("sgBLCam", cam.mode); camEl.querySelector("#bmCam").textContent = "CAMERA: " + camName();
    say("CAMERA: " + camName(), "#bfdbfe", "", .9);
  }
  function frame(now) {
    if (stopped || currentGame !== "bluelock" || !cv.isConnected) return;
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
    const k = Math.max(1, Math.min(6, Math.ceil(cv.clientWidth * (window.devicePixelRatio || 1) / 256)));     // whole-number zoom keeps every pixel square
    if (k !== scale) { scale = k; cv.width = 256 * k; cv.height = 160 * k; }
    if (!paused) {
      // v12: right and left go across the picture, up runs away from the camera — whichever way the camera has been turned
      const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0) + pad.x, ky = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0) + pad.y;
      const hx = Math.cos(cam.ctrl), hy = Math.sin(cam.ctrl);
      inp.mx = -kx * hy - ky * hx; inp.my = kx * hx - ky * hy;
      if (Math.abs(inp.mx) < 1e-9) inp.mx = 0; if (Math.abs(inp.my) < 1e-9) inp.my = 0;
      inp.shoot = !!(keys.Space || keys.KeyJ || pad.shoot); inp.pass = !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyE || keys.KeyK || pad.pass);
      for (acc += dt; acc >= BM.DT; acc -= BM.DT) { bmStep(m, inp, BM.DT); if (m.ev.length) events(); }      // the match runs in small equal steps, however fast the screen is
      clock += dt; cheer = Math.max(0, cheer - dt * .4); shake = Math.max(0, shake - dt * 3); netT[0] += dt; netT[1] += dt;
      if (banner && (banner.t += dt) > banner.life) banner = null;
      for (const q of sparks) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 60 * dt; q.life -= dt; }
      sparks = sparks.filter((q) => q.life > 0);
      if (cheer > .5 && settings.motion && sparks.length < 60) sparks.push({ x: Math.random() * 256, y: 10, vx: (Math.random() - .5) * 20, vy: 20 + Math.random() * 30, life: 2.5, col: ["#fde047", "#22d3ee", "#fb7185", "#4ade80"][rand(0, 3)] });
      camMove(dt);
      if (m.phase === "full" && !done && m.pt > 1.4) finish();
      hud();
    }
    draw();
    if (window.__sgBlWatch) window.__sgBlWatch({ mode: "match", phase: m.phase, score: m.score.slice(), time: m.time, charge: m.charge, flow: m.flow, owner: m.ball.owner, m, paused,      // the test scripts follow (and steer) the match through this
      cam: { mode: cam.mode, yaw: cam.yaw, turn: cam.turn, tilt: cam.tilt, dist: cam.dist, ctrl: cam.ctrl, x: V.cx, y: V.cy, z: V.cz }, edge, cost,
      at: (x, y, z) => { const p = proj(x, y, z || 0); return p ? { x: p.x, y: p.y, d: p.d, s: p.s } : null; } });
  }

  /* ----- controls ----- */
  const CODES = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyA", "KeyD", "KeyW", "KeyS", "Space", "KeyJ", "KeyK", "KeyE", "ShiftLeft", "ShiftRight", "KeyZ", "KeyX", "Comma", "Period"];
  window.addEventListener("keydown", (e) => {
    if (currentGame !== "bluelock" || done || e.target.closest?.("input,textarea,select")) return;
    if (e.code === "KeyP" && !e.repeat) { paused = !paused; last = 0; return; }
    if (e.code === "KeyC" && !e.repeat) { nextCam(); return; }
    if (CODES.includes(e.code)) { e.preventDefault(); keys[e.code] = true; }
  }, sig);
  window.addEventListener("keyup", (e) => { if (CODES.includes(e.code)) keys[e.code] = false; }, sig);
  window.addEventListener("blur", () => { for (const k of Object.keys(keys)) keys[k] = false; }, sig);          // keys do not stay "held" when the window loses the keyboard
  document.addEventListener("visibilitychange", () => { last = 0; for (const k of Object.keys(keys)) keys[k] = false; }, sig);
  const stick = padEl.querySelector("#bmStick"), knob = stick.firstElementChild;
  const steer = (e) => {
    const r = stick.getBoundingClientRect(), R = r.width / 2, dx = (e.clientX - r.left - R) / (R * .62), dy = (e.clientY - r.top - R) / (R * .62), l = Math.hypot(dx, dy);
    pad.x = l > 1 ? dx / l : dx; pad.y = l > 1 ? dy / l : dy;
    if (l < .18) pad.x = pad.y = 0;
    knob.style.transform = `translate(${pad.x * R * .62}px,${pad.y * R * .62}px)`;
  };
  let stickId = null;
  stick.addEventListener("pointerdown", (e) => { e.preventDefault(); stickId = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch {} steer(e); }, sig);
  stick.addEventListener("pointermove", (e) => { if (e.pointerId === stickId) steer(e); }, sig);
  for (const ev of ["pointerup", "pointercancel"]) stick.addEventListener(ev, (e) => { if (e.pointerId !== stickId) return; stickId = null; pad.x = pad.y = 0; knob.style.transform = ""; }, sig);
  for (const [id, key] of [["#bmShoot", "shoot"], ["#bmPass", "pass"]]) {
    const btn = padEl.querySelector(id);
    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch {} pad[key] = true; btn.classList.add("on"); }, sig);
    for (const ev of ["pointerup", "pointercancel"]) btn.addEventListener(ev, () => { pad[key] = false; btn.classList.remove("on"); }, sig);
    btn.addEventListener("contextmenu", (e) => e.preventDefault(), sig);
  }
  // v12: drag the pitch sideways and the camera goes round it (the pitch follows the finger)
  let dragId = null, dragX = 0;
  cv.addEventListener("pointerdown", (e) => { if (done) return; dragId = e.pointerId; dragX = e.clientX; try { cv.setPointerCapture(e.pointerId); } catch {} }, sig);
  cv.addEventListener("pointermove", (e) => { if (e.pointerId !== dragId) return; cam.turn -= (e.clientX - dragX) / (cv.clientWidth || 256) * Math.PI * 1.1; dragX = e.clientX; }, sig);
  for (const ev of ["pointerup", "pointercancel"]) cv.addEventListener(ev, (e) => { if (e.pointerId === dragId) dragId = null; }, sig);
  for (const [id, way] of [["#bmTurnL", -1], ["#bmTurnR", 1]]) {
    const btn = camEl.querySelector(id);
    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch {} cam.turning = way; btn.classList.add("on"); }, sig);
    for (const ev of ["pointerup", "pointercancel"]) btn.addEventListener(ev, () => { cam.turning = 0; btn.classList.remove("on"); }, sig);
    btn.addEventListener("keydown", (e) => { if (e.key === "Enter") cam.turn += way * .35; }, sig);            // with the keyboard: a step at a time
    btn.addEventListener("contextmenu", (e) => e.preventDefault(), sig);
  }
  camEl.querySelector("#bmCam").addEventListener("click", nextCam, sig);
  log(`${escapeHTML(card.name)} leads Blue Lock against ${escapeHTML(rival)}. First to ${BM.WIN} goals — or whoever leads after ${Math.floor(BM.TIME / 60)}:${String(BM.TIME % 60).padStart(2, "0")}. ${BM_TRAIT[card.id] || ""}`);
  hud(); raf = requestAnimationFrame(frame);
  return () => { stopped = true; cancelAnimationFrame(raf); abort.abort(); padEl.remove(); camEl.remove(); };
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
    const x = p.x + subX - camX + B / 2, y = GY - p.y - B / 2;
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
  let subX = 0;                              // v11: how far the level has moved on since the last physics step (see draw)
  function draw() {
    const live = state === "play" && !paused;
    // v11: the level is drawn for the exact moment of the frame, not for the last physics step: no stutter on 90, 144 or 165 Hz screens
    subX = live ? GD.SPEED[p.sp] * acc : 0;
    const camX = p.x + subX - PX, hue = (def().hue + (p.x / L.endX) * 70) % 360;
    if (window.__sgDashWatch) window.__sgDashWatch({ state, camX, speed: GD.SPEED[p.sp] });                                    // the test scripts read where the level was drawn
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
  function draw(fresh = -1, merged = [], from = null) {   // v10: only the new tile pops in and only merged tiles bump. v11: and every tile that moved glides there (see below)
    board.innerHTML = grid.map((v, i) => `<div class="m2-cell${i === fresh ? " m2-new" : merged.includes(i) ? " m2-merge" : ""}" style="${v ? `background:${COLORS[v] || "#4ade80"};color:${v <= 4 ? "#dfe6ff" : "#fff"};font-size:${v >= 1024 ? "15px" : v >= 128 ? "17px" : "20px"}` : ""}">${v || ""}</div>`).join("");
    status.innerHTML = `Score: <b>${score}</b> · Biggest tile: <b>${Math.max(...grid)}</b> · Join tiles to reach <b>2048</b>!`;
    if (!from || settings.motion === false || !board.children[0].animate) return;
    const cells = board.children, stepX = cells[1].offsetLeft - cells[0].offsetLeft, stepY = cells[4].offsetTop - cells[0].offsetTop;
    for (let i = 0; i < 16; i++) {
      const s = from[i];
      if (s < 0 || s === i || !grid[i]) continue;
      cells[i].animate([{ transform: `translate(${((s % 4) - (i % 4)) * stepX}px,${(Math.floor(s / 4) - Math.floor(i / 4)) * stepY}px)` }, { transform: "none" }], { duration: 110, easing: "ease-out" });
    }
  }
  // One pure function does the sliding for every direction. Position 0 of each line is the wall the tiles slide towards.
  // v10 fix: "down" used to read its lines from the top, so pressing Down pushed the tiles UP.
  function slide(dir, src) {
    const at = (r, c) => dir === "left" ? r * 4 + c : dir === "right" ? r * 4 + 3 - c : dir === "up" ? c * 4 + r : (3 - c) * 4 + r;
    const out = Array(16).fill(0), merged = [], from = Array(16).fill(-1); let gained = 0;       // from[i]: the cell the tile now at i came from
    for (let r = 0; r < 4; r++) {
      const vals = [], cells = [], line = [], came = [];
      for (let c = 0; c < 4; c++) { const v = src[at(r, c)]; if (v) { vals.push(v); cells.push(at(r, c)); } }
      for (let i = 0; i < vals.length; i++) {
        if (vals[i] === vals[i + 1]) { gained += vals[i] * 2; merged.push(at(r, line.length)); line.push(vals[i] * 2); came.push(cells[i + 1]); i++; }      // of the two that join, the one with the longer way is shown travelling
        else { line.push(vals[i]); came.push(cells[i]); }
      }
      line.forEach((v, c) => { out[at(r, c)] = v; from[at(r, c)] = came[c]; });
    }
    return { out, gained, merged, from };
  }
  function move(dir) {
    if (done) return;
    const res = slide(dir, grid);
    if (res.out.join(",") === grid.join(",")) return;
    grid = res.out; score += res.gained;
    if (res.gained) Sound.play(520 + Math.log2(res.gained) * 25, .06);
    draw(addTile(), res.merged, res.from);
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
    // v11: the picture is drawn for the exact moment of the frame, not for the last physics step. Without this the gates
    // stutter on screens that do not run at 60 or 120 pictures a second (90 Hz phones, 144 Hz monitors).
    const sub = state === "play" ? acc : 0, ex = SPEED * sub, scroll2 = scroll + ex, birdY = bird.y + bird.vy * sub;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#070d24"); sky.addColorStop(1, "#16245a");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    for (const [x, y, s] of stars) { ctx.fillStyle = `rgba(255,255,255,${.35 + .3 * Math.sin(clock * 2 + x)})`; ctx.fillRect(x, y, s, s); }
    for (const [par, base, col] of [[.15, 150, "#101c48"], [.35, 96, "#0c153a"]]) {               // two layers of far-off towers drift by
      ctx.fillStyle = col;
      const off = (scroll2 * par) % 60;
      for (let i = -1; i < 8; i++) { const k = Math.floor(scroll2 * par / 60) + i, h = base * (.45 + (((k * 7919) % 7) + 7) % 7 / 11); ctx.fillRect(i * 60 - off, H - 8 - h, 44, h); }
    }
    for (const gate of pipes) {
      const p = { x: gate.x - ex, gy: gate.gy };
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
    ctx.fillStyle = "#1c2a63"; for (let x = -(scroll2 % 24); x < W; x += 24) ctx.fillRect(x, H - 5, 12, 2);
    // the bird: it tilts with its speed and its wing beats
    ctx.save(); ctx.translate(bird.x, birdY); ctx.rotate(Math.max(-.5, Math.min(1.2, bird.vy / 520)));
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
    if (window.__sgFlapWatch) window.__sgFlapWatch({ state, gate: pipes.length ? pipes[0].x - ex : null, bird: birdY });      // the test scripts read where things were drawn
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
    holes[i].innerHTML = emoji ? `<span class="mole-pop">${emoji}</span>` : "";      // v11: the mole rises out of its hole (the span carries the little animation)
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

/* v11: where does the sign-in server send a visitor after a sign-in link: the link in the mail after signing up, and the way
   back from Google? To this site only when the site's address is allowed in Supabase (as Site URL, or in the list of Redirect
   URLs). A new project sends everybody to http://localhost:3000 instead, a page that does not load.
   The test: ask the server to check a link that cannot be valid, with "then come back to this site" attached, and see where
   its answer leads. The question is asked from inside a small invisible frame that is only allowed to talk to the server and
   to this site, so the browser never even tries to reach that other address.
   Comes back with "yes", "no" or "unknown" (the answer could not be read, and nothing is claimed then). */
function linksComeBack() {
  return new Promise((done) => {
    if (!sb || !SITE_HOME) return done("unknown");
    const id = "sg-links-" + rand(100000, 999999), frame = document.createElement("iframe");
    const end = (r) => { clearTimeout(timer); removeEventListener("message", hear); frame.remove(); done(r); };
    const hear = (e) => { if (e.source === frame.contentWindow && e.data && e.data.id === id) end(["yes", "no"].includes(e.data.result) ? e.data.result : "unknown"); };
    const timer = setTimeout(() => end("unknown"), 15000);
    addEventListener("message", hear);
    const server = SUPABASE_URL.replace(/\/+$/, "");
    const ask = server + "/auth/v1/verify?type=signup&token=site-check&redirect_to=" + encodeURIComponent(SITE_HOME);
    const tag = "script";                                             // (the word is put together here so that this file can sit inside a page)
    frame.setAttribute("aria-hidden", "true"); frame.tabIndex = -1; frame.style.display = "none";
    frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; connect-src ${new URL(server).origin} ${location.origin}"><${tag}>
      var blocked = false; document.addEventListener("securitypolicyviolation", function () { blocked = true; });
      var say = function (result) { parent.postMessage({ id: ${JSON.stringify(id)}, result: result }, "*"); };
      fetch(${JSON.stringify(ask)}, { cache: "no-store", credentials: "omit" }).then(
        function (r) { say(!r.redirected ? "unknown" : r.url.indexOf(${JSON.stringify(SITE_HOME)}) === 0 ? "yes" : "no"); },
        function () { setTimeout(function () { say(blocked ? "no" : "unknown"); }, 200); });
    </${tag}>`;
    document.body.appendChild(frame);
  });
}

/* ---------- Online check (v11) ----------
   The site tests its own online parts and says in plain words which one is missing and where to switch it on.
   Anyone can run it (Settings → Online features). It shows nothing private. */
async function onlineCheck() {
  const out = $("#onlineCheckOut"), btn = $("#onlineCheckBtn"), rows = [];
  const add = (ok, title, fix, steps) => {     // ok: true = fine, false = something to fix, "note" = something this page cannot see; steps: offer the Google steps under it
    rows.push({ ok, title, fix: ok === true ? "" : fix, steps: ok !== true && !!steps });
    out.innerHTML = rows.map((r) => `<div class="check-row ${r.ok === "note" ? "note" : r.ok ? "ok" : "bad"}"><span class="check-mark" aria-hidden="true"${r.ok === "note" ? ' style="background:rgba(127,127,127,.24)"' : ""}>${r.ok === "note" ? "i" : r.ok ? "✓" : "✗"}</span><div><strong>${escapeHTML(r.title)}</strong>${r.fix ? `<span>${escapeHTML(r.fix)}</span>` : ""}${r.steps ? '<button type="button" class="btn btn-small check-steps" data-google-steps>Show me the steps</button>' : ""}</div></div>`).join("");
    return ok;
  };
  btn.disabled = true; out.innerHTML = '<div class="empty-state">Checking…</div>';
  try {
    if (!sb) return add(false, libMissing ? "The online library did not load" : "There is no server address and key in app.js",
      libMissing ? (BOXED ? "A preview window has no internet. Open the site in your own browser." : "You look offline. Reconnect and reload the page.")
                 : "Site owner: paste your project's address and its public key (the Publishable key) into lines 5 and 6 of app.js.");
    const host = SUPABASE_URL.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    const set = await authSettings(true);
    if (set?.failed === "net") return add(false, "The online server does not answer",
      `${host} cannot be reached. If your own internet works, the project is asleep or gone. Site owner: open supabase.com/dashboard. A free project is paused after about a week without visitors: press “Resume project”. If the project was deleted, make a new one and put its address and key into the first lines of app.js.`);
    if (set?.failed) return add(false, "The server refused the key in app.js",
      `It answered with error ${set.failed}. Site owner: in Supabase open Project Settings → API Keys, copy the Publishable key (it starts with sb_publishable_) and put it into line 6 of app.js. On an older project the “anon” key works too.`);
    add(true, "The online server answers");
    add(!!set?.external?.email, set?.external?.email ? "Email sign-in is switched on" : "Email sign-in is switched off", "Site owner: Supabase → Authentication → Sign In / Providers → Email.");
    // A project as Supabase hands it out asks every new email account to click a link in a mail first, and its built-in
    // mail service delivers that mail to the project's own team only. The server's public settings show the first half.
    if (set?.external?.email && set.mailer_autoconfirm === false) add("note", "A new email account waits for a confirmation mail",
      "Supabase's built-in mail service sends that mail only to the people in the project's own team, and only 2 mails an hour. Anybody else who tries to create an account is refused. Site owner, choose one. Either switch the confirmation off (Supabase → Authentication → Sign In / Providers → Email → Confirm email): accounts then work at once, and addresses are not checked. Or keep it on and connect a mail service of your own (Custom SMTP). This page cannot see whether you have done that. Google sign-in needs no mail.");
    add(!!set?.external?.google, set?.external?.google ? "Google sign-in is switched on" : "Google sign-in is switched off",
      "Nobody can use “Continue with Google” until the site owner has switched it on. That is done on two other websites, with the owner's own Google and Supabase accounts: three steps, and nothing in the site's files changes.", true);
    const back = await linksComeBack(), home = SITE_HOME.replace(/\/$/, "");
    if (back === "yes") add(true, "Sign-in links lead back to this site");
    // (The advice names the address of THIS page. On a copy of the site somewhere else, a preview or a test server, following it
    // would break sign-in on the real site, so the text says when to ignore it.)
    else if (back === "no") add(false, "Sign-in links do not lead back to this address",
      `After a sign-in link (the mail after signing up, the way back from Google) Supabase sends people somewhere else than ${home}. Site owner: if this is the address your players use, open Supabase → Authentication → URL Configuration, set Site URL to ${home} and press Save. A new project has http://localhost:3000 there, a page that does not load. If you are looking at a copy of the site at another address, this line is expected: change nothing.`, true);
    else add("note", "Where sign-in links lead could not be checked here",
      SITE_HOME ? `Look once by hand: Supabase → Authentication → URL Configuration. Site URL should be the address your players use (if that is this page: ${home}).`
                : "That can be checked on the published site only (an https:// address). There, Supabase → Authentication → URL Configuration → Site URL has to be the site's address.");
    for (const [table, what] of [["scores", "The leaderboard table"], ["saves", "The cloud-save table"], ["rooms", "The multiplayer server list"], ["coin_adjust", "The admin's SI Coins tool"]]) {
      let error = null;
      try { ({ error } = await sb.from(table).select("*").limit(1)); } catch (e) { error = e; }
      const there = !error || error.code === "42501" || /permission denied/i.test(error.message || "");   // "not for guests" still means the table is there
      add(there, what + (there ? " is ready" : " is missing"), "Site owner: run supabase-setup.sql (Supabase → SQL Editor → paste the whole file → Run). It is safe to run again.");
    }
    const live = await new Promise((done) => {
      const ch = sb.channel("sg-check-" + rand(100000, 999999));
      const t = setTimeout(() => { sb.removeChannel(ch); done(false); }, 8000);
      ch.subscribe((s) => { if (s === "SUBSCRIBED") { clearTimeout(t); sb.removeChannel(ch); done(true); } });
    });
    add(live, live ? "The live connection for multiplayer works" : "The live connection for multiplayer did not open", "No live connection within 8 seconds. Try again. If it stays like this, the project's Realtime service is off or the network blocks WebSockets.");
    if (sessionUser) add(cloud.state !== "error", cloud.state === "error" ? "Your progress is not reaching your account" : `Signed in as ${sessionUser.name}, and progress is saved to the account`, cloud.why + ".");
    else add(true, "You are not signed in — sign in to keep your progress in an account");
  } catch (e) { add(false, "The check itself failed", String(e?.message || e)); }
  finally { btn.disabled = false; }
}
 $("#onlineCheckBtn").addEventListener("click", onlineCheck);
 $("#onlineCheckOut").addEventListener("click", (e) => { if (e.target.closest("[data-google-steps]")) openGoogleHelp(); });

/* ---------- Google sign-in: the owner's steps (v12) ----------
   "Continue with Google" cannot be switched on from the site's files. Google wants every site to register with it, and Supabase
   has to be given what Google hands out. That is three steps on two other websites, with the owner's own accounts. This window
   lists them with the exact addresses to paste (wrong by one letter, and Google refuses), links straight to the right pages of
   this project, and ticks off the two steps whose result this page can see for itself. */
function googleHelpParts() {
  const ref = (/^https:\/\/([a-z0-9-]+)\.supabase\.co/i.exec(SUPABASE_URL) || [])[1] || "_";
  return { ref, site: SITE_HOME ? SITE_HOME.replace(/\/$/, "") : "the address of your site", origin: SITE_HOME ? location.origin : "the address of your site",
    callback: SUPABASE_URL.replace(/\/+$/, "") + "/auth/v1/callback", dash: (p) => `https://supabase.com/dashboard/project/${ref}/${p}` };
}
function openGoogleHelp() { openModal("googleHelpModal"); return googleHelpPaint(false); }
async function googleHelpPaint(fresh) {
  const box = $("#ghSteps"), g = googleHelpParts(), btn = $("#ghCheck");
  if (!sb) { box.innerHTML = `<div class="empty-state">${libMissing ? escapeHTML(offlineWhy("This")) : "There is no server address and key in app.js yet, so there is nothing to switch on."}</div>`; $("#ghNote").textContent = ""; return; }
  btn.disabled = true;
  if (!box.children.length || fresh) box.innerHTML = '<div class="empty-state">Checking…</div>';
  const set = await authSettings(fresh), back = await linksComeBack(), on = !!set?.external?.google, down = !!set?.failed;
  const mark = (ok) => `<span class="check-mark" aria-hidden="true"${ok === "note" ? ' style="background:rgba(127,127,127,.24)"' : ""}>${ok === "note" ? "i" : ok ? "✓" : "✗"}</span>`;
  const row = (ok, n, title, body) => `<div class="check-row ${ok === "note" ? "note" : ok ? "ok" : "bad"}" data-gh-step="${n}">${mark(ok)}<div><strong>${n}. ${title}</strong>${body}</div></div>`;
  const val = (label, v) => `<label class="gh-val">${label}<span><input type="text" readonly value="${escapeHTML(v)}"><button type="button" class="btn btn-small" data-copy-val>Copy</button></span></label>`;
  const link = (href, text) => `<a class="btn btn-small gh-link" href="${href}" target="_blank" rel="noopener">${text} ↗</a>`;
  box.innerHTML =
    row(back === "yes" ? true : back === "no" ? false : "note", 1, "Tell Supabase where the site lives",
      `<span>${back === "yes" ? "Done: after signing in, people are sent back to this site." : "On the page below, put this address into “Site URL” and press Save."}</span>${val("Site URL", g.site)}${link(g.dash("auth/url-configuration"), "Open URL Configuration in Supabase")}`) +
    row("note", 2, "Get a Client ID and a Client secret from Google",
      `<span>In Google's console choose a project, or make one. Fill in <b>Branding</b> (the name people will see). Under <b>Audience</b> choose External, then add your own Google address as a test user, or publish the app. Under <b>Data Access</b> add the scope “openid”. Then create a client of the type <b>Web application</b> with these two lines, exactly:</span>${val("Authorized JavaScript origin", g.origin)}${val("Authorized redirect URI", g.callback)}${link("https://console.cloud.google.com/auth/overview", "Open Google Auth Platform")}${link("https://console.cloud.google.com/auth/clients/create", "Create the client")}<span>Google then shows the Client ID and the Client secret. Leave that page open for step 3. (This page cannot see into Google, so this step never gets a tick.)</span>`) +
    row(down ? "note" : on, 3, "Switch Google on in Supabase",
      `<span>${on ? "Done: the Google provider is switched on." : "On the page below, switch “Enable Sign in with Google” on, paste the Client ID and the Client secret from step 2, and press Save."}</span>${link(g.dash("auth/providers?provider=Google"), "Open the Google provider in Supabase")}`);
  $("#ghNote").textContent = down ? "The online server does not answer right now, so steps 1 and 3 could not be looked at. Settings → Check online features says more."
    : on && back === "yes" ? "Steps 1 and 3 are done. Try it: close this window and press “Continue with Google”. If Google shows “redirect_uri_mismatch”, the redirect line in step 2 is not exactly the one above. If it shows “Error 403: access_denied”, the app is still in Testing and that Google account is not one of its test users."
    : "When you have done a step, press “Check again”.";
  btn.disabled = false;
}
 $("#ghCheck").addEventListener("click", () => googleHelpPaint(true));
 $("#adGoogleHelp").addEventListener("click", openGoogleHelp);
 $("#ghSteps").addEventListener("click", (e) => { const b = e.target.closest("[data-copy-val]"); if (b) copyVal(b); });
 $("#adSelf").addEventListener("click", async (e) => {
  if (e.target.closest("[data-ad-signin]")) { openModal("authModal"); setAuthMode("signin"); return; }
  const again = e.target.closest("[data-ad-check]");
  if (again) {                                                   // the owner says he has done it: look again, and let the two lists follow
    again.disabled = true; again.textContent = "Checking…";
    await renderAdminSelf(); renderLiveUsers(); renderGlobalPlayers();
    return;
  }
  const b = e.target.closest("[data-copy-val]"); if (b) copyVal(b);
});

/* ---------- Account UI & init ---------- */
function updateAccountUI() {
  const u = activeUser();
  $$("[data-auth-btn]").forEach(b => (b.textContent = u ? "Sign out" : "Sign in"));
  $("#sessionInfo").textContent = u ? `${u.name} · ${u.email || "local"} · ${u.provider === "google" ? "Google" : u.provider === "email" ? "email" : "demo"}` : "Guest session on this device.";
  renderAll(); // v9: was renderProfile() + renderLeaderboard() only, which left the previous profile's coins in the top bar
  $("#accountStatus").textContent = u ? `Signed in as ${u.name}.` : "You are playing as a guest.";
  $("#accountProvider").textContent = u?.provider === "google" ? "Google account" : u?.provider === "email" ? "Email account" : u ? "Local demo" : "Not signed in";
  cloudPaint();
  $("#authIntro").textContent = sb ? "Sign in and your SI Coins, passes and scores are kept in your account, on every device you use." : "Your SI Coins, passes and scores are saved per account on this device.";
  $("#authNote").textContent = sb ? "Real accounts — Google or email. Your progress follows you to any device. Staff? Type /admin."
    : libMissing ? (BOXED ? "Preview window: this starts a demo session that lasts until you close the window. Real accounts need the site opened in your own browser. Staff? Type /admin."
                          : "You look offline, so this starts a demo session on this device only. Real accounts need the internet. Staff? Type /admin.")
    : "Demo mode: paste your Supabase keys in app.js to enable accounts & multiplayer. Staff? Type /admin.";
  $("#authSubmit").textContent = sb ? (authMode === "signup" ? "Create account ↗" : "Sign in ↗") : "Start demo session ↗";
  // the admin page is open and somebody signed in or out: its first panel is about another account now. (Only then: this
  // function also runs when a save arrives from the account, and the panel must not be redrawn under the owner's hands
  // while he is copying its line.)
  if (currentPage === "admin" && adminSelfFor !== (sessionUser?.id || "")) setTimeout(renderAdminSelf, 0);
  heartbeat();
}
buildEmojiRow();
applySettings();
updateAccountUI();
renderAll();
if (hashPage() && hashPage() !== "home") goPage(hashPage()); // v9: open a section directly, e.g. index.html#chess

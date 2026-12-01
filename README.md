# Solli-Games

A games site that runs in the browser: 14 solo games, a Chess Arena with puzzles, a rating and a 3D board, multiplayer servers, a leaderboard, SI Coins and a shop.

**Play it:** https://solli-games.github.io

This is version 11.

## What is in this repository

| File | What it is |
|---|---|
| `index.html`, `style.css`, `app.js` | The whole site. There is no build step: these three files are the site. |
| `supabase-setup.sql` | The database setup for sign-in, saved progress, the leaderboard and the servers. It is not used by GitHub. You paste it into Supabase once (see below). |
| `.github/workflows/keep-awake.yml` | A small job that GitHub runs four times a day. It asks the database three small questions, so that Supabase does not pause the project, and it turns red when the server is down. See "Keep the online server awake" below. |
| `README.md` | This page. |

The solo games, the Chess Arena, the coins and the shop work with nothing else. Sign-in, saved progress, the leaderboard and the multiplayer servers need a Supabase project (free), set up as described below.

## Put a new version online

1. Open the repository on GitHub, press **Add file**, then **Upload files**.
2. Drop in `index.html`, `style.css`, `app.js`, `supabase-setup.sql` and `README.md`, and press **Commit changes**.
3. Wait about a minute, then open the site and reload it once.

All three site files must be from the same version. A new `app.js` with an old `index.html` does not work.

The keep-awake job is a sixth file, with two folders in its name. It is added once, in its own way: see "Keep the online server awake" below.

## One-time setup for the online features

Do these five steps in order. Steps 1 to 4 are done on other websites, not on GitHub.

### 1. Wake the Supabase project

Open https://supabase.com/dashboard and choose the project. If it says the project is paused, press **Resume project** and wait until it is running.

When this page was written, the address in `app.js` (`ojyohdubyqbzwrfubiza.supabase.co`) did not answer at all. That is what a paused project looks like from outside. While it is paused, sign-in, saves, the leaderboard and servers cannot work, whatever the code says.

If the project no longer exists, create a new one. Then press **Connect** at the top of the project page. It shows the project URL and the **Publishable key** (it starts with `sb_publishable_`). Put the URL into line 5 of `app.js` and the key into line 6, between the quotation marks. All keys are also listed under **Project Settings → API Keys**.

Never put a secret key (`sb_secret_...` or `service_role`) into `app.js`. Everybody can read that file, and a secret key opens the whole database.

**A date to remember.** The key in `app.js` today is an old-style `anon` key (a long one that starts with `eyJ`). Supabase has announced that it is phasing this kind of key out in early 2027. Before then, or as soon as the check in step 5 says "The server refused the key in app.js", replace line 6 with the Publishable key. The address in line 5 stays as it is. On an older project you may have to press **Create new API keys** on the API Keys page first.

### 2. Run the database setup

In Supabase open **SQL Editor**, press **New query**, paste all of `supabase-setup.sql`, and press **Run**.

It is safe to run again at any time. It creates what is missing and leaves existing players, scores and saves alone.

### 3. Tell Supabase where the site lives

In Supabase open **Authentication → URL Configuration** and set **Site URL** to:

```
https://solli-games.github.io
```

Without this, a visitor who signs in with Google is sent to a dead address afterwards, because a new project starts with the Site URL `http://localhost:3000`.

### 4. Switch on Google sign-in

This step is only needed for the **Continue with Google** button. Email sign-in works without it.

1. Open https://console.cloud.google.com and create a project (or choose one).
2. Open **Google Auth Platform**. Fill in **Branding** (the name people see). Under **Audience** choose **External**, so that anyone with a Google account can sign in. While the app is in "Testing", only the test users you list there can sign in; publish it when you are ready.
3. Under **Data Access**, make sure these three scopes are listed: `openid`, `.../auth/userinfo.email` and `.../auth/userinfo.profile`. Add `openid` by hand if it is missing.
4. Under **Clients**, create a new OAuth client ID and choose **Web application**.
   - **Authorized JavaScript origins:** `https://solli-games.github.io`
   - **Authorized redirect URIs:** `https://ojyohdubyqbzwrfubiza.supabase.co/auth/v1/callback`
     (if you made a new Supabase project, use its address instead; Supabase shows the exact line on the Google provider page)
5. Press **Create** and copy the **Client ID** and the **Client secret**.
6. In Supabase open **Authentication → Sign In / Providers → Google** (older dashboards call it **Providers**), switch it on, paste the Client ID and the Client secret, and save.

### 5. Check it

Open the site, go to **Settings → Online features** and press **Check online features**. It runs eight checks and says, for each one that fails, what to do.

## Keep the online server awake

Supabase pauses a free project when its database gets too few requests in a week. Its own rule of thumb is "a few requests to the database each day". A site with few visitors does not reach that. Then sign-in, saves, the leaderboard and the servers stop until you press **Resume project**.

`.github/workflows/keep-awake.yml` is a small job that GitHub runs for you. On a public repository it costs nothing. Four times a day it reads the address and the key from lines 5 and 6 of `app.js`, and asks the database three small questions: the leaderboard, the list of open servers, and the table behind that list. It only reads. If you ever change the address or the key in `app.js`, the job follows by itself.

### Add it (once)

Do this after steps 1 and 2 above: the project must be running, and the setup file must have been run in it. If you add the job earlier, every run is red, and its page says which of the two is missing.

1. On GitHub press **Add file**, then **Create new file**.
2. Put this name into the name box, exactly, with the dot at the start and both slashes: `.github/workflows/keep-awake.yml`. You can paste it. GitHub turns each slash into a folder: afterwards `.github / workflows /` stands in front of the box and `keep-awake.yml` is in it. If that does not happen after pasting, empty the box and type the name by hand.
3. Paste the file and press **Commit changes**.
4. Open the **Actions** tab and click **Keep the online server awake** in the list on the left. If it is not in the list, the file is not in the right place: check its name.
5. Press **Run workflow**. A small box opens; press the green **Run workflow** button in it.
6. After about half a minute the run has a green tick. From then on GitHub starts it by itself.

### What the run tells you

- **Green tick:** the database answered all three questions.
- **Red X:** click the run. Its page says what is wrong and what to press. The reasons it knows: the project is paused or gone (step 1), the setup file was not run (step 2), the key in line 6 was refused, or a secret key is in `app.js`.

To get a mail when a run fails, open GitHub's **Settings → Notifications**, find **Actions** under "System", and choose **Email** with **Only notify for failed workflows**.

### What it cannot do

- **It cannot wake a paused project.** Only **Resume project** in Supabase can. A red run is how you find out.
- **It is not a promise.** Supabase does not publish an exact number. If Supabase still sends the mail "your project will be paused", the job is not enough for your project, and more visitors or a paid plan are the only sure ways.
- **GitHub switches a timed job off after 60 days in which nothing in the repository changed.** Putting a new version online starts the 60 days again. If it was switched off: **Actions**, **Keep the online server awake**, **Enable workflow**.
- GitHub sometimes starts a timed run late or skips one when it is busy. That is why the job runs four times a day and not once.

To stop it, open **Actions**, **Keep the online server awake**, press the **...** button and choose **Disable workflow**. Or delete the file.

## If something does not work

| What you see | Why | What to do |
|---|---|---|
| The check says "The online server does not answer" | The Supabase project is paused or gone | Step 1 |
| The check says "The server refused the key in app.js" | The key in line 6 is not the right one for this project, or it is an old-style `anon` key and Supabase no longer accepts those | Step 1: put the Publishable key into line 6 |
| A run of **Keep the online server awake** has a red X | The job could not get an answer from the database | Click the run. Its page names the reason and the fix |
| The Actions tab says the timed job was disabled | Nothing in the repository changed for 60 days | **Actions**, **Keep the online server awake**, **Enable workflow** |
| Multiplayer says "Can't reach the online server. Your internet looks fine, so the site's server is asleep or gone" | The same: the Supabase project is paused or gone | Step 1 |
| It works in your browser but not in a preview window or in the one-file version opened inside another app | Such windows have no internet access, so nothing online can load there | Open the real site in your own browser |
| "Google sign-in is not switched on for this site yet" | The Google provider is off in Supabase | Step 4 |
| After choosing a Google account you land on an empty page or on `localhost` | The Site URL is wrong | Step 3 |
| Google shows "redirect_uri_mismatch" | The redirect line in Google Cloud is not the Supabase callback address | Step 4, point 4 |
| Google shows "Error 403: access_denied" or "has not completed the Google verification process" | The Google app is still in "Testing" and this account is not one of its test users | Google Auth Platform → **Audience**: add the account under **Test users**, or press **Publish app** |
| "Not saved to your account yet" under your name | The `saves` table is missing, or the connection is down | Step 2, then wait: it tries again every 30 seconds |
| The site still looks like the old version | The browser kept the old files | Reload once or twice. On a phone, close the tab and open the site again |
| "3D needs WebGL" on the chess board | This browser has 3D graphics switched off | The board stays in 2D and everything works |

## What is new in version 11

**Accounts**

- **Google sign-in comes back to the site.** The button now tells Google where to return to, shows the account chooser, and says in plain words when Google is not switched on or when the trip did not finish.
- **Progress is saved in the account.** Coins, best scores, passes, history, the look of the site and the profile picture are stored with the account and follow the player to any device. Two devices that were both played on are merged: the higher number wins, every pass is kept. Progress made as a guest moves into a new account.
- A line under the player's name always says where the progress is: on this device, being saved, saved, or why it could not be saved yet.

**Multiplayer**

- **Servers that have gone away leave the list** within about 45 seconds. Before, a server whose host closed the tab stayed listed for up to two hours.
- **A lost connection is repaired.** Both players rejoin by themselves and the last move is sent again.
- **Chess Duel** is a new server game: full chess rules between the two players, with resignation.
- The leaderboard shows the real board to visitors who are not signed in.

**Chess**

- **A 2D / 3D switch above every chess board** (Chess Arena, puzzles and Chess Duel). The choice is remembered.
- **Lighting that moves.** A lamp follows the pointer or finger and circles slowly when left alone. The piece you pick up glows in the accent colour, a king in check glows red, and every piece casts a shadow that moves with the lamp.
- Drag to turn the board, drag up or down with a mouse to tilt it, **Reset view** to go back. Pieces glide, knights hop, captured pieces fade.
- The flat board is still there for the keyboard and for screen readers. Without WebGL the board stays in 2D.

**Blue Lock**

- **Rival Battle: a real four-a-side match**, still in pixel art. You are the striker for the whole match: run, pass, call for the ball, slide in, shoot. First to five goals wins, or whoever leads after 2:30.
- Hold the shoot button to load a shot and let go. Hold up or down as you let go to pick that corner. Too much power sends it over.
- The keepers come out, dive and push shots away. The four rival teams differ in strength. Good play fills the Flow meter; in Flow you are faster and steadier and goals pay one and a half times.
- On a phone a thumb stick and two buttons appear. Held sideways, they sit beside the pitch.
- **Striker Duel**, the penalty game from version 10, is still there. You choose between the two before picking a striker.

**Smoother games**

- **Sky Flap and Neon Dash** no longer stutter on screens that run at 90, 144 or 165 pictures a second. The picture is now drawn for the exact moment of each frame.
- **2048:** the tiles glide to their new squares.
- **Mole Smash:** the moles rise out of their holes.

**Staying online**

- **A keep-awake job for GitHub** asks the database a few small questions every day, so that Supabase does not pause the project, and shows a red X when the server is down. See "Keep the online server awake" above.

## Not tested

These could not be tried where the site was built, so treat them as untested:

- Google's own sign-in pages, and your real Supabase project with its settings. The online features were tested against the same server programs Supabase runs, started on a test machine.
- The keep-awake job on GitHub itself. Its script was run on a test machine: against stand-ins, against the same server programs Supabase runs, and once against the real GitHub and the sleeping project, which it reported as not answering. Whether its requests are enough for Supabase's rule can only be seen over the coming weeks.
- The site with a new-style Publishable key. Supabase describes it as a drop-in replacement for the `anon` key, and the site does nothing that depends on the kind of key.
- Real phones and tablets. Phone sizes and touches were tested in a desktop browser that pretends to be a phone.
- Safari and Firefox. Everything was tested in Chromium.
- 3D chess on a real graphics card. The test browser draws 3D without one, which is much slower.

## Older notes

`README-V10.md` and `README-CHESS-ARENA.md` describe versions 10 and 9. They do not need to be on GitHub.

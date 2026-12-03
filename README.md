# Solli-Games

A games site that runs in the browser: 14 solo games, a Chess Arena with puzzles, a rating and a 3D board, multiplayer servers, a leaderboard, SI Coins and a shop.

**Play it:** https://solli-games.github.io

This is version 12.

## What is in this repository

| File | What it is |
|---|---|
| `index.html`, `style.css`, `app.js` | The whole site. There is no build step: these three files are the site. |
| `supabase-setup.sql` | The database setup for sign-in, saved progress, the leaderboard and the servers. It is not used by GitHub. You paste it into Supabase once (see below). |
| `.github/workflows/keep-awake.yml` | A small job that GitHub is asked to run eight times a day. It asks the database three small questions, so that Supabase does not pause the project, and it turns red when the server is down. See "Keep the online server awake" below. |
| `README.md` | This page. |

The solo games, the Chess Arena, the coins and the shop work with nothing else. Sign-in, saved progress, the leaderboard and the multiplayer servers need a Supabase project (free), set up as described below.

## Put a new version online

1. Open the repository on GitHub, press **Add file**, then **Upload files**.
2. Drop in `index.html`, `style.css`, `app.js`, `supabase-setup.sql` and `README.md`, and press **Commit changes**.
3. Wait about a minute, then open the site and reload it once.

All three site files must be from the same version. A new `app.js` with an old `index.html` does not work.

The keep-awake job is a sixth file, with two folders in its name. It is added once, in its own way: see "Keep the online server awake" below.

## One-time setup for the online features

Do these six steps in order. Steps 1 to 5 are done on other websites, not on GitHub.

### 1. Wake the Supabase project

Open https://supabase.com/dashboard and choose the project. If it says the project is paused, press **Resume project** and wait until it is running.

From outside, a paused project looks as if it were gone: its address (`ojyohdubyqbzwrfubiza.supabase.co`) does not answer at all. While it is paused, sign-in, saves, the leaderboard and servers cannot work, whatever the code says.

If the project no longer exists, create a new one. Then press **Connect** at the top of the project page. It shows the project URL and the **Publishable key** (it starts with `sb_publishable_`). Put the URL into line 5 of `app.js` and the key into line 6, between the quotation marks. All keys are also listed under **Project Settings → API Keys**.

Never put a secret key (`sb_secret_...` or `service_role`) into `app.js`. Everybody can read that file, and a secret key opens the whole database.

**A date to remember.** The key in `app.js` today is an old-style `anon` key (a long one that starts with `eyJ`). Supabase has announced that it is phasing this kind of key out in early 2027. Before then, or as soon as the check in step 6 says "The server refused the key in app.js", replace line 6 with the Publishable key. The address in line 5 stays as it is. On an older project you may have to press **Create new API keys** on the API Keys page first.

### 2. Run the database setup

In Supabase open **SQL Editor**, press **New query**, paste all of `supabase-setup.sql`, and press **Run**.

It is safe to run again at any time. It creates what is missing and leaves existing players, scores and saves alone.

### 3. Tell Supabase where the site lives

In Supabase open **Authentication → URL Configuration** and set **Site URL** to:

```
https://solli-games.github.io
```

Press **Save**.

Without this, the link in a sign-up mail and the way back from Google both end on a dead address, because a new project starts with the Site URL `http://localhost:3000`. The check in step 6 tests it: its line "Sign-in links lead back to this site" must have a tick.

### 4. Let people create accounts with email

A new Supabase project asks every new email account to open a link in a mail first. The setting is called **Confirm email**. The mail is sent by Supabase's built-in mail service, and that service delivers only to the people in your own project team, at most 2 mails an hour. So with the factory settings you can create an account and nobody else can. They are told: "This site cannot send its sign-up mail to that address yet."

Choose one of these:

- **Switch the confirmation off.** In Supabase open **Authentication → Sign In / Providers → Email**, switch off **Confirm email** and save. An account then works the moment it is created. The price: nobody checks that an address belongs to the person who typed it.
- **Keep it on and connect a mail service of your own.** Supabase calls this Custom SMTP. It needs an account with a company that sends mail. Supabase's guide: https://supabase.com/docs/guides/auth/auth-smtp
- **Leave it and offer Google sign-in** (step 5). Google sign-in needs no mail.

As long as Confirm email is on, the check in step 6 shows a note about this. It cannot see whether you connected a mail service.

### 5. Switch on Google sign-in

This step is only needed for the **Continue with Google** button. Email sign-in does not need it.

The site shows these steps itself, with the two addresses ready to copy and links to the right pages of your project: open **Settings → Check online features** and press **Show me the steps** under "Google sign-in is switched off". (The same window is on the admin page.) It ticks off what is done. The list below is the same thing in words.

1. Open https://console.cloud.google.com and create a project (or choose one).
2. Open **Google Auth Platform**. Fill in **Branding** (the name people see). Under **Audience** choose **External**, so that anyone with a Google account can sign in. While the app is in "Testing", only the test users you list there can sign in; publish it when you are ready.
3. Under **Data Access**, make sure these three scopes are listed: `openid`, `.../auth/userinfo.email` and `.../auth/userinfo.profile`. Add `openid` by hand if it is missing.
4. Under **Clients**, create a new OAuth client ID and choose **Web application**.
   - **Authorized JavaScript origins:** `https://solli-games.github.io`
   - **Authorized redirect URIs:** `https://ojyohdubyqbzwrfubiza.supabase.co/auth/v1/callback`
     (if you made a new Supabase project, use its address instead; Supabase shows the exact line on the Google provider page)
5. Press **Create** and copy the **Client ID** and the **Client secret**.
6. In Supabase open **Authentication → Sign In / Providers → Google** (older dashboards call it **Providers**), switch it on, paste the Client ID and the Client secret, and save.

### 6. Check it

Open the site, go to **Settings → Online features** and press **Check online features**. It tests each online part and says, for each one that fails, what to do. A line with an **i** is a note about a setting the page cannot see.

### Make yourself a site admin (for the admin page)

The admin page opens with a password. That password is only a door on your own device: it cannot prove to the database who you are. Two things on that page reach other people's devices, so the database asks for more: seeing who is online, and giving or taking SI Coins. For those, your own account has to be listed as a site admin.

The site does most of it for you:

1. On the site, sign in with your own account (create one first if you have none).
2. Type `/admin` and give the admin password.
3. The first panel of the admin page, **Your account**, says whether that account is a site admin. If it is not, the panel shows one line of SQL with your account already in it. Press **Copy**.
4. In Supabase open **SQL Editor**, press **New query**, paste the line and press **Run**. Supabase answers "Success. No rows returned".
5. Back on the admin page press **Check again**. The panel now says that your account is a site admin.

The same panel says when the database is still without the SI Coins tool. Then run `supabase-setup.sql` again (step 2 above).

The same thing by hand, with your email address instead of the line from the panel:

```sql
insert into public.site_admins(user_id)
select id from auth.users where lower(email) = lower('your-email@example.com')
on conflict do nothing;
```

Supabase says "Success" for this statement even when no account has that address, so check afterwards with the **Your account** panel, or with `select u.email from public.site_admins a join auth.users u on u.id = a.user_id;`

Nobody else becomes an admin by knowing the password. To take the right away again: `delete from public.site_admins;`

## The admin page

Type `/admin` anywhere on the site and give the password. What is on the page:

| Part | What it does | Reaches |
|---|---|---|
| Your account | Says whether the account you are signed in with is a site admin, gives you the line to run in Supabase if it is not, and says when the database lacks the SI Coins tool | — |
| Live now | Who is on the site at this moment | Everybody (needs a site admin account) |
| Global players → **SI Coins ±** | Takes SI Coins away from a player, or gives some. The player's own device takes the change in the next time it talks to the server: when the site is opened, when the tab comes back, or after a game. The player is told. A balance never goes below 0. | Every device of that player (needs a site admin account, and `supabase-setup.sql` of version 12) |
| Accounts → a player's card → **Gift** and **Remove** | Adds SI Coins, or takes them away (never below 0) | The accounts that were used on this device |
| The same card: passes, VIP, ban | As before | This device only. A ban made here does not follow the player to another device. |
| Sign-in with Google | Shows the steps of step 5 above | — |
| Change admin password | A new password for the admin page | This device only |

## Keep the online server awake

Supabase pauses a free project when its database gets too few requests in a week. Its own rule of thumb is "a few requests to the database each day". A site with few visitors does not reach that. Then sign-in, saves, the leaderboard and the servers stop until you press **Resume project**.

`.github/workflows/keep-awake.yml` is a small job that GitHub runs for you. On a public repository it costs nothing. Eight times a day it reads the address and the key from lines 5 and 6 of `app.js`, and asks the database three small questions: the leaderboard, the list of open servers, and the table behind that list. It only reads. If you ever change the address or the key in `app.js`, the job follows by itself.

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
- **GitHub's timer cannot be relied on.** GitHub starts timed runs late when it is busy and leaves some out. Since late August 2026 many people report runs that start hours late or never. That is why the job is asked for eight times a day when a few runs would do. Look at the **Actions** tab now and then. Runs started by the timer say "Scheduled". If there has been none for a day, press **Run workflow** yourself; that button always works. If it stays like that, a timer outside GitHub is the way out: a free "cron" service that calls a web address on a schedule can ask the database the same question. Ask for the exact settings when you need them.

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
| The check says "Sign-in links do not lead back to this address" | The Site URL in Supabase is not the address you are looking at | Step 3, if you are on the real site. On a copy of the site at another address (a preview, a test server) the line is expected: change nothing |
| A new player is told "This site cannot send its sign-up mail to that address yet" | Confirm email is on, and Supabase's built-in mail service delivers only to your own team | Step 4 |
| "The site has sent as many sign-up mails as it may for now" | The built-in mail service sends 2 mails an hour | Step 4 |
| The link in the sign-up mail opens a page that does not load (`localhost`) | The Site URL is wrong. The account is confirmed all the same: the player can go back to the site and sign in | Step 3 |
| "Google sign-in is not switched on for this site yet" | The Google provider is off in Supabase. No change to the site's files can switch it on | Step 5. The site shows the steps: Settings → Check online features → **Show me the steps** |
| **SI Coins ±** says "The server refused: the account you are signed in with is not a site admin" | The admin password alone is not enough to change other players | The **Your account** panel at the top of the admin page gives you the line to run ("Make yourself a site admin" above) |
| "Live now" on the admin page stays empty | The same: your account is not a site admin yet | The same |
| **SI Coins ±** says "This site's database does not have the admin tool yet" | The database was set up with an older `supabase-setup.sql` | Step 2: run the file again |
| A player still shows the old number of SI Coins after you changed it | Their device has not talked to the server since | It follows when they open the site, come back to the tab, or finish a game |
| After choosing a Google account you land on an empty page or on `localhost` | The Site URL is wrong | Step 3 |
| Google shows "redirect_uri_mismatch" | The redirect line in Google Cloud is not the Supabase callback address | Step 5, point 4 |
| Google shows "Error 403: access_denied" or "has not completed the Google verification process" | The Google app is still in "Testing" and this account is not one of its test users | Google Auth Platform → **Audience**: add the account under **Test users**, or press **Publish app** |
| "Not saved to your account yet" under your name | The `saves` table is missing, or the connection is down | Step 2, then wait: it tries again every 30 seconds |
| The site still looks like the old version | The browser kept the old files | Reload once or twice. On a phone, close the tab and open the site again |
| "3D needs WebGL" on the chess board | This browser has 3D graphics switched off | The board stays in 2D and everything works |

## What is new in version 12

**Blue Lock: Rival Battle**

- **The pitch is drawn in depth, and the camera turns.** Three cameras: **TV** stands on the long side and swings round after the play, **STRIKER** stands behind your player, **SKY** looks down from high up. `C` (or the button under the pitch) changes it; the choice is remembered.
- **Turn the camera all the way round the pitch**, 360°: hold `Z` or `X`, press ⟲ or ⟳, or drag the pitch with the mouse or a finger. The keys and the stick always go by the picture: right is right, up is away from the camera.
- After a goal the camera goes once round the scorer. With "Reduce motion" on (Settings) it stays still.
- **The ball has weight.** The air slows a hard shot. A rolling ball slows down steadily and stops. Every bounce is lower than the one before.
- **Curled shots.** Steer towards a corner of the goal as you let go: the shot sets off wide and bends back inside the post, away from the keeper. (This replaces "hold ↑ or ↓ to pick a corner".)
- **Posts and bar are solid.** The ball comes back off them, or goes in off the post. A ball that has gone in stays in the net.
- **Players have weight.** They need a moment to stop and turn, so a quick change of direction beats a defender. Running into each other costs speed. A fast ball comes off a body the way it hit it.

**Admin page**

- **Take SI Coins away** (or give some): from the accounts on this device, and from any player anywhere with **SI Coins ±** under Global players. See "The admin page" above.
- **Your account**: a new first panel that says whether the account you are signed in with is a site admin, and hands you the one line to run in Supabase if it is not.
- **Settings → Check online features** has one more line: whether the database has the SI Coins tool, that is, whether the `supabase-setup.sql` of this version has been run.

**Sign-in**

- **The site shows the Google steps itself**: the addresses to paste with Copy buttons, links to the right pages of your Supabase project and of Google, and ticks for what is done.

**Staying online**

- The keep-awake job is asked for eight times a day, not four, because GitHub leaves timed runs out.

## What is new in version 11

**Accounts**

- **Google sign-in comes back to the site.** The button now tells Google where to return to, shows the account chooser, and says in plain words when Google is not switched on or when the trip did not finish.
- **Progress is saved in the account.** Coins, best scores, passes, history, the look of the site and the profile picture are stored with the account and follow the player to any device. Two devices that were both played on are merged: the higher number wins, every pass is kept. Progress made as a guest moves into a new account.
- A line under the player's name always says where the progress is: on this device, being saved, saved, or why it could not be saved yet.
- **Creating an account with email says what happens next.** When the project asks for a confirmation mail, the sign-in window says so and stays open, and the link in the mail signs the player in on the site. A player the project cannot mail is told that, instead of "not authorized".
- **The online check looks at two more things:** where sign-in links lead (a new project sends everybody to `localhost`), and the mail limits of a new project.

**Multiplayer**

- **Servers that have gone away leave the list** within about 45 seconds. Before, a server whose host closed the tab stayed listed for up to two hours.
- **A lost connection is repaired.** Both players rejoin by themselves and the last move is sent again.
- **Chess Duel** is a new server game: full chess rules between the two players, with resignation.
- **One press is enough.** While "Create server" or "Join" is waiting for the server, the button says so. Pressing again no longer starts a second server, and the same message is no longer stacked on the screen.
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

- Google's own sign-in pages. The window with the steps was tested; whether Google's console still has every page under the name used there was read in Supabase's guide (25 November 2026), not tried.
- A real mail from Supabase. Signing up with a confirmation mail was tested against the same sign-in program Supabase runs, with the mail caught on the test machine. Whether Supabase's mail service delivers to a given inbox was not.
- Most of your real Supabase project. On 1 December 2026, after the project was resumed, the live site was tried against it with two browsers: creating a server, joining it, a game of tic-tac-toe, a chess duel, leaving. Accounts and saved progress were not tried there, only against the same server programs Supabase runs, started on a test machine.
- The keep-awake job on GitHub itself. Its script was run on a test machine: against stand-ins, against the same server programs Supabase runs, against the real GitHub and the sleeping project (reported as not answering), and against the project once it was awake (all three questions answered). Whether its requests are enough for Supabase's rule can only be seen over the coming weeks.
- The site with a new-style Publishable key. Supabase describes it as a drop-in replacement for the `anon` key, and the site does nothing that depends on the kind of key.
- Real phones and tablets. Phone sizes and touches were tested in a desktop browser that pretends to be a phone. How smoothly the new Blue Lock picture runs on a slow phone is not known: on the test machine, without a graphics card, one picture takes 1 to 4 thousandths of a second to paint.
- Safari and Firefox. Everything was tested in Chromium. That includes the check of where sign-in links lead; if a browser cannot read the answer, that line turns into a note and claims nothing.
- 3D chess on a real graphics card. The test browser draws 3D without one, which is much slower.

## Older notes

`README-V10.md` and `README-CHESS-ARENA.md` describe versions 10 and 9. They do not need to be on GitHub.

# Passport to Shalom · דרכון לשלום

A 3D ride-and-explore game on Shmuel Bet perek 3 for Navi 7B2. Every character, family member, place, friend, enemy and "thing we did" comes from the class's Canva **Student passport booklets** and nothing else.

- **8 passports, 8 missions:** Ritzpah, Ish-boshet, Paltiel, Michal, Avner, Avishai, Yoav and Dovid.
- **Animals instead of vehicles:** donkeys, mules, horses and camels. Boys wear kippot and tzitzit; women wear head coverings and long robes.
- **GPS map:** a round GPS map shows the route, and a full map shows every stamped place. The pool sits in the center of Givon.
- **Passport checks:** every character you meet asks what is written in a passport, and you only get through if you answer right.
- **The goal:** end the five feuds from the Friends & Enemies pages and bring Beit Shaul and Beit Dovid together at the pool.

## Two ways to play

| | One computer | Class game |
|---|---|---|
| Players | 1 to 8, passing the controls | Up to 8, each on his own Chromebook, at the same time |
| Sign-in | None | Google, school accounts only |
| Setup | None | One time, about 20 minutes (below) |

Open `index.html` (or the GitHub Pages link) and pick from the title screen. The class game button tells students when setup isn't finished yet.

### How a class game runs

1. **Teacher:** opens the game, chooses **Class game · sign in with Google**, then **Start a new class game**. The screen becomes the class dashboard and shows a 4-letter code.
2. **Students:** sign in with their school Google account, type the code and pick the passport they made. Each passport can be taken by only one student.
3. **Teacher:** presses **Start the game for everyone**. Each boy plays his own character's mission at the same time, in one shared world. Classmates ride past with gold name tags.
4. **Passport checks:** when a check is about a classmate's passport, the student can press **Ask Isaac, who plays Avner**. Isaac gets the question on his screen and picks an answer. Asking is free; looking in the passport costs a star.
5. **Meeting at the pool:** whoever finishes rides to Givon. Dovid's player greets each classmate there, and each one checks that the king knows his passport.
6. **The ending:** when everyone is at the pool, the ending plays on every screen together. The class results show checks right the first time, classmates helped, and the facts the class should review.
7. **Clean-up:** **End the class game** on the dashboard (click twice) deletes everything that game stored.

Passports nobody picked are played by story characters, so the game works with fewer than 8 students. **Start the ending now** on the dashboard skips ahead if time runs out.

## One-time setup for the class game

You need: your school Google account, and access to this GitHub repo's settings. If students get blocked at sign-in, you also need someone with Google Workspace admin rights (step 5).

### 1. Turn on GitHub Pages (the website)

1. In GitHub, open **mrubin-ship-it/jkha › Settings › Pages**.
2. Under **Build and deployment**, set **Source** to *Deploy from a branch*, branch **main**, folder **/ (root)**, and press **Save**.
3. After a minute the game is at **https://mrubin-ship-it.github.io/jkha/games/passport-to-shalom/**

### 2. Create the Firebase project (sign-in and the class database)

Sign in to <https://console.firebase.google.com> with your **school** account, so the project belongs to JKHA.

1. **Add project** › name it `passport-to-shalom`. If it asks for a parent resource, choose **kushneracademy.org**. Gemini and Google Analytics can be off › **Create project**.
2. **Build › Authentication › Get started › Sign-in method › Google** › **Enable**. Choose your email as the support email › **Save**.
3. **Authentication › Settings › Authorized domains › Add domain** › `mrubin-ship-it.github.io`
4. **Build › Realtime Database › Create database**:
   1. Pick a location (United States is fine) › **Start in locked mode** › **Enable**.
   2. Open the **Rules** tab, delete what is there, and paste the whole contents of [`database.rules.json`](database.rules.json) › **Publish**.

The class game stays on the free Spark plan. No billing account is needed.

### 3. Connect the website to Firebase

1. In Firebase: **Project settings** (gear icon) › **General › Your apps** › the web icon **</>**.
2. Register the app as `Passport to Shalom`. Leave Firebase Hosting unchecked.
3. Firebase shows a `firebaseConfig` block. Keep that page open.
4. In GitHub, open [`firebase-config.js`](firebase-config.js), press the pencil (edit), and replace the five `PASTE_…` values with the matching values from Firebase: `apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId`. Commit.

These values are meant to be public. The database rules are what protect the data.

### 4. Try it

1. Open the GitHub Pages link and choose **Class game**.
2. Sign in with your school account › **Start a new class game**.
3. In a second browser (or an incognito window), sign in with a student test account, type the code and pick a passport.

### 5. If students see "Access blocked" at sign-in

Google Workspace for Education blocks apps for students under 18 until an admin allows them. In the **Google Admin console**, under **Security › Access and data control › API controls**:

- **Either:** make sure **Trust internal, domain-owned apps** is turned on (this covers an app whose Firebase project was created with a school account),
- **or:** use **Manage Third-Party App Access › Configure new app**, search for the Firebase app's OAuth client, and set it to **Trusted**. You find the client ID in Google Cloud console › APIs & Services › Credentials › "Web client (auto created by Google Service)".

Optional: to make sign-in school-only at Google's end as well, go to Google Cloud console › **OAuth consent screen** for the same project and set **User type** to **Internal**. The database rules already refuse non-school accounts either way.

Admin console menu names change from time to time. If these don't match exactly, search the Admin console help for "third-party app access for users under 18".

### School domain

Only accounts ending in `@jkha.org` or `@kushneracademy.org` (or a subdomain such as `@students.jkha.org`) can sign in. Both domains belong to the school's Google organisation. To change the domains:
- edit `SCHOOL_DOMAIN` in `firebase-config.js` (separate several domains with commas), and
- edit the domain checks in `database.rules.json` (each one lists `@domain` and `.domain` for every school domain), then publish the rules again in Firebase.

## What the class game stores

All data lives in the school's own Firebase project.

**Per class game:**
- each student's first name (from Google)
- the passport he picked
- his position in the game world while playing
- his passport-check results and how many classmates he helped
- which facts the class missed

**Not stored:** email addresses and full names.

**Who can read it:** only signed-in school accounts that know the code. A student can't change another student's data, take a passport someone else already has, start or end the game, or delete it.

**Deleting it:** **End the class game** deletes everything that game stored.

## For developers (and Codex)

```
index.html             the built game (what GitHub Pages serves). Do not edit by hand.
firebase-config.js     Firebase web settings + school domain (filled in by the teacher)
database.rules.json    Realtime Database security rules (paste into Firebase › Rules)
build.js               builds index.html from source/   →  node build.js
source/
  00-data.js           passport data from the Canva booklets; passport-check questions (FACTS)
  10-core.js           maths, input, sound, saving
  20-world.js          terrain, roads/GPS graph, towns, the pool of Givon, map
  30-models.js         people (kippah, tzitzit, modest dress), animals, props
  40-actors.js         movement, followers, flocks
  50-ui.js             HUD, minimap, passports, menus, cards
  60-cine.js           cut scenes
  65-quiz.js           passport checks (and asking a classmate)
  70-missions.js       the eight missions
  80-main.js           game loop, camera, mission flow
  85-net.js            Firebase sign-in and database wrapper
  86-mp.js             class game: lobby, shared world, help, finale, teacher dashboard
  style.css, body.html, head.html
test/
  hub.js               local stand-in for the Realtime Database that enforces database.rules.json
  fakefb.js            stand-in for the Firebase web SDK, talking to hub.js
  class-game.js        teacher + 3 students + an outsider play a full class game
  end-game.js          ending a class game deletes its data
```

- **Rebuild after editing:** `node build.js` rebuilds `index.html` from `source/`.
- **Run the tests:** `npm install`, then `npm test`. The tests drive real browsers with an auto-pilot and check the security rules.
- **Content rule:** game facts come only from the passport booklets. A few lines were left out on purpose:
  - Yoav's "Grandfather ?" (the student wasn't sure)
  - "Avner's wife: Ritzpah" (a shaky fact to quiz on)
  - the lines about killing and revenge, such as Avner's "killed people" and Yoav's "Killed Avner" (the game ends in peace)

  Michal's "beit guliad" is shown on her passport page as written, but isn't on the map.

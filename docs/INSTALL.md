# Installing TaskNudge

There are three ways to get TaskNudge:

| You are… | Do this |
|---|---|
| A user with a template link | Open the link, click **Make a copy**, then follow [SETUP.md](SETUP.md). Nothing to install. |
| A user without a template link | [A. Install into a sheet by pasting](#a-install-into-a-sheet-by-pasting) (10 minutes, no coding). |
| Someone who wants to give TaskNudge to others | [B. Publish a template](#b-publish-a-template-for-others). |

Updating an existing sheet: [C. Update to a new version](#c-update-to-a-new-version).

The three files you paste are `TaskNudge.gs`, `Sidebar.html` and `appsscript.json`. Download them from the
[latest release](https://github.com/farukEncoded/tasknudge/releases) (under *Assets*), or open them in the
[`install/`](../install) folder on GitHub and click **Copy raw file**.

---

## A. Install into a sheet by pasting

1. Create a new Google Sheet (type `sheets.new` in the address bar) and give it a name, e.g. *Team Tasks*.
   You can also use an existing sheet: TaskNudge adds its own tabs and leaves yours alone.
2. Click **Extensions → Apps Script**. A new tab opens with the script editor.
3. Click **Untitled project** (top left) and rename it to **TaskNudge**.
   (Google shows this name on the permission screen.)
4. **Code:** click `Code.gs` on the left, select everything in it and delete it. Paste the whole content of
   `install/TaskNudge.gs`.
5. **Setup panel:** click the **+** next to *Files* → **HTML**, and name it exactly `Sidebar`
   (the editor adds `.html`). Delete what is in it and paste the whole content of `install/Sidebar.html`.
6. **Permissions file:** click **Project Settings** (gear icon, left) and tick
   **Show "appsscript.json" manifest file in editor**. Go back to **Editor** (`< >` icon), open
   `appsscript.json`, replace its content with `install/appsscript.json`.
7. Press **Ctrl+S** (or ⌘+S) to save. Close the script tab.
8. Reload the sheet. After a few seconds the **🔔 TaskNudge** menu appears. Continue with
   [SETUP.md, step 2](SETUP.md#step-2-open-setup-and-allow-permissions).

Checklist if the menu doesn't appear: the files are saved (no orange dot), the HTML file is called
`Sidebar` (capital S), and you reloaded the sheet.

---

## B. Publish a template for others

A template is a sheet with TaskNudge already inside. People open your link, click **Make a copy**,
and each copy is fully theirs (their own bot, people and tasks). You never see their data.

1. Do [A](#a-install-into-a-sheet-by-pasting) in a new sheet named e.g. **TaskNudge**.
2. Optional: in `TaskNudge.gs`, set `HELP_URL: ''` near the top to the address of your guide
   (for example your GitHub page). A *Full guide* link then appears in the Setup panel.
3. Open **🔔 TaskNudge → Setup & status** once and authorize. This builds the Tasks, People, Settings and
   Activity tabs with two example rows.
4. **Do not connect a bot** and don't add real people in the template. Close the panel.
   (If you did connect one, use *Disconnect the bot* in the panel first.)
5. Click **Share** → *General access* → **Anyone with the link** → **Viewer**. Copy the link.
6. Change the end of the link from `/edit?usp=sharing` (or similar) to `/copy`:

   ```
   https://docs.google.com/spreadsheets/d/<the long id>/copy
   ```

   Anyone who opens this link sees a **Make a copy** button. Google tells them the script is copied too.
7. Share that link, together with [SETUP.md](SETUP.md). Test it once yourself with a second Google account.

**If you publish this project on GitHub:** put the `/copy` link at the top of `README.md` (*Get started*,
step 1), and attach the three `install/` files to each release.

What copies get: the code, the tabs and the examples. What they don't get: your bot, your timer, your
people's connections. A copy of a sheet that *was* connected notices it is a copy, forgets the bot and asks
for its own.

---

## C. Update to a new version

Your tasks, people and settings live in the sheet and in the script's private settings, so updating the
code doesn't touch them.

1. Open your sheet → **Extensions → Apps Script**.
2. Replace the content of `Code.gs` (or whatever the file is called) with the new `install/TaskNudge.gs`.
3. Replace the content of `Sidebar.html` with the new `install/Sidebar.html`.
4. If the release notes ([CHANGELOG.md](../CHANGELOG.md)) say the permissions changed, also replace
   `appsscript.json`.
5. Save, close the script tab, reload the sheet. Open **Setup & status** and check it says **Running**.
   If Google asks for permission again, allow it.
6. Optional: **🔔 TaskNudge → Repair sheet layout** adds any new columns or settings.

---

## D. For developers: clasp

If you work on the code itself, use [clasp](https://github.com/google/clasp) to push `src/` straight to
the Apps Script project instead of pasting:

```
npm install -g @google/clasp
clasp login
cp .clasp.json.example .clasp.json     # then put your script ID in it (Project Settings → IDs)
npm run push
```

`.clasp.json` and `.clasprc.json` are git-ignored. See [CONTRIBUTING.md](../CONTRIBUTING.md).

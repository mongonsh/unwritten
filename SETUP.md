# Setup and distribution

## 1. Local build

For a quick rehearsal, open [docs/UNWRITTEN.html](docs/UNWRITTEN.html) in a desktop browser. All changes disappear on reload. Regenerate it with `npm run build:offline` after a UI change. Forge uses the separate `dist/` build.

Use Node 26.15.1, the version tested here. The app targets the [Forge Node runtime](https://developer.atlassian.com/platform/forge/runtime-reference/). The repository includes a pinned lockfile for the Forge CLI, React and the two test runners. On a machine with nvm, the first two commands use `.nvmrc`. Skip those two if the correct Node version is already active.

```sh
nvm install
nvm use
node --version
npm ci
npm run verify
npm run check:forge
npm run dev
```

Open the local URL in a top-level tab. The sample works without credentials. Stop Vite with Ctrl+C when finished. The project root contains both frontend and backend dependencies. `npm run build` compiles `ui/` into the relative-path Custom UI resource `dist/`. Rebuild after every frontend change.

```sh
npm run test:ui
```

The Playwright suite uses Google Chrome with an isolated session and starts or reuses the server at 127.0.0.1 on port 5178. For systems without Chrome use the following commands on macOS or Linux.

```sh
npx playwright install chromium
CHROMIUM_BUNDLED=1 npm run test:ui
```

`npm run check:forge` uses the installed CLI's client lint library and manifest validator. It needs access to CLI preferences and may fetch public permission metadata. It uses the fallback empty list of runtime deprecations, without a remote feature flag lookup. To additionally build all Forge handlers with the CLI bundler and public runtime wrapper, run `npm run check:forge -- --bundle`. These are supplementary checks. Run authenticated `forge lint` before deployment.

## Guided development setup

After installing dependencies, you can use the interactive helper in a private terminal. The first command prints an example plan without contacting Atlassian. The second runs local checks, passes authentication to the official Forge CLI, offers registration only for the placeholder app ID, lints, and asks before deployment and installation. Only choose a new app if you have no registration to reuse. Select “demo” for an existing Forge demo site or “new” to provision one. If the site is still being prepared, wait until it is ready and resume with the install commands below. The helper stops before production or external sharing.

```sh
npm run forge:setup -- --plan
npm run forge:setup
```

The sections below give the equivalent manual steps. Skip steps already completed. If you retain an existing registration, use that app’s manifest throughout.

## 2. Authenticate and register once

**Account owner action required.** Use a development site you administer with Jira, Confluence and Rovo access for the complete live test. The bundled CLI is available via `npx forge` after `npm ci`. The optional global installation is `npm install -g @forge/cli@16.2.0`.

In [Atlassian account security](https://id.atlassian.com/manage-profile/security/api-tokens), create an API token with scopes, select Forge and use the required Forge scopes. Copy it only to the interactive login prompt. Keep credentials out of chat, Git and shell history. See [Forge authentication](https://developer.atlassian.com/platform/forge/getting-started/#log-in-with-an-atlassian-api-scoped-token) and [CLI login](https://developer.atlassian.com/platform/forge/cli-reference/login/).

```sh
npx forge --version
npx forge login
npx forge whoami
npx forge register UNWRITTEN
```

Follow the prompts to choose ownership, a developer space if applicable and your environment. [Registration](https://developer.atlassian.com/platform/forge/cli-reference/register/) replaces the placeholder app identifier with a real app ARI in `manifest.yml`. Save that change. If a real ID is already present for the intended app, **skip registration**. Repeated registration creates a different app identity with different data and environments.

## 3. Deploy and install in development

Replace the hostname before running the commands. The first installation is Jira. Connect optional Confluence on the same site for live SOP access. Review and accept scopes with the appropriate site administrator account.

```sh
SITE=your-site.atlassian.net
npm run build
npx forge lint --environment development
npx forge deploy --environment development
npx forge install --environment development --site "$SITE" --product Jira
npx forge install --environment development --site "$SITE" --product Confluence
npx forge install list
```

If using the interactive installer, select Jira first, rerun `npx forge install --environment development --site "$SITE"` and select Confluence from the optional connections. Check the linked products in the installation list. See [app compatibility](https://developer.atlassian.com/platform/forge/app-compatibility/) and [installation options](https://developer.atlassian.com/platform/forge/cli-reference/install/).

Open Jira → Apps → UNWRITTEN. Grant user consent if prompted. Start in **Sample workspace**. The standalone browser and the Forge sample have separate state. Forge persists the sample by account, so test Rovo and the app as the same person.

For a new major version, redeploy and upgrade the existing installation, for example with `npx forge install --upgrade --environment development --site "$SITE" --product Jira`. Verify the Confluence connection again after scope changes.

### If you need a development site

The [Codegeist resources](https://codegeist2026.devpost.com/resources) describe the free Forge development site with Jira, Confluence and Rovo. After login, use `npx forge site provision`. Once the site is ready, run the registration, build, lint and development deployment above, skipping registration if you already have an app ID. Replace the two hostname-based installs with the following commands.

```sh
npx forge install --demo-site --environment development --product Jira
npx forge install --demo-site --environment development --product Confluence
npx forge install list
```

Use the site selector if prompted. This development installation is for testing. The external judge link comes from Distribution after production deployment.

## 4. Set live permissions

The sample reviewer is fictional. Live verification, drafting, dismissal, approval and publication require membership in an explicit allowlist of Atlassian account IDs. Live users can see their own account ID through the bottom-left profile. An app owner should verify qualifications independently. Leave the list empty to disable live expert decisions. The list applies to the Forge environment across its installations. Use a dedicated app environment for a controlled trial.

```sh
npx forge variables set --environment development UNWRITTEN_EXPERTS 'account-id-one,account-id-two'
npx forge deploy --environment development
```

Replace the examples with real account IDs. Approved contributors still need Jira access and Confluence view and edit rights. The default Jira issue type is Task. If localized, configure its numeric ID using `npx forge variables set --environment development UNWRITTEN_TASK_TYPE_ID '10001'` with your actual ID. Redeploy after each [environment variable change](https://developer.atlassian.com/platform/forge/cli-reference/variables-set/). Extra mandatory fields or hidden issue types can prevent creation. Use a project where project, summary, description and type suffice.

## 5. Test live data and Rovo

Use a disposable project and a scratch page. The [judge guide](JUDGE_TESTING_GUIDE.md) contains a reproducible three-ticket fixture, negative tests and agent prompts.

1. Switch to **Live workspace** and open **Run analysis**. Enter the Jira project key, inclusive dates and equipment ID. Choose either a numeric Confluence page ID or a space key. A page takes precedence. For space scans, include SOP or Procedure and a single equipment ID in each title.
2. Open a comparison. Confirm that Jira and Confluence references open with your own permissions. Check the same issue through Jira's UNWRITTEN issue panel after a live run.
3. In the comparison choose **Ask Rovo**, or open Rovo Chat, search agents for **Unwritten**, and start a conversation. Use an account with Rovo enabled by the site administrator. If the agent is absent, verify the deployed environment, app installation, user consent and Rovo entitlement. The local action preview lets you inspect the same retrieval logic without a chatbot. For live task creation, ask the installed agent to get the current evidence, present the exact preview and obtain confirmation. If the preview has changed, generate a fresh one.
4. Before any real write, inspect every field and choose a test destination. To test conflicts, change the page in another tab after approving the draft. Refresh and start a new review. Resolve any unpublished edits in Confluence before retrying. When editing is unavailable, **Create Jira task** offers the documentation fallback.

## 6. Generate the judge installation link

**Developer console and site administrator actions required.** Production is a separate Forge environment. Repeat variable setup there only for authorized live reviewers. The sample needs no variables.

```sh
npm run verify
npx forge lint --environment production
npx forge deploy --environment production
```

1. Visit the [developer console](https://developer.atlassian.com/console/myapps/), choose UNWRITTEN and open **Distribution → Distribution controls → Edit**.
2. Choose **Sharing** for external judge installation, complete the app details and save. An organization-only link limits who can install. Keep the submission build unlicensed and check the [current sharing restrictions](https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app).
3. Select Jira and the appropriate Confluence connection. For a full two-product test, tell the installer to use a site with both products. Copy the installation link generated in Distribution.
4. Have an authorized administrator test that exact link on a second site, grant consent and run the judge guide. Keep sharing active during judging. Add the tested URL to Devpost.

## Verification boundary

The Codegeist app was deployed to development and production. The development installation was tested with Jira, Confluence and Rovo. The submitted sharing link opened the external installer for the correct app. A fresh installation on an independent production site has not been verified. The [judge guide](JUDGE_TESTING_GUIDE.md) records the scope of the live tests. The public repository uses a placeholder app ID for independent registrations.

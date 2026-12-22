# UNWRITTEN

**Six incidents. Four engineers. One missing step.**

A Jira workspace for manufacturing engineers. Compare maintenance records with official Confluence procedures, trace each discrepancy to its sources, and send it through human review.

[Watch the Codegeist demo](https://www.youtube.com/watch?v=IdcesBFZfWw) · [Devpost](https://devpost.com/software/unwritten-k9z4wb) · [Offline sample](docs/UNWRITTEN.html) · [Set up Forge](SETUP.md) · [Test as a judge](JUDGE_TESTING_GUIDE.md) · [Architecture](ARCHITECTURE.md)

![Aozora overview with the CNC-04 discovery and coverage breakdown](docs/media/overview.png)

## Try it in a minute

[Download the single-file sample](https://raw.githubusercontent.com/mongonsh/unwritten/main/docs/UNWRITTEN.html) and open **UNWRITTEN.html** directly in a desktop browser. The entire sample fits in one file. Reload to reset. No server or account is needed.

For a local workspace that saves changes across reloads, use Node 26.15.1 and run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the loopback URL printed by Vite. Select **Compare procedures** and then the amber **03**. Look at MNT-102 and MNT-144. Six separate issues from four named contributors describe a first-piece comparison missing from SOP-104. Open **Recurring Failures** to see when the same quality problem returned.

![Procedure comparison with an observed third step highlighted in amber](docs/screenshots/01-comparison.png)

**Can this finding survive scrutiny?** Choose **Replay incidents** and follow the six reports. On **Check sources**, remove Kenji Sato’s contributions. Four reports from three other people still support the finding. On **Test a change**, compare “Archive the batch report” with the suggested wording. Only the latter closes the text gap. Five returns after closure remain on record. The simulation writes nothing.

![Temporary procedure test showing a matching third step and five unchanged returns](docs/screenshots/04-trial.png)

The sample is fictional, non-operational training material. It includes 48 maintenance records, comments, six SOPs, six units, eight engineers and four lines. Choose **Settings → Edit sample data** to change a record and reanalyze. **Reset demo data** restores the original records and sample decisions.

## What runs where

| Environment | Records and persistence | Side effects |
| --- | --- | --- |
| Portable HTML | In-memory sample, reset on reload | Simulations only |
| Standalone browser | Aozora sample in local storage | Simulated tasks and sample page versions |
| Jira, sample mode | Per-account Aozora data in Forge KVS | The same simulation, available to the installed Rovo agent |
| Jira, live mode | Caller-visible Jira and Confluence data, user scope and shared project review records in Forge KVS | Confirmed Jira task or qualified, approved, version-checked page addition |

The deterministic engine is shared by both modes. Rovo has seven separately callable Forge actions. In the local app, **Ask Rovo** lets you inspect the evidence, recurrences and unsaved note returned by the same read-only functions. This preview does not run a chat model. No external model, database, API key or hosting account is required. Live use requires an authorized installation. The knowledge map is generated from the current report. This project does not use Teamwork Graph.

## Ask the installed agent

In **Sample workspace**, open the CNC-04 comparison and select **Ask Rovo**. Ask “Which sample CNC-04 incidents returned after closure? List the keys in order and explain what remains unproven.”

In the installed development app, Unwritten identified SOP-104 v3, quoted MNT-102 and MNT-309 accurately and reported five returns across six incidents. You can check the answer yourself in **View evidence** and **Replay incidents**. The [test guide](JUDGE_TESTING_GUIDE.md) separates these sample checks from the synthetic Jira and Confluence test on a live site.

## Verification

```sh
npm run verify
npm run check:forge
npm run test:ui
```

The browser suite uses local Chrome by default. The alternative Chromium command and the authenticated CLI checks are in [SETUP.md](SETUP.md). Local verification includes mocked product APIs and storage. The deployment placeholder in `manifest.yml` must be replaced via registration. A passing local build does not establish tenant access.

## Submission kit

- [Judge testing guide](JUDGE_TESTING_GUIDE.md)
- [English demo script](DEMO_SCRIPT.md)
- [Project story](docs/PITCH.md)
- [Narrated local sample recording](docs/media/UNWRITTEN.mp4) and [English subtitles](docs/media/UNWRITTEN.srt)
- [Gallery screenshots](docs/screenshots/) · Regenerate with `npm run build && node scripts/screenshots.mjs`
- [Third-party notices](THIRD_PARTY_NOTICES.md)

The demo is evidence for an engineering review. It offers no safety certification, root-cause diagnosis or authorization to change machine operation.

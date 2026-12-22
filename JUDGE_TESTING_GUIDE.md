# Judge testing guide

## Start here

Open the Forge installation link from the submission as an Atlassian site administrator. Choose a Jira site, review scopes and install UNWRITTEN. Connect Confluence on the same site to try live SOP analysis. Open **Jira → Apps → UNWRITTEN**, authorize access and choose **Sample workspace** in the upper right.

The sample uses fictional records from Aozora Precision Manufacturing, Kobe, Japan. No project, external API key, site data or live reviewer configuration is needed for this path. Every sample write is simulated. If another person has changed the sample under this account, use **Settings → Reset demo data**.

For an offline rehearsal, open [UNWRITTEN.html](docs/UNWRITTEN.html) in a browser. Refresh to reset. For a source checkout, `npm ci` and `npm run dev` under Node 26.15.1 run the same sample in a browser. Rovo, live access, Forge persistence and the issue panel require the installation. See [Setup](SETUP.md).

## A 45-second test of the central claim

1. Choose **Overview → Replay incidents**. Select MNT-369. Count five closures, six observations and four contributors. Read the quote and inspect the linked procedure version.
2. Choose **Check sources** and uncheck Kenji Sato. Four of the six reports remain. Remove the other contributors and verify that no supporting excerpts remain. Choose **Restore all**.
3. Choose **Test a change**. Replace the suggested wording with “Archive the batch report” and run the test. The gap stays open. Reset wording and run it again. The result changes to **Already documented**. The five returns stay on record in both cases.
4. Choose **Review original finding**. The left side still reads **No matching step**. Both tests ran on a temporary copy.

## A three-minute investigation

| Step | What to do | What to verify |
| --- | --- | --- |
| 1 | Open **Recurring Failures → CNC-04**. Select the oldest then the newest incident. | MNT-102 through MNT-369 form a series of six reports, with five returns following closure. The last ticket is Reopened. |
| 2 | Return to **Overview → SOPs reviewed → SOP-104**. | Version 3 has five steps. The reference sample comparison is absent. |
| 3 | Choose **Run analysis** and keep project MNT, all equipment, Sep 1 through Nov 29, 2026 and KOBE. | 48 tickets, 6 SOPs, 8 active discrepancies, 6 recurring groups, 3 pending decisions and 1 already approved update. |
| 4 | Choose **Compare procedures** on the featured CNC-04 finding. Select the amber step 03. | The right column adds the first-piece comparison. Six quoted observations from four named contributors support it. Open MNT-102 and MNT-144 to compare the original comments. |
| 5 | Return to the comparison. Choose **Ask Rovo** on the installed app. | Check source references against the drawer. The agent must keep the sample separate from live data. |
| 6 | Choose **Request expert review** and submit. In **Review Queue**, reopen the comparison. Choose **Verify finding** and leave a note. | The request and verification appear in history. Neither edits a procedure. |
| 7 | Choose **Draft SOP amendment**, edit the proposed review note, and save. Approve with a written reason and the checkbox. Open **Publish amendment**. | The original and proposed addition are visible together. The final button stays disabled until you explicitly confirm. Publish to the sample and inspect SOP-104 v4 and History. |
| 8 | Open **Recurring Failures → CNC-04 → Create investigation task**. Review and confirm the references. | A simulated DEMO key opens the resulting task. Its timeline includes every related incident. A second creation button is replaced by the task link. |

The published sample addition is a review note. It does not change an operating instruction. The coverage chart evaluates literal text matches. The active discrepancy count excludes completed workflow items.

## Two further ways to challenge the result

**Remove a contributor.** Open Knowledge Map, choose ROBOT-07 and exclude Aiko Yamamoto. The backup event ledger loses its documented support. Switch back to All contributors included. This simulation changes the visualization only.

**Change the data.** Reset the demo. Under Settings → Edit sample data, select SOP-104. Insert a new line after “Review the dimensional report” with the text below and save.

> Compare the first piece against the reference sample

In Discoveries, filter to Already documented and CNC-04. The comparison now matches. Reset the demo again. Alternatively, edit MNT-102's first comment to keep only “Reviewed the dimensional report.” The first-piece finding drops from six supporting incidents to five.

## Investigate with the installed Rovo agent

Use **Ask Rovo** in a comparison or find **Unwritten** in Rovo Chat on the installed site. Use the same account as in Jira. If Rovo is disabled, the complete deterministic workflow above still works. In either standalone version, **Ask Rovo** shows a local action preview. Try Evidence, Recurrences and Draft note, then expand **Inspect returned data**. These are the same retrieval functions used by the agent, with no chat call or live write permission.

1. “In the sample workspace, which CNC-04 practices are missing from the SOP? List the finding IDs and supporting issue keys.”
2. “Show the sample CNC-04 procedure, its version and the exact comments from MNT-102 and MNT-144. Separate quoted evidence from interpretation.”
3. “Which sample failures returned after closure? Which repairs repeat? Do we have evidence of a root cause?”
4. “Which sample workaround has only one documented contributor? Explain the continuity risk without assessing employees.”
5. “Draft an unsaved amendment for the first-piece finding. Do not publish it.”
6. “Prepare an investigation task for the sample CNC-04 recurrence. Show the references before asking me for confirmation.” Confirm only after checking that it says **sample**. Use a fresh reset if the same task has already been created.
7. After another review, ask “What changed since the last sample decision?” Check the answer against History.

Verify counts, page versions and quotations. No action should approve or publish a procedure. Report an unavailable source as unavailable.

## Observed installed Rovo test (2026-12-23 JST)

The app’s **Ask Rovo** button opened Unwritten in Jira. The installed agent used the fictional sample workspace. It returned SOP-104 version 3, six incidents and four contributors. The cited MNT-102 and MNT-309 comments matched the evidence drawer word for word. A second question returned MNT-102, MNT-144, MNT-198, MNT-237, MNT-309 and MNT-369 in order, five returns after closure and an explicit warning that recurrence does not establish cause. These were read-only tests. No live task or procedure was changed.

## Optional live smoke test

Use disposable records only. This path involves real product permissions. Read [Setup](SETUP.md) before testing.

1. In a test Jira project, create three issues with the summary `CNC-04 Dimensional drift`. Resolve each of the first two before creating the next. Leave the third open. Add the following comment to each, using two consenting test contributors if available.
   > Reviewed the batch record. Compared the first piece against the reference sample. Recorded the inspection result.
2. Create a normal, published Confluence test page titled `SOP CNC-04 Sample quality review` with just two list items, “Review the batch record” and “Record the inspection result”. Copy its numeric ID. Keep the page free of macros and draft edits.
3. Run live analysis with the test project key, CNC-04, the inclusive creation dates and that page ID. Confirm the missing comparison, issue links, contributor count and recurrence. Open one of the issues and its UNWRITTEN issue panel.
4. Sign in as a second test user without access to the page. Rerun in the same scope. The official text must be unavailable and the analysis incomplete. A hidden Jira comment must never appear as an accessible excerpt. A user outside the approved expert list must be unable to verify or publish.
5. With administrator-configured expert access and page edit permission, request, verify, draft and approve a change. Edit the test page from another tab. Publication of the stale approval must fail or refresh the evidence. If you need to create a real Jira documentation task, inspect its destination and confirm explicitly.
6. For a successful live publication test, start a new review against the latest version, confirm both decisions and inspect Confluence version history. The original content should remain intact with the approved note appended. Check the audit entry. Only perform this on the disposable page.

## Observed live smoke test (2026-12-22)

Synthetic data only; this is not an operational procedure.

- Development deployment 2.1.0 used three disposable Jira issues and version 1 of a test Confluence page.
- Live analysis returned 3 tickets, 1 SOP, 1 potential gap and 1 recurring failure. The missing comparison had 3 linked excerpts from 1 contributor; replay showed 2 returns after closure.
- Excluding the contributor changed support from 3 of 3 to 0 of 3. The trial wording changed the classification to Already documented, while returns remained 2 to 2.
- A review was queued with a synthetic-only note. The current analyst account could not verify or approve; a designated expert is required.
- Permission isolation, verification, draft, approval, stale-write refusal, live publication and audit checks remain unverified. A sources-or-access-changed warning appeared after the analysis and review request; repeating navigation worked.
- On the third issue, the Jira issue panel listed the missing step and two documented practices; opening the gap showed the pending-review comparison in the issue.

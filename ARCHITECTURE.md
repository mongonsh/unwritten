# Architecture

## Request flow

```text
Jira global page and issue panel       Rovo Chat
React, Forge Bridge                   rovo:agent
           |                              |
     workspace resolver              seven actions
           |                              |
     input validation ---------> workspace service
                                     |       |
                          sample KVS |       | live user scope
                                     |       v
                                     |   Jira REST v3 + Confluence REST v2
                                     |       |
                                     +--- typed records
                                             |
                               deterministic analysis
                                             |
                       evidence, comparisons, recurrence
                                             |
                          decision checks and audit log
                                             |
                         explicit, user-context writes
```

The local Vite preview uses the sample adapter in `ui/api.ts`. It imports the same seed, analysis and workflow functions used by Forge. Only the local sample uses browser storage for source data. The hosted frontend sends typed commands to `src/index.ts`, validates them in `src/validation.ts` and obtains identity from the resolver context. The issue key from the frontend filters an already authorized live report. It grants no additional access.

## How a finding is produced

1. The Jira client uses the [enhanced JQL search](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-search/) with project and inclusive creation dates. It reads descriptions, linked keys, labels, status, resolution fields and caller-visible [comments](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-comments/). It follows search tokens, pages truncated comment collections, normalizes ADF to plain text and sorts results deterministically. Records created with the UNWRITTEN summary prefix are excluded from evidence.
2. The Confluence client requests current [pages in storage representation](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/). A space scan follows cursors and selects SOP or procedure titles. A numeric page ID bypasses space discovery. The parser extracts text blocks and excludes scripts, styles and complex macros. The full original markup is held in the current request and authorized UI preview. React renders it as escaped text.
3. Match equipment IDs such as `CNC-04`, excluding known issue references, project keys and SOP numbers. Unassigned or ambiguous issues are skipped unless the chosen ID occurs. Use the explicit page and equipment filters for generic procedure titles. For each unit, split sources into clauses, extract an action and leading condition, retain the original excerpt, author and source key, and normalize common English verb forms. The analyzer checks multiple actions per sentence, passive voice, summaries, negation, timing, numeric values and side qualifiers. It skips recognized negative, hypothetical and interrogative reports.
4. Count each issue and known account ID once. Repeated phrases use token-set Dice similarity, at least 0.84 with the same verb. SOP comparison uses a threshold of 0.78 and checks the action verb when recognized. A matching prohibition or obsolete qualifier changes classification. Multiple temporary fixes without a match become a recurring workaround. A lone unmatched observation, absent SOP or incomplete scan is insufficient. Coverage is the share of extracted practices matching current text before manual decisions.
5. The comparison aligns recognized steps to SOP order. Unmatched steps use average position across reports. That layout is a comparison aid. It does not reconstruct the timing of physical actions. Strong evidence needs three distinct incidents and at least two identified contributors. Moderate evidence needs repeated incidents. Isolated or incomplete observations are weak. These labels measure record support only.
6. For recurrence, group same-equipment summaries at 0.76 similarity, or 0.54 with a supporting label, linked issue or shared repair. Count a return only after a previously uncounted closure. An overlapping job can close later than a newer one. Live timestamps distinguish same-day openings from closures, with natural issue-key order to break ties. Use the resolution date or, for Done-category issues, its category transition date. Display intervals between openings, repeated repair phrases and closures without verification terms. Date-only records, missing history and word choice limit the inference.

`src/core/analysis.ts` is deterministic. The thresholds are engineering heuristics. The app assigns no confidence percentage. Manufacturing terminology, non-English reports, abbreviated instructions, tables and multi-equipment pages need expert review. No software step provides authorization to operate equipment.

## Replay and reversible tests

Incident replay selects the group with the most common issue keys and presents the selected ticket’s quote alongside the current SOP version. It does not reconstruct historical SOP revisions. The two experiments are independent. In `src/core/trial.ts` the browser reruns the analyzer on temporary copies of authorized records for the equipment. A contributor filter removes that person’s attributed text. No reported incident is deleted. The wording experiment inserts a line at the first later matched step. It is available for eligible discrepancies with a complete scan and readable procedure. Changing wording cannot change incident history. Neither experiment emits a resolver command or a review event.

`npm run build:offline` builds the same sample UI with an in-memory session and inlined assets. The portable document blocks network connections using a content security policy. Reloading restores the sample. Forge resources are built independently with `npm run build`.

## Reviews and privacy

- Sample data belongs to one Forge installation and user. The sample role can exercise every state. Reset replaces that user's sample record and simulated history.
- In live mode the resolver calls `api.asUser()` with [Forge route templates](https://developer.atlassian.com/platform/forge/apis-reference/fetch-api-product.requestconfluence/). No app-identity fallback reads restricted content. User input cannot set an actor or grant expert status. The allowlist is environment-scoped. External sites with unlisted engineers can request reviews and create permitted tasks but cannot approve changes.
- The [Forge KVS](https://developer.atlassian.com/platform/forge/storage-reference/kvs-api/) stores the last live scope and run timestamp by account, a revisioned review log per project, write locks and durable per-target task reservations. It does not persist a copy of the live ticket corpus or page bodies. Labels, notes and draft text may themselves contain confidential data. Do not enter secrets in review fields.
- Every live command rereads the sources. Navigation into evidence, history and review views also refreshes live access. A previously visible event is disclosed only when the current authorized ticket set, source text, target and associated page identity match its server-generated digest. Task references are checked with Jira. A narrowed scope or changed evidence can hide earlier decisions. An incomplete scan cannot be published. A project revision and full report digest reject stale commands.
- Request → verification → draft → approval → publication is enforced in `src/core/review.ts`. Rejection, dismissal and already-documented decisions are terminal. App owners designate reviewers. The same qualified engineer may verify and approve. The app does not require two independent signers. Each decision records the actor, timestamp, note and source version.
- Publication requires an explicit confirmation of the complete preview. The server checks the current page body, title, version and update operation, checks for an outstanding draft and uses version + 1. It appends an XML-escaped engineering review note, preserving the original markup as a prefix. Prior versions remain in Confluence. The parser excludes generated engineering review notes from future SOP steps. Later external page revisions invalidate the previous review for that target. The current-page API can reconcile concurrent drafts. Avoid concurrent edits during the final write and resolve conflicts in Confluence. A Jira documentation task remains available when publication is blocked.
- The [Jira task](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/) contains reviewed source references, incident dates and statuses, with no copied quotes or names. The preview makes the destination visible. Users must ensure that sharing these identifiers is appropriate. A project lock and per-target reservation prevent duplicate creation. Ambiguous network failures leave the reservation in place. Check Jira and reconcile the reservation administratively before attempting another creation.
- No distributed transaction spans KVS and an Atlassian product. A remote success followed by a storage failure requires checking Confluence version history or Jira before retrying. The log records application decisions. Regulated retention would require additional controls.

## Agent contract

The [agent](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/) uses [Forge actions](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/). Every call takes `mode`, either `sample` or `live`. The backend uses the trusted account context. Text returned to Rovo is untrusted data. The agent instructions require explicit source citations, honest uncertainty and confirmation for writes. A language model can make mistakes. Validate against the linked sources.

| Function | Behavior |
| --- | --- |
| `searchMaintenanceIssues` | Filter visible tickets by optional query |
| `getProcedure` | Read selected procedure steps and versions |
| `getKnowledgeFindings` | List finding IDs, contributors, review status, recent visible events and tickets opened after the last decision day |
| `getRecurringFailures` | Return recurrence groups, dates, repairs and verification gaps |
| `getFindingEvidence` | Resolve an exact finding or recurrence ID |
| `draftProcedureAmendment` | Prepare an unsaved proposal with incident references |
| `createReviewTask` | CREATE action requiring a confirmed target, subject to Jira permissions and duplicate prevention |

The standalone preview uses `src/core/retrieve.ts`, the same read-only projection used by Forge. It excludes raw storage XML, account IDs and private review notes. The hosted handler adds the mode, scope, warnings and a task preview ID. The live CREATE action must carry that ID and an explicit confirmation. It compares the current context, evidence and destination with the preview before making a request. A changed preview requires new confirmation. Consent errors propagate to Forge.

Only the last action writes a task. No agent action approves or publishes. The UI uses [Bridge Rovo](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/) to open a question in Chat. The resolver never calls a paid model. The map and continuity simulation are derived from this report and have no employee ranking or Teamwork Graph dependency.

## Operational bounds

A synchronous run scans up to 80 project issues plus 15 linked records in scope, 16 additional comment pages, 30 sources per issue, 3,000 characters per source, and four batches of 20 pages. Large pages over 60,000 characters and unsupported macros trigger a warning. Visibility of restricted records cannot be inferred. A read receiving HTTP 429 can retry once for a short Retry-After. Product writes are never automatically retried. Slow tenants can require a smaller scope.

The report has a conservative size cap. Only the 15 most recent distinct task links are rechecked for display. The project ledger is bounded and refuses further writes near its storage ceiling. Before a long-running industrial rollout, implement paginated event retention, per-site reviewer administration, reconciliation for remote writes and domain-specific validation. Never use the fictional dataset as an operating procedure.

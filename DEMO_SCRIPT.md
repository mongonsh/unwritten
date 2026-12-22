# UNWRITTEN · Six incidents. One missing step.

[Watch the submitted Codegeist demo](https://www.youtube.com/watch?v=IdcesBFZfWw)

## Extended local walkthrough

[Watch the extended English demo](docs/media/UNWRITTEN.mp4) · [Subtitles](docs/media/UNWRITTEN.srt) · [Video thumbnail](docs/media/cover.png) · [Devpost cover](docs/media/gallery.png)

**Runtime 2 minutes 59 seconds.** The included recording captures the local app with fictional Aozora data. Its English narration was synthesized offline with [Kokoro-82M](https://huggingface.co/mlx-community/Kokoro-82M-bf16) using the af_heart voice. All visible tasks and page changes are sample operations. The action preview shows data retrieved by the app. It contains no hosted chat response.

## Recording the installed app

Start a fresh sample with Settings → Reset demo data. Keep the product frame and workspace label visible. For the bonus demonstration, record an actual Rovo interaction on an authorized installation in place of the local preview at 1:48. Allow up to 35 seconds for the replacement. Check the returned IDs before recording. This keeps the combined demo under four minutes.

Choose **Ask Rovo** and ask “Which sample CNC-04 reports support the missing comparison? Quote two comments, cite the procedure version and say what remains uncertain.” Compare the response with MNT-102 and MNT-144. Record the actual output. If the citations check out, narrate “Unwritten traced that observation to two different comments and version three of the procedure. We can check the quotes ourselves. The cause of the drift remains open.” If the result differs, describe what actually happened.

## Shot list and narration

### 0:00 · Hold the overview with the CNC-04 blueprint and Sample workspace visible.

“Imagine your most experienced engineer retires tomorrow. What knowledge disappears with them?”

### 0:07 · Open Recurring Failures and select CNC-04.

“At Aozora, a fictional parts plant in Kobe, a machining problem keeps coming back.”

### 0:13 · Open MNT-369, then return to MNT-102.

“Look at CNC-04. Five tickets were closed. The sixth was reopened for the same dimensional drift.”

### 0:21 · Show the first ticket, then return to Overview.

“Here’s a clue in Kenji’s Jira comment. He compared the first piece against a reference sample.”

### 0:27 · Choose SOPs reviewed → SOP-104. Hold on steps 2 and 3.

“Now read the official Confluence procedure. Review the dimensional report. Record the result. Where’s the comparison?”

### 0:36 · Run analysis with the full default scope.

“UNWRITTEN checks the language of maintenance reports against the procedures for each machine. Let’s run it on all forty-eight tickets.”

### 0:44 · Point to the gap count and choose Compare procedures.

“Eight potential gaps. Open the first one. On the left, the official procedure. On the right, what people reported doing.”

### 0:53 · Highlight amber step 03, then the empty space in the official column.

“Look at step three. Six reports describe the same check. In version three of the procedure, that space is empty.”

### 1:00 · Open step 03. Scroll through the cited comments and close the drawer.

“Every observation leads back to the original words, the contributor, and the ticket.”

### 1:06 · Choose Replay incidents. Let all six reports appear.

“Watch the pattern build, incident by incident. Different dates. Different wording. Four contributors describe the same comparison.”

### 1:17 · Open Check sources, uncheck Kenji, then choose Restore all.

“But what if Kenji left tomorrow, and we lost his records? Exclude him. Four other reports still support the finding.”

### 1:25 · Choose Test a change. Replace the wording with “Archive the batch report” and run it.

“Now challenge the software. Try an unrelated line in a temporary copy. Run the test. The gap stays open.”

### 1:33 · Reset wording. Run the test. Hold on 5 → 5.

“Restore the missing comparison and run it again. Now the wording matches. But look at the five returns after closure. Still five.”

### 1:42 · Review the original finding.

“A better document doesn’t prove the machine is fixed. Those are two different decisions.”

### 1:48 · Open Ask Rovo in standalone mode. Cycle through Evidence, Recurrences and Draft note.

“Here’s a local preview of the actions behind our Rovo agent. We can inspect the evidence it retrieves, trace the returns, and request an unsaved draft.”

### 1:59 · Request expert review. Reopen from Review Queue, verify, and record the SOP version.

“A qualified engineer makes the decision. In this sample workspace, we request a review and record what the engineer verified.”

### 2:08 · Draft an amendment. Review the text and save it as a note.

“The proposed note is editable. It asks engineering to evaluate the practice before anyone changes how they work.”

### 2:16 · Approve with a reason, inspect the original, confirm and publish to the sample only.

“Approval and publication are separate. We check the version, preserve the original steps, and append the approved note to the sample page.”

### 2:25 · Show the History page.

“The audit history shows who made each decision, when, and why.”

### 2:29 · Create an investigation on the recurring failure. Preview, confirm and open DEMO-1001.

“The recurring failure gets its own investigation. Preview the timeline, then confirm. The sample task links all six reports without copying private comments.”

### 2:41 · Open Knowledge Map, select ROBOT-07 and exclude Aiko Yamamoto.

“Where else might knowledge disappear? On the robot cell, remove Aiko’s records. The backup ledger now has no identified contributor.”

### 2:50 · Finish on the CNC-04 cover.

“UNWRITTEN helps manufacturers preserve the knowledge hidden between what their procedures say and what their people actually do.”

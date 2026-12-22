## Six incidents. Four engineers. One missing step.

> Before handover, compared the first piece against the reference sample.

That sentence is buried in Jira ticket MNT-102 at Aozora, our fictional automotive parts plant. Four engineers describe the same check across six reports of dimensional drift on CNC-04. In Confluence, SOP-104 goes straight from reviewing the dimensional report to recording the result.

If the most experienced engineer left tomorrow, who would know to look for that missing check?

## Let the reviewer challenge the finding

UNWRITTEN puts the official procedure beside what engineers reported doing. Select amber step 03 to see the original comments, issue keys and contributors.

- **Replay the incidents.** Five tickets closed. The problem returned five times.
- **Remove one contributor.** Exclude Kenji Sato and four reports from three other engineers still support the finding.
- **Test the wording.** Add the comparison to a temporary copy. The documentation gap disappears. All five returns remain.

That last distinction matters on a factory floor. A team can improve its instructions and still need to investigate the machine. A designated expert reviews the evidence before any publication.

## How it works

A Forge app brings the comparison into Jira through a global page and an issue panel. A TypeScript engine groups observations by equipment, compares actions and conditions against Confluence steps, and counts distinct incidents. One challenge was separating a missing step from an unreadable procedure. Incomplete access now prompts a warning.

The Unwritten Rovo agent retrieves the same evidence. In the installed sample workspace, it quoted MNT-102 and MNT-309, identified SOP-104 version 3 and traced all six incidents in order. It cannot approve or publish changes.

## What we verified

In a separate test with synthetic records on a live development site, three Jira issues and one Confluence page produced one potential gap and two returns after closure. Removing the sole contributor eliminated all supporting excerpts. The Jira issue panel opened the same finding in pending review.

The [video](https://www.youtube.com/watch?v=IdcesBFZfWw) uses fictional sample data. Live expert approval and publication still need end-to-end verification. In a plant pilot, we would measure how quickly engineers locate supporting evidence and how often they reject suggested gaps.

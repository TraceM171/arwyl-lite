# Field study: rules for a kind of work are not opened when the work starts (2027-01-01)

A mobile-app consumer on the OpenCode package, one DeepSeek agent, 2026-12-18 to 2027-01-01: 28 stretches of work between compactions, from the stored transcripts. Then a test of a new wording.

## Seen

- The mandatory files were read again in 25 of 28 stretches. The file with the rules for writing tests was opened before the first test in 3 of the 18 stretches that wrote tests, and in none of the last 13.
- The agent broke a test rule it had written itself a week earlier. It had followed it while the compaction summary carried it, and not after the summary dropped it.
- File size was minor: the file (443 lines) was mostly not opened at all. Files over 20 KB were read in part 65% of the time, smaller ones 32%.
- The rule was filed beside a related word, under a heading for something else, and not named in the domain index.

## Test of the new wording

One real task of that project and two made for the test, replayed from the real commit on a copy in a sandbox, a fresh session each, the real hand-off note as the prompt, strong tier. Counted:
was the test rule in what the agent had read before it wrote its first test, and does the new test code break it. The measures were written down before the first run, but for the third task's.

| Task | Old wording: opened / broke the rule | Final wording: opened / broke |
|---|---|---|
| Tests and a fix for a service (the real one) | 1 of 5 / 3 of 5 | 4 of 4 / 0 |
| The same fix with a changelog entry (not used to tune the wording) | 1 of 5 / 2 of 5 | 4 of 5 / 0 |
| A screen change with a small test | 0 of 5 / 0 (the test file beside it is right) | 2 of 5 / 0 |
| **All** | **2 of 15 / 5 of 15** | **10 of 14 / 0 of 14** |

On the third task the release notes were opened in 3 of 5 and 5 of 5. Cost per run: $0.039 and $0.041; time the same. A first version without "however small a part" and "write out" did 5 of 5 on the
first task and 1 of 5 on the screen one. $1.49 in all, 39 runs.

## Not shown

- One project, one model, one rule counted; a few runs per cell.
- Every run began a fresh session. The observed miss came hours into other work. Eight replays of that (a review turn, then "fix now") stopped at once because the
  provider's balance was used up; they say nothing.
- Nothing was compiled: the sandbox has no Android SDK.
- Claude Code was not tested with the new text.

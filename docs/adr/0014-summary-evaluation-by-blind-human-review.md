# 0014: Summary evaluation by blind human review, with a versioned book set kept in the repository

- **Status:** proposed
- **Date:** 2027-01-02
- **Supersedes:** none

## Context

Milestone 0.6.0 evaluates summary quality, compares local models, and improves the prompts and
the long-book processing. PRD section 8 lists eight quality dimensions and asks for representative
books of different lengths and styles. ADR 0011 gives starting values (model, context size,
thinking off, temperature 0.3) to tune during evaluation, and says the better model becomes the
default by updating that ADR.

Five facts shape how evaluation works:

- One person reviews the summaries. Reading and scoring takes far longer than generating, so the
  method has to keep each judgement quick and consistent.
- A reviewer who knows which model or prompt wrote a summary is likely to be swayed by it.
- With a temperature above 0, two runs of the same book differ, so a small difference between
  runs can be noise.
- Project Gutenberg's robot access policy says the site is intended for human users and that
  automated access may be blocked.
- Evaluation runs need the local Ollama model, and the harness's test runs only reach the npm
  registry, so evaluations run on a developer's computer.

## Options considered

### How a summary is judged

1. A person marks each dimension pass or fail against written guidance, with a list of critical
   failures. Quick to decide and consistent between sessions.
2. A person scores each dimension on a 1 to 4 or 1 to 5 scale. Shows degrees of quality, but
   neighbouring scores drift in meaning and need more samples to show a real difference.
3. A language model judges the summaries. Fast and repeatable, but judges favour longer answers,
   the first of two answers and their own model family, and must first be checked against human
   scores, which do not exist yet.

### Where the books come from

1. Keep the plain texts in the repository, with their Project Gutenberg licence header intact and
   a checksum for each.
2. Download them from gutenberg.org for each run, or once into a folder ignored by git.

## Decision

Proposed, awaiting the owner's approval:

- Human review is the measure of summary quality. Each summary is marked pass, fail or not
  applicable on each of the eight dimensions of PRD 8, judged against reviewer notes for the book
  (premise, main themes, and the twists and ending that must not appear).
- Critical failures: wrong premise, an invented plot fact or claim, a major spoiler or the ending,
  a retelling that could replace the book, or malformed output.
- A summary passes when it has no critical failure and at least 6 of its applicable dimensions
  pass. A run is better than another when its pass rate is higher with no new critical failure. A
  regression is a lower pass rate on any dimension or a new critical failure.
- Scoring is blind: the reviewer sees summaries under random labels, in shuffled order, with no
  model, prompt or run name.
- No language-model judge in milestone 0.6.0. A judge from a different model family may be added
  later, in its own ADR, once enough human scores exist to check it against.
- About 8 Project Gutenberg books (short, medium and long; fiction and non-fiction at each length),
  preferably ones the reviewer has read, are kept as plain text in `api/eval/books/` with their
  licence header, source URL and checksum. Evaluation never contacts gutenberg.org.
- The evaluation runner calls the workflow service directly with an injected Gutenberg client. It
  sets a fixed seed (Ollama's `seed` option) for comparisons and can repeat each book to show
  run-to-run variation. Timings and token counts come from the provider's own report.
- Runner code, results and reports live under `api/eval/`; the rubric and how to run an evaluation
  are in `docs/system/evaluation.md`. Both are in vidhi's engineer write paths.
- A prompt change raises the prompt version and keeps the automated structure checks passing. Its
  evidence is a comparison report against the previous version, not a failing test.
- The model and the prompt are changed in separate runs, so each improvement can be attributed.
- Evaluation runs on a developer's computer and never in CI.

## Consequences

- Every model, prompt and processing change in this milestone is accepted by a scored comparison
  with the baseline, and results are never mixed across models or prompt versions.
- The book texts add a few megabytes to the repository.
- With about 8 books, one book moves a pass rate noticeably; reports show counts beside rates.
- Pass or fail does not show small gains within a dimension. If that matters later, a dimension
  can be split into several pass or fail checks.
- A hosted provider cannot rely on a seed (hosted APIs do not guarantee deterministic output), so
  its evaluation repeats each book and records the exact model version. That comparison belongs to
  the hosted-provider ADR, using the same book set, rubric and runner.
- The outcomes of model comparison and of the final recommendation update ADR 0011, or a new ADR,
  each in its own pull request for the owner.

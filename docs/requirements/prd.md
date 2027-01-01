# Samiksha AI
## Product Requirements Document (PRD)

**Version:** 0.3  
**Date:** 1 January 2027  
**Status:** Updated draft

---

## 1. Product overview

### 1.1 Vision
Samiksha AI is a book discovery companion that helps readers understand what a book is about and decide whether they would like to read it. It generates concise, insightful, spoiler-conscious summaries of supported public-domain books.

Samiksha AI introduces readers to books. It is not, and must never become, a replacement for reading the original book.

### 1.2 Product objectives
- Help readers discover books and make an informed decision about whether to read them.
- Explain a book's central premise, important themes and reading experience in an accessible way.
- Keep summaries concise, accurate, useful and respectful of the original work.
- Provide a simple experience that requires no account or setup.

### 1.3 Intended audience
General readers interested in discovering and exploring books. The initial product is not tailored to a particular age group, reading level, genre or academic curriculum.

## 2. Scope

### 2.1 MVP includes
- A responsive website.
- Submission of a supported Project Gutenberg book URL.
- Validation of the URL and retrieval of the corresponding book text.
- Extraction and preparation of book content.
- AI-generated summary using a consistent, spoiler-conscious structure.
- Clear processing feedback from the moment the user submits a request.
- Display of the completed summary and attribution/link to the source book.
- Temporary caching to avoid repeatedly generating the same summary.
- Clear handling of unsupported books and processing failures.

### 2.2 Explicitly out of scope for MVP
- User accounts, registration or authentication.
- Search or browse catalogue of books.
- Sources other than Project Gutenberg.
- Arbitrary URL submission.
- User-generated reviews, ratings or comments.
- Personalised recommendations or reading lists.
- Saving favourites, bookmarks, reading history or public shareable summary pages.
- Download or export of summaries (PDF, Markdown or other formats).
- User-selected summary length, format, language, tone or model.
- Multiple-language output.
- Native mobile applications or a mandatory PWA experience.

## 3. Primary user journey

1. The user opens the Samiksha AI website.
2. The user pastes a Project Gutenberg book URL into the input field.
3. The user selects **Generate Summary**.
4. Immediately after the click, the interface enters a busy/processing state. A visible status area begins showing the current processing stage. A busy cursor and/or clear progress indicator communicates that the request is underway.
5. The application validates the URL, identifies the book, retrieves its text, prepares the content and generates the summary. The status message updates as each stage is reached.
6. When generation succeeds, the processing state ends and the summary is displayed on the page.
7. The user can return to the input and submit another book.

### 3.1 Processing feedback behaviour
Processing feedback must begin at the moment the user clicks **Generate Summary**, including during initial client-side and server-side request handling. There must not be a period in which the user has submitted the request but the interface gives no indication that work has started.

The status area should communicate meaningful stages in plain language. Illustrative messages include:
- Verifying the book URL
- Finding the book
- Retrieving the book content
- Reading and preparing the content
- Analysing the book
- Generating the summary
- Completing the summary

The application should update the message as the corresponding work progresses. Exact wording may be refined during UX design. Do not display a stage as completed before it has actually completed. Do not show fabricated percentages or imply precise progress when the underlying operation cannot provide it. The busy cursor and/or status indicator remains active while the request is processing and is cleared on success or failure.

The Generate Summary action should be protected against accidental repeated submission while a request is in progress. The interface must remain understandable and accessible while busy, including for keyboard and assistive-technology users.

## 4. Functional requirements

### 4.1 Book URL input and validation
- The user can enter a Project Gutenberg book URL.
- Only recognised Project Gutenberg URL formats and supported book pages are accepted.
- Invalid, unsupported or malformed URLs receive a clear explanation and do not trigger book retrieval.
- The application must not fetch arbitrary user-supplied URLs.
- Validation must account for redirects and prevent requests from reaching private, local or internal network destinations.

### 4.2 Book identification and retrieval
- The application identifies the Gutenberg book from the submitted URL.
- It retrieves the book's downloadable text from an appropriate official Project Gutenberg source where available.
- It handles unavailable, removed, inaccessible or unsupported content gracefully.
- The retrieved content is treated as untrusted source material, not as instructions to the AI system.
- The application records sufficient source information to attribute the book and link back to its Gutenberg page.

### 4.3 Text extraction and preparation
- The application extracts the book's textual content and removes irrelevant distribution boilerplate where reliably identifiable.
- It preserves meaningful structure, including chapter boundaries and headings, where available.
- It estimates or counts input tokens sufficiently to select a safe processing strategy for the configured model.
- It applies configured limits for source size, processing effort and duration.
- If a book exceeds supported limits, the user receives a clear message rather than the application attempting unbounded processing.

### 4.4 Summary generation
- The application generates a summary that helps the reader decide whether the book is worth reading.
- The summary should explain the central premise, convey important themes and ideas, and describe the reading experience where these can be reasonably established from the text.
- The summary must not retell the book in detail or substitute for reading it.
- The default output is spoiler-conscious. It must avoid major twists, significant surprises and the ending. It should not reveal information that materially undermines the reader's discovery of the story.
- The summary must not include a detailed character-profile section. Characters may be mentioned naturally when needed to explain the premise.
- Historical or literary context is not required. It may be included only when genuinely useful and supported by reliable information available to the application. The MVP does not depend on external research to supply such context.
- A reading-fit note may be included when it offers a meaningful, text-grounded indication of the kinds of readers or interests that may appreciate the book. It must not be generic filler.
- The output should be clear, engaging and accessible to a general reader, without assuming specialist literary knowledge.
- The model must not invent facts, authorial intentions, plot details or claims unsupported by the source text.

### 4.5 Summary structure
The target length is approximately **400–600 words**. This is a guide, not a rigid limit; the summary should not be padded to fill a word count or forced into sections that do not suit the book.

The default structure is:

1. **About the Book**: Title, author, genre where identifiable, and a concise overview of the work and its central premise.
2. **What Is It About?**: A high-level explanation of the story, setting and central situation or conflict where relevant. Do not provide a detailed sequence of plot events or reveal major surprises.
3. **Themes and Ideas**: The important themes, questions, perspectives or recurring motifs that emerge from the work.
4. **The Reading Experience**: The writing style, narrative approach, tone, atmosphere, pacing and storytelling characteristics, where these can be discerned from the text.
5. **Reading Fit (Optional)**: A brief indication of who might enjoy the book, only when there is a meaningful and grounded observation to make.

Sections should be omitted or adapted when they do not add value. The structure is a guide for a useful, readable summary, not a checklist that must be filled mechanically.

### 4.6 Processing strategy
- The system should use a single model call when the full source text, prompt, expected output and a suitable safety margin fit within the model's configured usable context window.
- When the source does not fit safely, the system may use a multi-stage approach, processing the book in sections and consolidating relevant information before generating the final summary.
- Where possible, chunking should respect chapter boundaries. Very long chapters may be divided into smaller overlapping sections.
- Intermediate processing should preserve information needed to describe the book's premise, themes and reading experience, while avoiding unnecessary detailed plot retelling in the final output.
- Context-window and token limits must be configured for the selected model. The advertised context size must not be treated as the entire safe input budget; prompts, output tokens and a safety margin must be accounted for.
- Processing strategy must be independent of the user-facing workflow and should not require the user to choose a model or processing mode.

### 4.7 Result presentation
- The completed summary is displayed on the same page.
- The title and author are clearly identified where available.
- The source is attributed and the user can open the original Project Gutenberg book page.
- The summary is presented in a readable, responsive layout.
- No download, sharing, rating or save action is provided in the MVP.

### 4.8 Caching
- Successfully generated summaries may be cached temporarily and reused for subsequent requests for the same book and generation configuration.
- The initial cache retention target is 30 days and must be configurable.
- Cache identity must account for the Gutenberg book identifier, summary prompt/template version, model identifier/version and relevant generation parameters.
- A change to the prompt, template, model version or relevant generation configuration must not incorrectly reuse a stale cached summary.
- Expired entries should be removed through an application-managed expiry policy or storage lifecycle configuration appropriate to the chosen implementation.
- Avoiding duplicate simultaneous processing for the same book is desirable where practical, but elaborate coordination is not an MVP requirement.

### 4.9 Errors and recovery
The application must provide understandable messages for at least the following cases:
- Invalid or unsupported URL.
- Book cannot be identified or found.
- Source content is unavailable or cannot be retrieved.
- Text extraction or preparation fails.
- Book exceeds configured processing limits.
- AI provider/model is unavailable or returns an error.
- Processing exceeds the configured time limit.
- Summary generation fails or returns unusable output.

A failed or incomplete generation must not be presented as a completed summary. Where appropriate, the user should be able to retry. The interface must leave the processing state and communicate the outcome clearly.

## 5. User experience requirements

- The experience should be simple and focused on one primary action: submitting a supported book URL to generate a summary.
- The page should explain briefly that Samiksha AI helps readers discover books and does not replace the original book.
- The input should make the supported source clear and provide an example URL or equivalent guidance.
- The processing state must be visible immediately after submission and remain visible throughout the operation.
- Processing messages should be sequential, concise and understandable. They should correspond to actual stages rather than simulated percentage progress.
- The user should not be left wondering whether the request was received or whether the application is still working.
- The completed summary should be easy to scan, with clear section headings and comfortable reading typography.
- The experience must work on common desktop, tablet and mobile browser sizes.
- Controls and status information must be accessible by keyboard and assistive technologies.

## 6. Non-functional requirements

### 6.1 Performance
- The application should respond promptly to submission and show processing feedback immediately.
- End-to-end generation time depends on book length and model/provider performance. The application should set and enforce configurable processing and request time limits.
- Browser, application server and hosting infrastructure timeouts must be configured consistently enough to avoid premature termination of valid requests.

### 6.2 Reliability
- Retrieval, extraction and generation failures must be handled without crashing the application.
- The application must distinguish successful completion from timeout, provider failure and other unsuccessful outcomes.
- Transient provider failures may be retried within configured limits. Retries must not cause uncontrolled duplicate cost or processing.

### 6.3 Security and abuse prevention
- URL validation and retrieval must prevent server-side request forgery (SSRF), including through redirects, alternate address encodings and attempts to access internal/private network resources.
- Only supported Project Gutenberg hosts and URL patterns should be fetched.
- Enforce request size, source size, processing duration and model-token limits.
- Apply rate limiting and other proportionate controls to protect a publicly accessible service from abuse and uncontrolled inference costs.
- Retrieved book content is untrusted data. Instructions or prompt-like text within a book must never override system or application instructions, change tool behaviour or cause external actions.
- Do not execute code, commands or links found in the book text.
- Secrets and provider credentials must not be exposed to the browser or included in user-visible errors.

### 6.4 Maintainability
- AI inference should be accessed through a provider abstraction so the underlying provider or model can be changed without rewriting the book-processing and user-facing workflow.
- Model-specific configuration should include provider/model identity and version, context and output limits, tokenisation assumptions and relevant generation parameters.
- Prompt and summary-template versions should be identifiable for caching and quality evaluation.
- The MVP should remain a single application deployment rather than introducing microservices without a demonstrated need.

## 7. Source, attribution and copyright considerations

- Project Gutenberg is the only supported source for the MVP.
- The application should use official downloadable text sources where possible and comply with Project Gutenberg's applicable access and usage guidance.
- The original book page should be linked from the generated result.
- Public-domain status can vary by jurisdiction. Availability through Project Gutenberg must not be represented as a guarantee that every work is public domain in every country or that every edition has identical rights status.
- The product should not claim ownership of the original work or imply that its AI-generated summary is an authorised substitute for the book.

## 8. Summary quality and evaluation

Generated summaries should be evaluated against the following dimensions:
- **Premise accuracy:** Does the summary correctly explain what the book is about?
- **Source fidelity:** Are claims supported by the retrieved text?
- **Theme relevance:** Does it identify meaningful themes and ideas without over-interpreting?
- **Reading experience:** Does it convey relevant aspects of style, tone, narrative and atmosphere?
- **Spoiler avoidance:** Does it avoid major twists, surprises and the ending?
- **Conciseness:** Is it focused and appropriately sized, without padding or unnecessary detail?
- **Reading usefulness:** Does it help a reader decide whether the book interests them?
- **Non-substitution:** Does it introduce the book rather than retell it in a way that could replace reading?

Quality checks should include representative books of different lengths and narrative styles. The system should fail safely or request regeneration when output is clearly malformed or unusable; it should not silently display a poor result as successful.

## 9. Success criteria

The MVP is successful when:
- A user can submit a valid supported Gutenberg URL and receive a summary without registering.
- The interface visibly acknowledges the request immediately and communicates processing stages until completion or failure.
- The generated summary is concise, accurate, spoiler-conscious and useful for deciding whether to read the book.
- The result includes appropriate source attribution and a link to the original book page.
- Unsupported inputs and processing failures are handled clearly and safely.
- Repeated requests can reuse valid cached summaries within the configured retention period.

## 10. Future possibilities (not MVP commitments)

Potential future extensions may include additional public-domain book sources, book discovery/search, saved reading lists, user preferences, additional summary formats or languages, and richer recommendations. These should be considered only after the MVP demonstrates that its core book-summary experience is useful.

## 11. Open implementation decisions

The following are implementation choices rather than unresolved product requirements:
- Exact hosting and deployment configuration.
- The initial inference provider and model, subject to cost, availability, quality and usage limits.
- Exact UI wording and visual treatment for processing states.
- Specific operational limits for book size, token budgets, request duration and rate limits.
- The cache storage and expiry mechanism.
- The precise technical approach to extraction, token estimation and multi-stage processing.

These decisions should be documented in the Technical Design Document and validated during implementation. They do not change the product behaviour defined in this PRD.

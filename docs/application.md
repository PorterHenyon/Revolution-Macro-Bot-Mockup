# Discord Message Content Intent: answers for this version of the bot

Every answer below matches the code in this repository. Fill the [BRACKETS] with real facts and check each answer is still true before submitting.

## GitHub repository description
**Short (the "About" box, under 350 characters):**
> Consent-based support-ticket Discord bot for the Revolution Macro community. Staff help users in private threads; on close, AI turns the conversation and masked log into a structured bug report for the developer. Encrypted, 30-day retention, /forgetme.

**Topics:** `discord-bot` `discord-py` `support-tickets` `bug-reports` `privacy` `gemini`

## Application Details

**What does your application do?**
> Revolution Macro Helper is a support-ticket bot for the Revolution Macro community, an automation macro for Bee Swarm Simulator. An admin posts a panel with an Open ticket button. When a user presses it, they see a notice that the conversation will be recorded and analyzed by AI, and a private thread is created with the support staff. A pinned banner in the thread repeats the notice and tells staff it covers their messages too. The bot records the conversation in that thread only: user messages, staff messages, and text log files the user attaches. Usernames in file paths, tokens, API keys, emails and IP addresses are masked before storage. When staff run /close, an AI model (Google Gemini, inference only) writes a structured bug report (version, environment, steps, staff findings, related-ticket count), which is posted with the masked log and a transcript link to staff-only channels for the developer. Users can run /mydata to see and download what is stored and /forgetme to delete it, and everything is deleted automatically after [30] days. No other channel and no DMs are read. Source code and a design mockup: [GitHub URL]. Demo video: [URL].

**Do you have a public Privacy Policy telling your users about their data usage?** Yes

**Where is your Privacy Policy available?** (This asks where users are told about it, not for a URL.)
> The policy is linked from the Open ticket panel (a "Privacy policy" button), from the recording notice pinned in every ticket thread, from the /privacy command, and from the bot's profile. Users see the notice before any recording starts.

**Please share a link to your Privacy Policy.** https://revolutionmacro.com/legal/discord-bot/privacy.html

(The form has no Terms of Service field, so the terms URL isn't needed. Only make the bot-profile claim true by adding the link to the bot's About Me.)

## Privileged Gateway Intents
Select **Message Content Intent only**. Do not select Presence or Server Members.

**Can users opt out of having their message content data tracked?**
Yes. Recording starts only when a user presses Open ticket after seeing the notice, so a user who doesn't want to be recorded never opens one. Users can also delete stored data any time with /forgetme.

**Are you storing message content data off-platform?**
Yes. Ticket transcripts, AI summaries and text log files are stored in an encrypted database, for [30] days at most.

**Will the message content data be used to train machine learning or AI models?**
No. Text is sent to Google Gemini under [paid-tier / data-not-used-for-training terms] for inference only, to write the bug summary. It is not used to train or fine-tune any model by us or, under those terms, by the provider.

**Why do you need the Message Content intent?**
> The value of a ticket is the conversation itself: the user's description of the problem, staff's questions and findings, and the attached log. To build a complete bug report for the developer, the bot must read the text of messages in ticket threads. Slash commands and mentions can't capture a back-and-forth between a user and staff. We limit exposure: only ticket threads are read, only after the user presses a button that shows a recording notice, personal data and secrets are masked before storage, text is encrypted at rest, data is deleted after [30] days or on request, and message content is never used for AI training.

**Please provide links to screenshots and/or videos that demonstrate your use case**
A screen recording of the real bot in a test server: press Open ticket, chat as user and staff, attach a log, /close, show the report in the developer channel, then /mydata and /forgetme. Add the design mockup (docs/mockup/index.html) only as a clearly labeled design, never in place of the recording.

**Are you storing user message content data for 30 days or less?**
Yes. Set RETENTION_DAYS to 30 or lower and keep the privacy policy identical.

**How do users contact you to request deletion of their activity data?**
> Users can delete their data themselves at any time with /forgetme in Discord. They can also email [contact email] or open a ticket in the Revolution Macro server, and we will delete it within [7] days. These options are listed in our privacy policy.

**Are you encrypting the data that you store at rest, as is required by our developer policy?**
Yes, but only once it's true. Message text, summaries and logs are encrypted in the application (Fernet) and user IDs are stored only as salted hashes. Also encrypt the disk or volume that holds the database and its backups. Then answer:
> Yes. Stored data is encrypted at rest in the application with AES-based Fernet encryption, and the database volume and backups are encrypted with [LUKS / BitLocker / provider disk encryption]. Data in transit uses TLS. Access is limited to [roles] and stored data is deleted automatically after [30] days.

## Before you submit (checklist)
- [ ] The test-server demo works end to end and is recorded.
- [ ] Gemini key is on a paid tier, and the privacy policy names Google as the AI provider and says staff messages and log files are recorded.
- [ ] RETENTION_DAYS is 30 or lower, and the privacy policy says the same.
- [ ] Contact email in the policy is a real inbox.
- [ ] Disk or volume encryption is on.
- [ ] You submit from the application that will run the bot, and its owners agree to it.

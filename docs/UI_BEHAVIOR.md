# UI Behavior

## Quiz

The quiz is mobile-first at a 390×844 reference viewport. It collects identity and separate consent before the quiz, presents neutral answers with randomized order where enabled, retains the supplied Final Round reference, uses an analyzing transition, then reveals result identity, detail, sharing, and mission completion. Retry and result visibility follow quiz configuration.

## Live monitor

Sizes scale with the screen, from 720p to 4K. At 1920×1080, rotate exactly four main slides: overall, DKV, MPLB, and PM. Retain a fixed right sidebar on every slide with QR and compact activity feed. Poll lightweight statistics and latest activity endpoints. New entries animate upward from the bottom; oldest leaves at top; the newest is highlighted with a short confetti burst, and results that arrive together appear one by one. Polling must recover by itself after a failed or stalled request. Example entry: “Halo, Anggita P. Anda Cocok di Jurusan DKV.” The public monitor endpoint only returns the shortened name. It is a compact entry, never a full-screen popup.

## Admin

Desktop-first screens allow non-technical staff to manage school profile, appearance, programs, quizzes, questions, campaigns, QR/links, participants, results, analytics, monitor settings, and settings without source edits.

## Share result

- The share card is a JPG drawn in the browser, 1080x1920 (Story) or 1080x1350 (Feed). It is ready before the share button is tapped, because browsers reject a share that starts too long after the tap.
- Program colours come from the result snapshot. A program without a stored colour gets the same fallback colour as on the monitor.
- Shared links lead to the quiz (`/play/{alias}`). The result page itself only opens in the browser of the participant.
- Social apps show `public/assets/social/quiz-preview.jpg` for quiz links.

## Names on the public screen

- The quiz form accepts letters and name punctuation only, and rejects words from `resources/moderation/blocked-names.php`. The filter undoes common spelling tricks. School and class are checked against the strictest words only.
- The monitor shows "Peserta" for a stored name that contains a blocked word, and for a name that staff hid under Admin > Nama di layar. The result still counts.
- The filter cannot recognise the name of a real person used as a joke. During an event, someone should watch Nama di layar on a phone.

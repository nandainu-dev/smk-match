# UI Behavior

## Quiz

The quiz is mobile-first at a 390×844 reference viewport. It collects identity and separate consent before the quiz, presents neutral answers with randomized order where enabled, retains the supplied Final Round reference, uses an analyzing transition, then reveals result identity, detail, sharing, and mission completion. Retry and result visibility follow quiz configuration.

## Live monitor

Sizes scale with the screen, from 720p to 4K. At 1920×1080, rotate exactly four main slides: overall, DKV, MPLB, and PM. Retain a fixed right sidebar on every slide with QR and compact activity feed. Poll lightweight statistics and latest activity endpoints. New entries animate upward from the bottom; oldest leaves at top; the newest is highlighted with a short confetti burst, and results that arrive together appear one by one. Polling must recover by itself after a failed or stalled request. Example entry: “Halo, Anggita P. Anda Cocok di Jurusan DKV.” The public monitor endpoint only returns the shortened name. It is a compact entry, never a full-screen popup.

## Admin

Desktop-first screens allow non-technical staff to manage school profile, appearance, programs, quizzes, questions, campaigns, QR/links, participants, results, analytics, monitor settings, and settings without source edits.

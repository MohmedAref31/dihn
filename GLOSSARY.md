# Dihn (ذِهن) Domain Glossary

An encouraging, personalized Arabic-first external executive-function system and Second Brain that lowers task initiation friction, adapts to live energy, and unites action with zero-folder memory recall.

## Language

### Core Workspace & Capture

**User**:
An authenticated person who owns a dedicated **Workspace** and optional encrypted AI provider keys.
_Avoid_: Account, Tenant, Profile

**Workspace**:
The boundary that owns a user's **Focus Profile**, **Brain Dumps**, **Tasks**, **Goals**, **Memory Notes**, **Save Points**, and **Focus Sessions**.
_Avoid_: Tenant, Account, Organization, Profile

**Focus Profile**:
The bounded set of curated ADHD preferences (**Coaching Persona**, sensory palette, visual timer style, offline soundscape, custom default duration, **Prayer Anchor** location/method/buffer, **Focus Cap**, workweek, and **Dopamine Menu**) belonging to a **Workspace**.
_Avoid_: Settings Dump, Theme Config, Preferences Table

**Coaching Persona**:
The selected Arabic encouragement voice (`WARM`, `DIRECT`, or `CALM`) shaping both interface feedback and AI prompts.
_Avoid_: Tone Setting, Bot Personality

**Brain Dump**:
An unstructured text or voice input capturing everything currently weighing on the user's mind before sorting, preserved as searchable history inside the **Memory Vault**.
_Avoid_: Note, Inbox Item, Memo, Journal Entry

**Logical Day**:
The user's active daily cycle measured from the **Workspace**'s configured cutoff hour (default 4:00 AM) in their local timezone so late-night work is not prematurely flagged as missed.
_Avoid_: Calendar Day, Midnight Cutoff, Daily Sprint

### Goals & Progression

**Goal**:
A meaningful personal or work outcome—either a **Short Goal** or a **Long Goal**—that groups and motivates related **Tasks** and **Memory Notes**.
_Avoid_: Project, Epic, OKR, Folder, Milestone

**Short Goal**:
A time-bounded **Goal** spanning part of a day, a single day, or up to a week, with optional deadline **Checkpoints**.
_Avoid_: Sprint, Mini-project, Weekly Task

**Long Goal**:
An ongoing or multi-week **Goal** (such as learning English or reading a book) advanced incrementally via sequential **Tasks** without streak guilt.
_Avoid_: Habit, Streak, Resolution, Forever Goal

**Spotlight Goal**:
One of the active **Goals** (1–10 per **Focus Profile**, default 3, with gentle guidance above 4) surfaced in the **Workspace** to feed daily **Tasks** without triggering overwhelm.
_Avoid_: Active Project, Top Goal, Pinned Goal

**Paused Goal**:
A **Goal** safely resting off the active focus radar so it remains preserved without competing against the **Spotlight Goals**.
_Avoid_: Abandoned Goal, Backlog Project, Archived Goal

**Recurring Step**:
A reusable daily or workweek **Task** template owned by a **Goal** that materializes once per **Logical Day** only when its **Goal** is a **Spotlight Goal** and the day matches the **Workspace**'s configured workweek (Sunday–Thursday or Monday–Friday), silently retiring missed prior copies without guilt.
_Avoid_: Habit Rule, Cron Task, Recurring Ticket

### Focus & Execution

**Focus Cap**:
The **Focus Profile**-configured ceiling of active **Tasks** (2–4, default 3) allowed for the current **Logical Day** (one **Now Task** plus the **Today Queue**).
_Avoid_: WIP Limit, Max Tasks, Daily Quota

**Task**:
An actionable commitment—standalone or linked to a **Goal**—with a defined **Entry Step**, inferred energy cost, optional deadline, optional linked **Memory Notes**, and lifecycle state.
_Avoid_: Todo, Ticket, Action Item, Issue

**Now Task**:
The single **Task** currently occupying the primary focus stage; at most one **Now Task** exists per **Workspace** at a time.
_Avoid_: Active Task, Hero Task, Current Item

**Today Queue**:
The ordered list of queued **Tasks** waiting behind the **Now Task** within the **Focus Cap**.
_Avoid_: Daily List, Backlog, Sprint Queue

**Entry Step**:
One concrete, physical 2–5 minute action designed to break activation paralysis and initiate a **Task**.
_Avoid_: Subtask, Micro-step, First Step, Hint

**Close 10%**:
A three-checkbox rapid wrap-up sequence generated on demand to carry a **Task** from near-done to finished.
_Avoid_: Wrap-up Checklist, Subtasks, Final Steps

**Tunnel Focus**:
A distraction-free, full-screen view of the **Now Task**, **Entry Step**, visual focus timer, offline soundscape, **Save Point**, and quick distraction capture that hides the rest of the **Workspace** until manually exited.
_Avoid_: Goldfish Mode, Zen Mode, Fullscreen

**Friction Check**:
A lightweight three-choice inline prompt inside the **Now Task** that names the immediate blocker (overwhelm, urge/distraction, or low energy) and routes directly to a smaller **Entry Step**, **Memory Vault**, **Save Point**, or **Ignition Spark** without tracking history.
_Avoid_: Heart, Fight Mode, Emotion Log, Mood Tracker

**Energy State**:
The user's live cognitive bandwidth (`HEAVY`, `STEADY`, or `FLOW`) that dynamically adapts starting actions, timer defaults, and easier-task suggestions.
_Avoid_: Mood, Energy Score, Battery Level

### Safety Net & Continuity

**Memory Vault**:
A zero-folder holding space for **Memory Notes** and past **Brain Dumps**, searchable by unified recall and auto-linked to **Goals** and **Tasks**.
_Avoid_: Parking Lot, Folder, Wiki, Someday, Icebox

**Memory Note**:
A captured idea, distraction, reference note, or URL stored in the **Memory Vault** with optional tags and links to a **Goal** or **Task**; remains preserved as live context even after promotion into a **Task**.
_Avoid_: Parked Capture, Sticky Note, Bookmark, Ticket

**Checkpoint**:
An early warning window automatically opened 24–48 hours before a **Task** or **Short Goal** deadline and surfaced proactively inline inside the focus stage with direct action to prevent last-minute deadline ambush.
_Avoid_: Overdue Alert, Alarm, Reminder

**Save Point**:
A working-memory bookmark attached to a **Task** recording where the user stopped and the exact next two-minute move upon return.
_Avoid_: Bookmark, Draft, Session Note, Log

**Stale Task**:
A **Task** remaining open from a previous **Logical Day** that enters a zero-shame reset prompt (`Keep Today`, `Move to Later`, `Archive to Memory`, or `Let Go`).
_Avoid_: Overdue Task, Failed Task, Late Item

**Daily Launch**:
A brief, skippable opening check-in on a new **Logical Day** (or after missed days) uniting **Energy State** selection, one-tap **Stale Task** sweep, and **Night Brief** staging.
_Avoid_: Morning Routine Modal, Standup, Daily Audit

**Night Brief**:
An optional evening handoff selecting tomorrow's single starting **Task** and expected **Energy State** so the next **Logical Day** opens with the **Now Task** already staged.
_Avoid_: Sleep Setup, Evening Journal, Tomorrow Plan

**Win Log**:
A calm visible record of **Tasks** completed during the current **Logical Day** to counteract ADHD recall blindness and reinforce momentum.
_Avoid_: Archive, Completed History, Scoreboard

### Focus Sessions & Rhythm

**Focus Session**:
A persisted, pause-aware work block attached to a **Now Task** (and its **Goal**) or run freely without a task, recording every real focused minute without shame for early stops.
_Avoid_: Pomodoro, Sprint, Time Log

**Ignition Spark**:
A two-minute entry **Focus Session** used solely to break activation paralysis and optionally flow directly into a longer focus block.
_Avoid_: Mini-timer, Warmup

**Dopamine Menu**:
A personalizable list of brief offline five-minute recharge actions displayed during focus breaks to prevent distraction spirals.
_Avoid_: Break List, Rewards Shop, Habit Menu

**Hyperfocus Check-In**:
A gentle, non-jarring visual cue triggered after extended uninterrupted focus (45 or 60 minutes) inviting hydration, a pause, or mindful continuation.
_Avoid_: Hard Alarm, Forced Break, Timeout Popup

**Focus Rhythm**:
A calm seven-day view of actual focused minutes across **Logical Days**, replacing stressful daily streak counters.
_Avoid_: Streak, Burnout Meter, Score

**Peak Focus Window**:
The time-of-day window in which the user historically accumulates their highest focused minutes across completed **Focus Sessions**.
_Avoid_: Prime Time, Productivity Score

**Prayer Anchor**:
A wall-clock end target attached to a **Focus Session** tied to the next obligatory prayer minus an optional preparation buffer, so pausing tracks actual focused minutes without shifting the session past prayer time.
_Avoid_: Prayer Timer, Adhan Alarm, Salah Countdown

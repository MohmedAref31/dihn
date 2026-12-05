# Dihn (ذِهن) Domain Glossary

An external executive-function system for Arabic-first users that turns unstructured thoughts into a single clear starting move, protects working memory, and guides tasks cleanly across the final 10%.

## Language

### Core Workspace & Capture

**User**:
An authenticated person who owns a dedicated **Workspace** and optional encrypted AI provider keys.
_Avoid_: Account, Tenant, Profile

**Workspace**:
The boundary that owns a user's **Brain Dumps**, **Tasks**, **Parked Captures**, and **Save Points**.
_Avoid_: Tenant, Account, Organization, Profile

**Brain Dump**:
An unstructured text or voice input capturing everything currently weighing on the user's mind before sorting.
_Avoid_: Note, Inbox Item, Memo, Journal Entry

**Logical Day**:
The user's active daily cycle measured from 4:00 AM to 4:00 AM in their local timezone so late-night work is not prematurely flagged as missed.
_Avoid_: Calendar Day, Midnight Cutoff, Daily Sprint

### Goals & Progression

**Goal**:
A meaningful personal or work outcome—either a **Short Goal** or a **Long Goal**—that groups and motivates related **Tasks**.
_Avoid_: Project, Epic, OKR, Folder, Milestone

**Short Goal**:
A time-bounded **Goal** spanning part of a day, a single day, or up to a week, with optional deadline **Checkpoints**.
_Avoid_: Sprint, Mini-project, Weekly Task

**Long Goal**:
An ongoing or multi-week **Goal** (such as learning English or reading a book) advanced incrementally via sequential **Tasks** without streak guilt.
_Avoid_: Habit, Streak, Resolution, Forever Goal

**Spotlight Goal**:
One of at most three active **Goals** surfaced in the **Workspace** to feed daily **Tasks** without triggering overwhelm.
_Avoid_: Active Project, Top Goal, Pinned Goal

**Paused Goal**:
A **Goal** safely resting off the active focus radar so it remains preserved without competing against the three **Spotlight Goals**.
_Avoid_: Abandoned Goal, Backlog Project, Archived Goal

**Recurring Step**:
A reusable daily or weekday **Task** template owned by a **Goal** that materializes once per **Logical Day** only when its **Goal** is a **Spotlight Goal**, silently retiring missed prior copies without guilt.
_Avoid_: Habit Rule, Cron Task, Recurring Ticket

### Focus & Execution

**Focus Cap**:
The strict ceiling of three active **Tasks** allowed for the current **Logical Day** (one **Now Task** plus up to two in the **Today Queue**).
_Avoid_: WIP Limit, Max Tasks, Daily Quota

**Task**:
An actionable commitment—standalone or linked to a **Goal**—with a defined **Entry Step**, optional deadline, and lifecycle state.
_Avoid_: Todo, Ticket, Action Item, Issue

**Now Task**:
The single **Task** currently occupying the primary focus stage; at most one **Now Task** exists per **Workspace** at a time.
_Avoid_: Active Task, Hero Task, Current Item

**Today Queue**:
The ordered list of up to two queued **Tasks** waiting behind the **Now Task** within the **Focus Cap**.
_Avoid_: Daily List, Backlog, Sprint Queue

**Entry Step**:
One concrete, physical 2–5 minute action designed to break activation paralysis and initiate a **Task**.
_Avoid_: Subtask, Micro-step, First Step, Hint

**Close 10%**:
A three-checkbox rapid wrap-up sequence generated on demand to carry a **Task** from near-done to finished.
_Avoid_: Wrap-up Checklist, Subtasks, Final Steps

**Tunnel Focus**:
A distraction-free, full-screen view of the **Now Task**, **Entry Step**, focus timer, **Save Point**, and quick distraction capture that hides the rest of the **Workspace** until manually exited.
_Avoid_: Goldfish Mode, Zen Mode, Fullscreen

**Friction Check**:
A lightweight three-choice inline prompt inside the **Now Task** that names the immediate blocker (overwhelm, urge/distraction, or low energy) and routes directly to a smaller **Entry Step**, **Parking Lot**, **Save Point**, or **Ignition Spark** without tracking history.
_Avoid_: Heart, Fight Mode, Emotion Log, Mood Tracker

### Safety Net & Continuity

**Parking Lot**:
A calm holding area for **Parked Captures** so sudden ideas and distractions are preserved without derailing the **Now Task**.
_Avoid_: Someday, Icebox, Notes, Archive

**Parked Capture**:
A lightweight, non-actionable thought, distraction, or optional URL/link captured via direct paste or OS share target and stored in the **Parking Lot** without an **Entry Step** until promoted into a **Task**.
_Avoid_: Idea Task, Tangent Ticket, Reminder

**Checkpoint**:
An early warning window automatically opened 24–48 hours before a **Task** deadline to prevent last-minute deadline ambush.
_Avoid_: Overdue Alert, Alarm, Reminder

**Save Point**:
A working-memory bookmark attached to a **Task** recording where the user stopped and the exact next two-minute move upon return.
_Avoid_: Bookmark, Draft, Session Note, Log

**Stale Task**:
A **Task** remaining open from a previous **Logical Day** that enters a zero-shame reset prompt (`Keep Today`, `Parking Lot`, or `Let Go`).
_Avoid_: Overdue Task, Failed Task, Late Item

**Night Brief**:
An optional evening handoff selecting tomorrow's single starting **Task** and expected morning energy so the next **Logical Day** opens with the **Now Task** already staged.
_Avoid_: Sleep Setup, Evening Journal, Tomorrow Plan

### Focus Sessions & Rhythm

**Focus Session**:
A persisted, pause-aware work block attached to a **Now Task** (and its **Goal**) or run freely without a task, recording every real focused minute without shame for early stops.
_Avoid_: Pomodoro, Sprint, Time Log

**Ignition Spark**:
A two-minute entry **Focus Session** used solely to break activation paralysis and optionally flow directly into a longer focus block.
_Avoid_: Mini-timer, Warmup

**Focus Rhythm**:
A calm seven-day view of actual focused minutes across **Logical Days**, replacing stressful daily streak counters.
_Avoid_: Streak, Burnout Meter, Score

**Peak Focus Window**:
The time-of-day window in which the user historically accumulates their highest focused minutes across completed **Focus Sessions**.
_Avoid_: Prime Time, Productivity Score

# Unified Zero-Folder Memory Vault With Live Task Context

We are evolving the existing `parked_captures` table in-place into a zero-folder **Memory Vault** of **Memory Notes** (with optional body, kind, tags, Goal link, and Task link) paired with searchable **Brain Dump** history, and preserving promoted **Memory Notes** as live context inside the resulting **Task** rather than hiding them after promotion. Traditional PARA folder trees and separate Parking Lot vs. Notes silos impose a manual filing tax that turns ADHD second brains into abandoned knowledge graveyards.

- **Considered Options**: Manual PARA folder hierarchy (rejected: high categorization friction triggers abandonment) and creating a separate Notes table alongside `parked_captures` (rejected: forces users to decide whether a thought is a "parked idea" or a "note").
- **Consequences**: All Memory Vault queries filter by `archived_at IS NULL` instead of `promoted_task_id IS NULL`, promotion links both `promoted_task_id` and `linked_task_id`, and unified search spans Tasks, Goals, Memory Notes, Brain Dumps, and Save Points without nested folders.

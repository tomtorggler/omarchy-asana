# Asana for Omarchy

Your Asana **My tasks** list in the Omarchy bar. The bar icon shows how many
tasks are overdue or due today (red when anything is overdue); the popup is
the list view, grouped by your My Tasks sections — *Recently assigned*,
*Today*, *This Week*, whatever custom sections you have — in the order Asana
shows them. Asana's own rules keep moving tasks between sections; the widget
just mirrors the result.

From the popup you can open a task, check it off, and quick-add a new one.

![The Asana popup under the bar icon, showing My Tasks grouped by section](preview.png)

## Requirements

- Omarchy 4 (tested on 4.6.1)
- `curl` and `jq`
- `secret-tool` (package `libsecret`) to keep the token in the GNOME keyring;
  optional, see below
- An Asana account and a personal access token

All three packages ship with a standard Omarchy install.

## Install

```bash
omarchy plugin add https://github.com/tomtorggler/omarchy-asana.git --enable
# or, from a local checkout:
ln -s "$PWD" ~/.config/omarchy/plugins/io.github.tomtorggler.asana
omarchy-shell shell rescanPlugins
omarchy plugin enable io.github.tomtorggler.asana
```

Then sign in: open the popup and choose **Sign in**, or run

```bash
~/.config/omarchy/plugins/io.github.tomtorggler.asana/bin/asana-login
```

and paste a personal access token from <https://app.asana.com/0/my-apps>.
The token is checked against the API and stored in the GNOME keyring
(`secret-tool`, service `omarchy-asana`). Without a keyring it goes to
`~/.config/omarchy/asana/token` with mode 600. `asana-login --logout` removes
it. `$ASANA_TOKEN` overrides both.

## Uninstall

```bash
~/.config/omarchy/plugins/io.github.tomtorggler.asana/bin/asana-login --logout   # forget the token
omarchy plugin remove io.github.tomtorggler.asana
rm -rf ~/.cache/omarchy-asana ~/.local/state/omarchy-asana     # optional: task cache, fold state
```

Revoke the token at <https://app.asana.com/0/my-apps> if you no longer need it.

## Using it

| Input | Action |
|---|---|
| Left click | Open / close the popup |
| Middle click | Refresh now |
| Right click | Open My Tasks in the browser |
| `j` `k` / arrows | Move |
| `Enter` / click | Open the task, or fold/unfold a section header |
| `c` / click the circle | Complete the task; again to reopen it |
| `a` / `+` | Quick-add a task (Enter saves, Esc cancels) |
| `h` / `l` | Fold / unfold the current section |
| `r` | Refresh |
| `o` | Open My Tasks in the browser |
| `Esc` | Close |

Completed tasks stay in the list, checked and struck through, so a slip can
be undone with `c`; the next refresh (on closing the popup) drops them. New
tasks are assigned to you, so Asana files them under *Recently assigned*.

Folded sections are remembered in `~/.local/state/omarchy-asana/state.json`.
*Recently assigned* starts folded.

IPC: `omarchy-shell io.github.tomtorggler.asana toggle|open|close|add|refresh|status`.

## Settings

Inline on the widget's entry in `~/.config/omarchy/shell.json`:

| Key | Default | |
|---|---|---|
| `refreshIntervalSec` | `300` | How often to poll Asana (min 60). |
| `workspace` | `""` | Workspace name or gid; empty uses your first workspace. |
| `badge` | `"due"` | Bar count: `due` (overdue + today), `open` (all open tasks), `none`. |

## How it works

The scripts in `bin/` do all API traffic with curl; `asana-common.sh` holds
the shared token lookup and request handling. `bin/asana-fetch` reads. It resolves your workspace,
finds your user task list, reads its sections, and pages through the
incomplete tasks (`completed_since=now`), each with its `assignee_section`.
It writes one JSON snapshot to `~/.cache/omarchy-asana/tasks.json`, which the
widget watches. The token is handed to curl through a file descriptor, so it
never appears in the process list or in QML. You can run the script by hand
to see exactly what the widget sees:

```bash
bin/asana-fetch | jq '.tasks[] | {name, section: .assignee_section.name, due_on}'
```

`bin/asana-task complete|reopen <gid>` and `bin/asana-task add <workspace-gid>`
do the writes; `add` reads the task name from `$ASANA_TASK_NAME` or stdin:

```bash
echo "Call the bank" | bin/asana-task add <workspace-gid>
```

| File | Role |
|---|---|
| `Panel.qml` | Bar button, popup layout, keyboard |
| `AsanaService.qml` | The plugin's one service, shared by the widget on every monitor: runs the scripts, watches the cache, fold state, write queue |
| `TaskRow.qml`, `SectionHeader.qml` | List rows |
| `Model.js` | Grouping, counts, date wording, result parsing (plain functions) |
| `ServiceLink.js` | Hands the service to the widget on replacement bars, where Omarchy's lookup is missing |

## What it touches

- **Network:** only `https://app.asana.com/api/1.0`, with your token.
- **Processes:** the service runs the scripts in `bin/` (and `mkdir`); the
  popup runs `omarchy-launch-browser` to open tasks and a floating terminal
  for **Sign in**. Commands are argument lists; the one value the terminal
  launcher passes through a shell (the `asana-login` path) is quoted first.
- **Process list:** command lines are readable by every local user, so they
  carry only numeric Asana ids. Task names, the workspace name, API messages
  and the token go through stdin, the environment, a file descriptor, or a
  private temp file. `tests/argv-privacy` checks this.
- **Files written:** `~/.cache/omarchy-asana/tasks.json` (task snapshot),
  `~/.local/state/omarchy-asana/state.json` (folded sections), and the token,
  either in the keyring or in `~/.config/omarchy/asana/token` (mode 600).
- **Asana writes:** only when you complete, reopen, or add a task.

Nothing else in your configuration is changed.

## Development

```bash
tests/run                    # everything below plus script syntax checks
npm test                     # Model.js unit tests (node >= 20)
omarchy plugin validate .    # manifest check
omarchy restart shell        # load QML edits
```

To recapture `preview.png` with made-up tasks instead of your own:

```bash
cp ~/.cache/omarchy-asana/tasks.json /tmp/tasks.json        # keep your data
demo/fake-snapshot > ~/.cache/omarchy-asana/tasks.json
omarchy-shell io.github.tomtorggler.asana open               # screenshot within a minute
omarchy-shell io.github.tomtorggler.asana refresh            # back to your tasks
```

Opening the popup refetches only when the snapshot is more than a minute old,
so the fake data stays on screen for that minute.

Hot reload did not pick up QML edits in a symlinked checkout during
development, so restart the shell after changing `Panel.qml`.

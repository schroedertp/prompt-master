# Prompt Master

Prompt Master adds a one-click **✦ Prompt Master** button in the band just above your prompt box. Type a rough, quick idea the way you naturally would, click the button (or press `p` while the band has focus), and Claude rewrites it into a clear, complete prompt right there in the box. Nothing is sent until you read it over and press Enter yourself.

## How to use it

1. Type your rough prompt in the box, for example `make me a thing that tracks my golf scores`.
2. Click **✦ Prompt Master** (or type `/pm` and press Enter, or `/pm your rough idea`).
3. The rewritten prompt replaces your text. Edit it if you like, then press Enter to send.
4. Changed your mind? Click **Undo** to get your original words back.

## What the rewrite does

It keeps your intent and every detail you gave, states the goal in one sentence, adds the context an assistant needs, spells out the deliverable, asks for trade-offs when you are weighing a decision, and never invents facts you did not state. Where something important is open, it tells Claude to pick a sensible default and say so, or ask one question first.

## Settings

In `/config`, **Rewrite model** picks which Claude model does the rewriting: `haiku` (fastest), `sonnet` (default, balanced) or `opus` (most thorough).

Each rewrite is one short model call and counts toward your session cost like any other.

## Install

At the prompt of a terminal session:

```
/plugin install prompt-master --marketplace schroedertp/prompt-master
```

Answer `y` to add the marketplace, then choose the user scope so it loads in every session.

From a shell:

```bash
claude plugin install prompt-master --marketplace schroedertp/prompt-master
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `schroedertp/prompt-master`, then Add plugin.

This repository is private: it installs only for people who can read it on GitHub and whose machine already holds a git credential for github.com (`gh auth login` then `gh auth setup-git`, or an SSH key).

# snowbear

Snowbear is a stoic polar bear who pops up above the Claude Code prompt now and then with a short, deadpan remark.

- When the work is going badly (a couple of failed tool calls, errored or interrupted turns, a fed-up prompt), he steps in with a helpful, encouraging line, at most once every 8 minutes.
- When the work is going well, he often gives a line of quiet approval about what was done: about three turns in five that used a tool and had at most one failed call, and at most once every 8 minutes.
- Each of these lines is one small model call that can see the conversation.
- He leaves by himself after 25 seconds (45 when things are going badly), or sooner when the next prompt is sent or "Bye, Snowbear" is pressed. To have him wait until the next prompt, so he is still there when you come back: `/snowbear set stay 0` and `/snowbear set trouble-stay 0`. When summoned he leaves after 25 seconds (90 after answering a question).
- Type `/snowbear` to summon him, or `/snowbear <question>` to ask him something. He answers in his own voice, knowing the current conversation; each question costs one small model call.

## His rules, and changing them

- `/snowbear rules`: he explains when he comes and how often, with the current settings.
- `/snowbear why`: what he decided at the end of the last turns in this session, and why (too few tool calls, the gap, the dice), with the version this session runs.
- `/snowbear set <name> <value>`: change one setting.
- `/snowbear more`, `/snowbear less`: come more or less often (the chance moves by 0.2, the gaps halve or double).
- `/snowbear reset`: back to the defaults.
- Or ask Claude ("make Snowbear appear less"): the mod gives Claude a tool, `mcp__snowbear__rules`, that reads and changes the same settings.

| Setting | Default | Meaning |
| --- | --- | --- |
| `chance` | 0.6 | chance of a visit after a good turn, 0 to 1 (0 is never) |
| `gap` | 8 | minutes at least between good-turn visits |
| `trouble-gap` | 8 | minutes at least between visits when work goes badly |
| `trouble-at` | 2 | strain at which he steps in (100 is never) |
| `min-tools` | 1 | tool calls a turn needs to count as good |
| `max-failures` | 1 | failed tool calls a good turn may have |
| `stay` | 25 | seconds he stays after a good turn; 0 is until the next prompt |
| `trouble-stay` | 45 | seconds he stays when work goes badly; 0 is until the next prompt |

Only a prompt the person sends dismisses him; a turn started by a background task, another session or a schedule leaves him up.

The settings are kept in the mod's store, which all sessions share: a change applies in every session from its next turn and survives restarts.

His lines and the defaults are at the top of `hooks/register.tsx`.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install snowbear --marketplace hqm/snowbear-mod
```

Answer `y` to add the marketplace, then pick a scope (the user scope is first).

From a shell:

```
claude plugin install snowbear --marketplace hqm/snowbear-mod
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `hqm/snowbear-mod`, then Add plugin.

This repository is private: it installs only for people who can read it on GitHub and whose machine already holds a git credential for github.com (an SSH key, or `gh auth login` then `gh auth setup-git`). The install never prompts for one.

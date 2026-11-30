# snowbear

Snowbear is a stoic polar bear who pops up above the Claude Code prompt now and then with a short, deadpan remark.

- He appears after about 30% of turns, and more often after a tool failure, a turn longer than three minutes, or a turn with 15 or more tool calls.
- He leaves after 25 seconds, when the next prompt is sent, or when "Bye, Snowbear" is pressed.
- Type `/snowbear` to summon him, or `/snowbear <question>` to ask him something. He answers in his own voice, knowing the current conversation; each question costs one small model call.

The odds and his lines are at the top of `hooks/register.tsx`.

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

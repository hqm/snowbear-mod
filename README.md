# snowbear

Snowbear is a stoic polar bear who pops up above the Claude Code prompt now and then with a short, deadpan remark.

- When the work is going badly (a couple of failed tool calls, errored or interrupted turns, a fed-up prompt), he steps in with a helpful, encouraging line, at most once every 8 minutes.
- When the work is going well, he often gives a line of quiet approval about what was done: about three turns in five that used a tool and had at most one failed call, and at most once every 8 minutes.
- Each of these lines is one small model call that can see the conversation.
- After a turn he stays until the next prompt is sent or "Bye, Snowbear" is pressed, so he is still there when you come back. When summoned he leaves after 25 seconds (90 after answering a question).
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

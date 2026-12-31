# snowbear

Snowbear is a stoic polar bear who pops up above the Claude Code prompt now and then with a short, deadpan remark. He is kind in a taciturn way and never flatters: when work gets done he says what got done, not how great it was, and when you are wrong he says so.

- When the work is going badly (a couple of failed tool calls, errored or interrupted turns, a fed-up prompt), he steps in with a helpful, encouraging line, at most once every 8 minutes.
- When the work is going well, he often gives a line of quiet approval about what was done: about three turns in five that used a tool and had at most one failed call, and at most once every 8 minutes.
- Each of these lines is one small model call that can see the conversation.
- He leaves by himself after 25 seconds (45 when things are going badly), or sooner when the next prompt is sent or "Bye, Snowbear" is pressed. To have him wait until the next prompt, so he is still there when you come back: `/snowbear set stay 0` and `/snowbear set trouble-stay 0`. When summoned he leaves after 25 seconds (90 after answering a question).
- Type `/snowbear` to summon him, or `/snowbear <question>` to ask him something. He answers in his own voice, knowing the current conversation; each question costs one small model call.

## His hobbies

Off work, Snowbear keeps a juniper bonsai and builds ships in bottles. Both take skill and patience, and he works on one at a time, slowly, across sessions. Each has six stages. He tends the juniper until it is grown, then builds a ship until it is finished. Then he rests for about a month and starts a new juniper (the old one goes on the windowsill). He gives an update about once every six weeks, give or take 15 percent, so a full round takes well over a year.

- When an update is due, the first quiet spell (15 minutes after a turn) brings him. The hobby he is on moves a stage and he says what he did, then stays until the next prompt. The first time in a session, and now and then after, he says it is his hobby, for when things are not busy, so it is not taken for the work.
- When a prompt is small talk ("how was your weekend") and the turn used no tools, he brings up both hobbies.
- Each mention has a button to see it: a small drawing of the ship or the tree as it stands now.
- `/snowbear hobby` shows both, and `/snowbear ship` or `/snowbear tree` shows one. Ask him about them with `/snowbear <question>`.

Unprompted, he brings them up only for a due update, and only in a lull. When the next update is due is kept in the mod's store and shared by all sessions, so app restarts do not reset it. Nothing moves in between. Small talk is your choice, so there he joins in whenever it has been half an hour. He never gives an update while the work is going badly; it waits for the next quiet spell. `hobby-every` sets the days between updates and `hobby-rest` the rest after a ship.

## Small kindnesses

- **Cocoa, when you work late.** After 11pm (local time; until 5am), the first turn to end brings him with a mug of cocoa and a line about it, once a night across all sessions. He stays until your next prompt. Set the hour with `/snowbear set late <hour>`; 24 is never.
- **A pink Canada mint, in the evening.** From 5pm until the cocoa hour, the first turn to end brings him with a small dish of pink Canada mints and a Take one button, at most once every 2 days across all sessions. `/snowbear set mint <days>` changes the gap; 0 means never. `/snowbear offer mint` brings the dish right away (also `offer cookies` and `offer cocoa`), without using up the evening's mint.
- **He gives you a ship.** When Snowbear finishes a ship in a bottle, he keeps it for the right day. That day is when you get through a rough stretch: the work went badly enough for him to step in, and then a turn goes well. He hands you the ship, named after what you just got through (the model picks the name, such as The Flaky Test), on a stand with a name plate. `/snowbear shelf` shows the ships he has given you. A ship comes about once a year and a half, so this is rare.
- **Pat him.** Click his drawing whenever he is up and you pat him on the head: his eyes close, he smiles and blushes, a hand pats his head and two hearts rise for two seconds, then he is himself again. He says something like "Snowbear accepts the pat." Whatever he was showing stays. In the terminal, a Pat button does the same.
- **The axe.** When very many things go wrong at once (twice the strain that brings his ordinary trouble visit), he comes holding his axe and offers to help, at most once every 150 days, so a couple of times a year at most. Pressing Help sends Claude a prompt, in his name, to take stock of every error in the session, find the root causes and fix them one at a time. `/snowbear set axe <days>` changes the gap; 0 means never.
- **Christmas.** From December 22 to 26 (local date) he wears a Santa hat and costume reindeer antlers whenever he appears, and once a day the first turn to end brings him with a tray of cookies (sugar stars and gingerbread bears) and a Take one button.
- **New Year's Eve.** On December 31, and the small hours after midnight, he wears a striped party hat with confetti falling around him. Once that night, the first turn to end brings him with a banner for the new year, bunting, streamers and confetti. After midnight his line says the new year has come. `/snowbear set festive 0` turns off the Christmas, New Year's, Diwali and Holi things.
- **Diwali and Holi.** For Diwali he wears a marigold garland and holds a lit diya with a flickering flame. For Holi he comes covered in coloured powder, with a few puffs of colour in the air. Each is worn whenever he appears that day and the day before, since calendars differ by a day. The dates follow the Hindu lunar calendar, so they are listed in `hooks/moments.ts`, through 2031.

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
| `lull` | 15 | minutes of quiet after a turn before he gives a hobby update that is due; 0 is never |
| `hobby-every` | 42 | days, about, between hobby updates, give or take 15 percent |
| `hobby-rest` | 30 | days, about, he rests after finishing a ship before starting a new juniper |
| `late` | 23 | hour (local) from which he brings cocoa once a night when you work late; 24 is never |
| `mint` | 2 | days, at least, between evenings he offers a pink Canada mint; 0 for never |
| `axe` | 150 | days, at least, between visits with his axe when things go very wrong (twice the trouble strain); 0 for never |
| `festive` | 1 | 1 for a Santa hat and a daily tray of cookies from December 22 to 26, a party hat and confetti on New Year's Eve, a marigold garland and diya for Diwali, and colour for Holi; 0 for none |

Only a prompt the person sends dismisses him; a turn started by a background task, another session or a schedule leaves him up.

The settings are kept in the mod's store, which all sessions share: a change applies in every session from its next turn and survives restarts.

His lines and the defaults are at the top of `hooks/register.tsx`; his hobbies, their lines and drawings are in `hooks/hobbies.ts`; the cocoa, the mints and the holiday visits in `hooks/moments.ts`; the pat in `hooks/pat.ts`.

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

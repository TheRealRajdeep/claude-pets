# claude-pets: dogs and cats for Claude Code

Little pixel dogs and cats that stroll across the bar above your Claude Code prompt, the way the corgis and kitties do in Google Colab's pet mode.

![claude-pets: pixel dogs and cats for your Claude Code prompt](assets/banner.png)

- Dogs: a corgi, a chocolate pup and a white pup.
- Cats: an orange tabby, a black cat with green eyes and a grey tabby.
- Up to 4 pets at once, fewer in narrow terminals.
- Each one walks in from one edge, crosses the bar, and walks off the other side. Now and then, at random, one stops to sit for a few seconds, wiggling its tail, or to wag its tail.
- After leaving, a pet comes back 5 to 20 seconds later from a random side.
- They walk faster while Claude is working.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install dog-mode --marketplace TheRealRajdeep/claude-pets
```

Answer `y` to add the marketplace, then press Enter to pick the user scope. The pets show up right away.

From a shell:

```
claude plugin install dog-mode --marketplace TheRealRajdeep/claude-pets
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `TheRealRajdeep/claude-pets`, then **Add plugin**.

## Use

| Command | What it does |
| --- | --- |
| `/pets both` | Dogs and cats (the default) |
| `/pets dogs` | Dogs only |
| `/pets cats` | Cats only |
| `/pets off` | Hide the pets |
| `/pets on` | Show them again |

`/dogs on`, `/dogs off` and `/dogs` still work too. Your choice is remembered across sessions.

## Notes

- The pets are drawn in the terminal with half-block characters, so they look like pixel art in any terminal, Windows Terminal included.
- The band above the prompt keeps its 4 rows while no pet is on screen, so the prompt doesn't jump around.
- To restyle the pets, edit the text grids and colour palettes near the top of `hooks/register.tsx`.

## License

MIT

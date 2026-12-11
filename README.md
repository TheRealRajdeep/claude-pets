# claude-pets: dog mode for Claude Code

Little pixel dogs that stroll across the bar above your Claude Code prompt, the way the corgis and kitties do in Google Colab's pet mode.

![Three pixel dogs walking above the Claude Code prompt](assets/screenshot.png)

- A corgi, a chocolate pup and a white pup (fewer in narrow terminals).
- Each one walks in from one edge, crosses the bar, and walks off the other side. Some stop halfway to wag their tails.
- After leaving, a dog comes back 5 to 20 seconds later from a random side.
- They walk faster while Claude is working.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install dog-mode --marketplace TheRealRajdeep/claude-pets
```

Answer `y` to add the marketplace, then press Enter to pick the user scope. The dogs show up right away.

From a shell:

```
claude plugin install dog-mode --marketplace TheRealRajdeep/claude-pets
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `TheRealRajdeep/claude-pets`, then **Add plugin**.

## Use

| Command | What it does |
| --- | --- |
| `/dogs on` | Turn dog mode on |
| `/dogs off` | Turn dog mode off |
| `/dogs` | Switch between on and off |

The setting is remembered across sessions. Dog mode starts on.

## Notes

- The dogs are drawn in the terminal with half-block characters, so they look like pixel art in any terminal, Windows Terminal included.
- The band above the prompt keeps its 4 rows while no dog is on screen, so the prompt doesn't jump around.
- To restyle the dogs, edit the text grids and colour palettes near the top of `hooks/register.tsx`.

## License

MIT

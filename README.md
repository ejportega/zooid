<a href="https://ejportega.github.io/zooid/">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="https://github.com/ejportega/zooid/raw/life/still.svg">
    <img src="https://github.com/ejportega/zooid/raw/life/zooid.svg" alt="A glowing sea creature, made of everyone who stars this repository" width="100%">
  </picture>
</a>

# zooid

One living creature, made of everyone who stars it.

**Star this repository and you become one of its cells.** Within a minute or two your light appears somewhere in its body: in a gill, an arm, or the rim of its bell. That place stays yours for as long as you stay.

**[Meet it in 3D](https://ejportega.github.io/zooid/)**. It notices your cursor, darts away when you touch it, and flies you to your own cell.

| When you | it |
| --- | --- |
| star | gains a cell, and that cell is you |
| take your star back | loses a light, until someone new brings it back |
| [ask "Where am I?"](https://github.com/ejportega/zooid/issues/new?template=where-am-i.yml) | answers with a picture of your cell, which you can put on your profile |
| fork | has a baby in its own colour, which appears once your fork has a star |
| [send a pull request](CONTRIBUTING.md) | can grow a new organ |

It gets frills at 25 people, lanterns at 200 and a veil at 1,000. What comes after that is up to whoever writes it.

You can't buy a cell. There is one way in, and it's free.

## How it works

A zooid is a single animal in a colony, like a Portuguese man o' war, that lives as one creature.

- **Every organ is a set of moving curves.** One function says where a point on a curve is at any moment of a swimming stroke. The 3D page and the picture above both use it, so they always agree.
- **The picture above has no code in it.** GitHub doesn't run scripts in a README, so one stroke is worked out ahead of time and written into an SVG as animation. Everyone's cell carries their username, so `zooid.svg#yourname` lights up yours.
- **You never move.** Your place depends only on your cell number and the organs that existed when you arrived.
- **There is no server.** A GitHub workflow counts the stars and saves the creature to the [`life`](https://github.com/ejportega/zooid/tree/life) branch.
- **There are no dependencies.** It's plain JavaScript and WebGL2.

```
src/organs/      what it can grow, one file for each organ
src/body.js      how big it is, and who lives where
src/colony.js    who arrives and who leaves
src/draw.js      the picture for the README
src/sea.js       the 3D page
bin/live.js      what runs when someone stars
```

To run it, you need Node 22 or newer:

```sh
npm start            # the 3D page, at http://localhost:4000
npm run draw 250     # the README picture, as if 250 people had come
npm test
```

## Raise your own

Fork it, open the **Actions** tab of your fork and turn workflows on. Your creature is born in its own colour and grows with your fork's stars. To show it in your README, change `ejportega` to your username at the top. To give it a 3D page, turn on GitHub Pages for the `main` branch.

[MIT licence](LICENSE)

# Give it a new organ

An organ is one file in [`src/organs`](src/organs). It describes some curves, and the rest follows: they glow in 3D, move in the README picture, and people come to live on them.

This one is a tail:

```js
import { wave } from "../shape.js";

export default {
  name: "tail",
  by: "your-username",
  from: 300, // how many people it takes to grow
  share: 2, // how many of the new people live here, compared with other organs
  strands: (size) => [
    {
      name: "tail", // what people are told: "You are cell 312, part of the tail."
      path: (u, t) => [0.3 * u * wave(t, u), -0.4 - u * (1 + size), -0.5 - u],
      points: 30, // how smooth it is
      colour: [0.7, 0.5, 1],
      width: 0.015,
      light: 0.8, // from 0 to 1
      share: 1, // how many people live on this strand, compared with the organ's other strands
    },
  ],
};
```

Add it to the end of the list in [`src/organs/index.js`](src/organs/index.js), then look at it:

```sh
npm start           # drag the slider past your number
npm run draw 400    # and see it in the README picture
npm test
```

## How to read `path`

It returns `[x, y, z]` for one point of the curve.

- `u` goes from 0 at the start of the curve to 1 at its end.
- `t` goes from 0 to 1 during one swimming stroke, then starts again. `wave` and `stroke` in [`shape.js`](src/shape.js) repeat with it.
- `x` points to your right, `y` up, and `z` towards you. The bell is about 2 wide, with its middle at `[0, 0, 0]`.
- `size` is 0 for a newborn and 1 at 10,000 people.

To attach something to the bell, start from `surface(down, round, t)` in [`bell.js`](src/organs/bell.js). It moves with every stroke, and so will your organ.

## Three rules

1. **`from` has to be higher than the number of stars today.** People who are already here keep their place, and new ones move into your organ.
2. **Keep the number and the names of the strands the same at every `size`.** People live on them. Make them longer, not more.
3. **End every stroke where it began.** Otherwise it jumps. The tests check this.

Every pull request gets pictures of the creature at four sizes, attached to its **Check** run. Changes to behaviour, colour, light and speed are just as welcome as organs. If you have a big idea, open an issue first.

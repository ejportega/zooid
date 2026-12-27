// Who the creature is made of. A colony is plain data, so it can be saved as JSON and read by the page.

/**
 * @typedef {object} Colony
 * @property {string} repo   "owner/name"
 * @property {number} id     the repository's id, which stays the same when it is renamed
 * @property {boolean} fork
 * @property {Array<[number, string, string] | 0>} cells   [user id, login, date they joined], or 0 for a dark cell
 * @property {Array<[string, number]>} babies   [owner, stars] for every fork that anyone starred
 */

/** @returns {Colony} */
export const newborn = (repo, fork = false, id = 0) => ({ repo, id, fork, cells: [], babies: [] });

/**
 * Matches the cells to the people who star the repository today.
 *
 * People keep their cell for as long as they stay, even when they change their name. When someone
 * leaves, their cell goes dark, and the next person to arrive brings it back to life.
 *
 * When the list isn't `complete`, people can arrive but nobody is taken to have left.
 */
export function meet(colony, stargazers, complete = true) {
  const here = new Map(stargazers.map((person) => [person.id, person]));
  const cells = colony.cells.map((cell) => {
    const person = cell && here.get(cell[0]);
    if (!person) return complete ? 0 : cell;
    here.delete(cell[0]);
    return [cell[0], person.login, cell[2]];
  });
  const arrivals = [...here.values()].sort((a, b) => a.since.localeCompare(b.since) || a.id - b.id);
  let dark = cells.indexOf(0);
  for (const { id, login, since } of arrivals) {
    const cell = [id, login, since.slice(0, 10)];
    if (dark < 0) cells.push(cell);
    else {
      cells[dark] = cell;
      dark = cells.indexOf(0, dark);
    }
  }
  while (cells.at(-1) === 0) cells.pop();
  return { ...colony, cells };
}

/** The number of someone's cell, counting from 1, or 0 when they aren't part of it. */
export function find(colony, login) {
  const name = login.toLowerCase();
  return colony.cells.findIndex((cell) => cell && cell[1].toLowerCase() === name) + 1;
}

export const alive = (colony) => colony.cells.filter(Boolean).length;

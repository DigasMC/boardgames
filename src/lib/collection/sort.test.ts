import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countPlaysByGame, isCollectionSort, sortCollectionGames } from "./sort";

const games = [
  { id: "c", name: "catan", weight: 2.3, bgg_rating: 7.1 },
  { id: "a", name: "Azul", weight: 1.8, bgg_rating: 7.7 },
  { id: "b", name: "Brass", weight: 3.9, bgg_rating: 8.6 },
  { id: "d", name: "Dixit", weight: null, bgg_rating: 0 },
  { id: "e", name: "Everdell", weight: 2.8, bgg_rating: null },
];

const ids = (list: { id: string }[]) => list.map((g) => g.id).join("");

describe("sortCollectionGames", () => {
  it("sorts by name in both directions, ignoring case", () => {
    assert.equal(ids(sortCollectionGames(games, "name-asc")), "abcde");
    assert.equal(ids(sortCollectionGames(games, "name-desc")), "edcba");
  });

  it("sorts by weight, heaviest first and unknown last", () => {
    assert.equal(ids(sortCollectionGames(games, "weight")), "becad");
  });

  it("sorts by BGG score, highest first and unrated last", () => {
    assert.equal(ids(sortCollectionGames(games, "score")), "bacde");
  });

  it("sorts by play count with name as tiebreaker", () => {
    const play = (id: string) => ({
      status: "completed" as const,
      session_games: [{ game: { id } }],
    });
    const counts = countPlaysByGame([
      play("e"),
      play("e"),
      play("c"),
      { status: "cancelled", session_games: [{ game: { id: "d" } }] },
      { status: "planned", session_games: null },
    ]);
    assert.equal(ids(sortCollectionGames(games, "most-played", counts)), "ecabd");
  });

  it("does not mutate the input", () => {
    sortCollectionGames(games, "name-asc");
    assert.equal(ids(games), "cabde");
  });

  it("recognizes only known sort values", () => {
    assert.ok(isCollectionSort("weight"));
    assert.ok(!isCollectionSort("nope"));
    assert.ok(!isCollectionSort(null));
  });
});

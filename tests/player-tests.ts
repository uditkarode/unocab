import { expect, test } from "bun:test";
import type { Card } from "../types.ts";
import { type MakeGame, drainDeck, expectUnocabError } from "./test-utils.ts";

const redOne = { type: "one", color: "red" } satisfies Card;

const cardsInGame = (state: {
  cache: { deck: Card[]; pile: Card[]; hands: Record<string, Card[]> };
}) =>
  state.cache.deck.length +
  state.cache.pile.length +
  Object.values(state.cache.hands).flat().length;

export default function playerTests(makeGame: MakeGame) {
  test("A player cannot join twice", () => {
    const [game, p1] = makeGame();

    expectUnocabError(
      () => game.join(p1),
      "This player is already in the game"
    );
    expectUnocabError(
      () => game.join("new", "new"),
      "This player is already in the game"
    );
    expect(game.state.players.length).toBe(2);
  });

  test("A single join cannot go over 10 players", () => {
    const [game] = makeGame([], 9);

    expectUnocabError(
      () => game.join("a", "b"),
      "At most 10 players can join a game"
    );
    expect(game.state.players.length).toBe(9);
  });

  test("Rejoining gives back the old hand and loses no cards", () => {
    const [game, , p2] = makeGame([], 3);
    const hand = game.handOf(p2);

    game.leave(p2);
    game.join(p2);

    expect(game.handOf(p2)).toEqual(hand);
    expect(cardsInGame(game.state)).toBe(108);
  });

  test("handOf() returns a copy of the hand", () => {
    const [game, p1] = makeGame();
    game.handOf(p1).push({ type: "plus-four" });
    expect(game.handOf(p1).length).toBe(7);
  });

  test("A player who left with cards does not count as the loser", () => {
    const [game, p1, p2, p3] = makeGame(Array(22).fill(redOne), 3);
    game.leave(p1);

    for (let round = 0; round < 6; round++) {
      game.play(p2, redOne);
      game.play(p3, redOne);
    }

    const result = game.play(p2, redOne);
    expect(result.type).toBe("player_win_game_end");
    expect(game.hasEnded()).toEqual({ loser: p3 });

    // the result stays the same even after the loser leaves
    game.leave(p3);
    expect(game.hasEnded()).toEqual({ loser: p3 });
    expectUnocabError(() => game.play(p2, redOne), "This game has ended");
  });

  test("Joining with too few cards left changes nothing", () => {
    const [game] = makeGame();
    drainDeck(game);

    const state = game.state;
    expectUnocabError(
      () => game.join("new"),
      "Both the deck and pile have been exhausted"
    );
    expect(game.state).toEqual(state);
  });

  test("Once a player has gone out, the last seated player with cards loses when the others leave", () => {
    const [game, p1, p2, p3] = makeGame(Array(22).fill(redOne), 3);

    for (let round = 0; round < 6; round++) {
      game.play(p1, redOne);
      game.play(p2, redOne);
      game.play(p3, redOne);
    }

    expect(game.play(p1, redOne).type).toEqual("player_win");
    expect(game.hasEnded()).toEqual(false);

    game.leave(p3);
    expect(game.hasEnded()).toEqual({ loser: p2 });
  });

  test("The game does not end when players leave before anyone has gone out", () => {
    const [game, p1, p2] = makeGame(Array(15).fill(redOne));
    game.leave(p2);
    expect(game.hasEnded()).toEqual(false);

    game.join(p2);
    game.play(p1, redOne);
  });
}

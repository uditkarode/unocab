import { expect, test } from "bun:test";
import { type Card, colorSwitchingScs } from "../types.ts";
import { type MakeGame, expectUnocabError } from "./test-utils.ts";

export default function turnTests(makeGame: MakeGame) {
  test("Playing a card increases the turn", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const [game, p1] = makeGame(Array(2).fill(redOne));

    game.play(p1, redOne);

    expectUnocabError(() => game.play(p1, redOne), "It is not your turn");
  });

  test("Drawing after +2 forfeits drawing player's turn", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const [game, p1] = makeGame([{ type: "plus-two", color: "red" }, redOne]);
    game.draw(p1);
    expectUnocabError(() => game.play(p1, redOne), "It is not your turn");
  });

  test("Drawing after +4 forfeits drawing player's turn", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const [game, p1, p2] = makeGame([
      redOne,
      ...Array(7).fill({ type: "plus-four" }),
      redOne,
    ]);
    game.play(p1, { type: "plus-four" });
    game.chooseColor(p1, "yellow");
    game.draw(p2);
    expectUnocabError(() => game.play(p2, redOne), "It is not your turn");
  });

  test("Drawing Skip skips the next person's turn", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const redSkip = { type: "skip", color: "red" } satisfies Card;
    const [game, p1] = makeGame([redOne, redSkip, redOne]);

    game.play(p1, redSkip);
    game.play(p1, redOne);
  });

  test("Drawing Reverse with 2 players keeps turn", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const redReverse = { type: "reverse", color: "red" } satisfies Card;
    const [game, p1] = makeGame([redOne, redReverse, redOne]);

    game.play(p1, redReverse);
    game.play(p1, redOne);
  });

  test("Drawing Reverse with more than 2 (here 3) players reverses turn counter", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const redReverse = { type: "reverse", color: "red" } satisfies Card;

    const [game, p1, p2, p3] = makeGame(
      [
        redOne,
        ...Array(7).fill(redOne),
        ...Array(7).fill(redOne),
        ...Array(7).fill(redReverse),
      ],
      3
    );

    game.play(p1, redOne);
    game.play(p2, redOne);
    game.play(p3, redReverse);
    game.play(p2, redOne);
    game.play(p1, redOne);
  });

  test("Reverse as the first move with 3 players passes the turn backwards", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const redReverse = { type: "reverse", color: "red" } satisfies Card;

    const [game, p1, p2, p3] = makeGame(
      [redOne, redReverse, ...Array(20).fill(redOne)],
      3
    );

    game.play(p1, redReverse);
    expect(game.activePlayer()).toEqual(p3);
    game.play(p3, redOne);
    expect(game.activePlayer()).toEqual(p2);
    game.play(p2, redOne);
    expect(game.activePlayer()).toEqual(p1);
    game.play(p1, redOne);
    expect(game.activePlayer()).toEqual(p3);
  });

  test("Players who emptied their hand are skipped", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const redReverse = { type: "reverse", color: "red" } satisfies Card;

    const [game, p1, p2, p3] = makeGame(
      [
        redOne,
        ...Array(7).fill(redOne),
        redReverse,
        ...Array(6).fill(redOne),
        ...Array(7).fill(redOne),
      ],
      3
    );

    game.play(p1, redOne);
    game.draw(p2);
    game.pass(p2);
    game.draw(p3);
    game.pass(p3);

    for (let round = 0; round < 6; round++) {
      game.play(p1, redOne);
      game.play(p2, redOne);
      game.play(p3, redOne);
    }

    expect(game.handOf(p1).length).toEqual(0);
    expect(game.hasEnded()).toEqual(false);
    expect(game.activePlayer()).toEqual(p2);
    expect(game.validEvents(p1)).toEqual([]);
    expectUnocabError(() => game.draw(p1), "It is not your turn");

    // with two players left in play, reverse acts like a skip
    game.play(p2, redReverse);
    expect(game.activePlayer()).toEqual(p2);
  });

  test("A player who left is skipped and cannot act", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const [game, p1, p2, p3] = makeGame(Array(22).fill(redOne), 3);

    game.leave(p2);
    game.play(p1, redOne);
    expect(game.activePlayer()).toEqual(p3);
    expectUnocabError(
      () => game.play(p2, redOne),
      "This player is not in the game"
    );

    game.play(p3, redOne);
    expect(game.activePlayer()).toEqual(p1);
  });

  test("If the active player leaves, the next player gets the turn", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const [game, p1, p2, p3] = makeGame(Array(22).fill(redOne), 3);

    game.leave(p1);
    expect(game.activePlayer()).toEqual(p2);
    game.play(p2, redOne);
    expect(game.activePlayer()).toEqual(p3);
    game.play(p3, redOne);
    expect(game.activePlayer()).toEqual(p2);
  });

  test("If a player leaves before choosing a color, any card can be played and the +4 has no effect", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const blueOne = { type: "one", color: "blue" } satisfies Card;
    const plusFour = { type: "plus-four" } satisfies Card;

    const [game, p1, p2, p3] = makeGame(
      [
        redOne,
        plusFour,
        ...Array(6).fill(redOne),
        ...Array(7).fill(blueOne),
        ...Array(7).fill(redOne),
      ],
      3
    );

    game.play(p1, plusFour);
    game.leave(p1);
    expect(game.activePlayer()).toEqual(p2);
    game.play(p2, blueOne);

    expectUnocabError(
      () => game.callBluff(p3),
      "You cannot call bluff when the last card is not a +4"
    );
    game.play(p3, redOne);
  });

  test("A player who leaves before choosing a color and joins again does not block the game", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const plusFour = { type: "plus-four" } satisfies Card;

    const [game, p1, p2] = makeGame(
      [redOne, plusFour, ...Array(20).fill(redOne)],
      3
    );

    game.play(p1, plusFour);
    game.leave(p1);
    game.join(p1);

    expect(game.activePlayer()).toEqual(p2);
    expectUnocabError(() => game.chooseColor(p1, "red"), "It is not your turn");
    game.play(p2, redOne);
  });

  test(`Turn is increased only after choosing color after playing one of ${colorSwitchingScs.options.join(
    "/"
  )}`, () => {
    for (const csCardType of colorSwitchingScs.options) {
      const csCard = { type: csCardType } satisfies Card;
      const [game, p1] = makeGame([{ type: "one", color: "red" }, csCard]);
      game.play(p1, csCard);
      expect(game.activePlayer()).toEqual(p1);
      game.chooseColor(p1, "red");
      expect(game.activePlayer()).not.toEqual(p1);
    }
  });
}

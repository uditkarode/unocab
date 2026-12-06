import { expect, test } from "bun:test";
import type { Card } from "../types.ts";
import { type MakeGame, drainDeck, expectUnocabError } from "./test-utils.ts";

const redOne = { type: "one", color: "red" } satisfies Card;
const exhausted = "Both the deck and pile have been exhausted";

export default function drawTests(makeGame: MakeGame) {
  test("Drawing after +2 draws 2 cards", () => {
    const redPlusTwo = { type: "plus-two", color: "red" } satisfies Card;
    const [game, p1, p2] = makeGame([
      { type: "one", color: "red" },
      redPlusTwo,
    ]);

    game.play(p1, redPlusTwo);

    const cardsBeforeDraw = game.handOf(p2).length;
    game.draw(p2);
    const cardsAfterDraw = game.handOf(p2).length;

    expect(cardsAfterDraw).toEqual(cardsBeforeDraw + 2);
  });

  test("+2 stacks only if stackPlusTwos is enabled and resets after draw", () => {
    const redPlusTwo = { type: "plus-two", color: "red" } satisfies Card;
    const redOne = { type: "one", color: "red" } satisfies Card;
    const [game, p1, p2] = makeGame([redOne, ...Array(14).fill(redPlusTwo)]);

    // play 4 +2s in a row
    game.play(p1, redPlusTwo);
    game.play(p2, redPlusTwo);
    game.play(p1, redPlusTwo);
    game.play(p2, redPlusTwo);

    let cardsBeforeDraw = game.handOf(p1).length;
    game.draw(p1);
    let cardsAfterDraw = game.handOf(p1).length;

    // including the +2 played at the beginning, drawn = 4*2 cards
    expect(cardsAfterDraw).toEqual(cardsBeforeDraw + 8);

    game.play(p2, redPlusTwo);

    cardsBeforeDraw = game.handOf(p1).length;
    game.draw(p1);
    cardsAfterDraw = game.handOf(p1).length;

    // just one +2 after a draw, so only 2 additional cards
    expect(cardsAfterDraw).toEqual(cardsBeforeDraw + 2);

    // now, with stackPlusTwos disabled
    const [game2, p1_2, p2_2] = makeGame(
      [redOne, ...Array(14).fill(redPlusTwo)],
      2,
      false
    );

    // play 4 +2s in a row
    game2.play(p1_2, redPlusTwo);
    game2.play(p2_2, redPlusTwo);
    game2.play(p1_2, redPlusTwo);
    game2.play(p2_2, redPlusTwo);

    cardsBeforeDraw = game2.handOf(p1_2).length;
    game2.draw(p1_2);
    cardsAfterDraw = game2.handOf(p1_2).length;

    // including the +2 played at the beginning, drawn = 4*2 cards
    expect(cardsAfterDraw).toEqual(cardsBeforeDraw + 2);
  });

  test("Drawing after +4 draws 4 cards", () => {
    const [game, p1, p2] = makeGame([
      { type: "one", color: "red" },
      { type: "plus-four" },
    ]);
    game.play(p1, { type: "plus-four" });
    game.chooseColor(p1, "yellow");
    const cardsBeforeDraw = game.handOf(p2).length;
    game.draw(p2);
    const cardsAfterDraw = game.handOf(p2).length;
    expect(cardsAfterDraw).toEqual(cardsBeforeDraw + 4);
  });

  test("A +2 as the first card makes the first player draw 2", () => {
    for (const stackPlusTwos of [true, false]) {
      const [game, p1] = makeGame(
        [{ type: "plus-two", color: "red" }],
        2,
        stackPlusTwos
      );
      game.draw(p1);
      expect(game.handOf(p1).length).toEqual(9);
    }
  });

  test("Drawing more cards than are left changes nothing", () => {
    const redPlusTwo = { type: "plus-two", color: "red" } satisfies Card;
    const [game, p1, p2] = makeGame([
      redOne,
      redPlusTwo,
      ...Array(13).fill(redOne),
    ]);

    drainDeck(game);
    expect(game.activePlayer()).toEqual(p1);

    // only the one card under the +2 is left to draw
    game.play(p1, redPlusTwo);
    const state = game.state;
    expectUnocabError(() => game.draw(p2), exhausted);
    expect(game.state).toEqual(state);
  });

  test("A bluff call with too few cards left for the penalty changes nothing", () => {
    const plusFour = { type: "plus-four" } satisfies Card;
    const [game, p1, p2] = makeGame([
      redOne,
      plusFour,
      ...Array(13).fill(redOne),
    ]);

    drainDeck(game);
    expect(game.activePlayer()).toEqual(p1);

    game.play(p1, plusFour);
    game.chooseColor(p1, "red");
    const state = game.state;
    expectUnocabError(() => game.callBluff(p2), exhausted);
    expect(game.state).toEqual(state);
  });
}

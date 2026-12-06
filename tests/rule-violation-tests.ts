import { expect, test } from "bun:test";
import { type Card, colorSwitchingScs } from "../types.ts";
import { type MakeGame, expectUnocabError } from "./test-utils.ts";

export default function ruleViolationTests(makeGame: MakeGame) {
  test("Cannot do anything apart from choose color after +4", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const [game, p1] = makeGame([redOne, { type: "plus-four" }]);

    game.play(p1, { type: "plus-four" });
    expect(game.validEvents(p1).map((e) => e.type)).toEqual(["choose-color"]);
  });

  test("Cannot play a card of the same color on +2, must draw or play another +2", () => {
    const redOne: Card = { type: "one", color: "red" };
    const redPlusTwo: Card = { type: "plus-two", color: "red" };
    const [game, p1, p2] = makeGame([
      redOne,
      ...Array(6).fill(redOne),
      redPlusTwo,
      ...Array(7).fill(redOne),
    ]);

    game.play(p1, redOne);
    game.play(p2, redOne);
    game.play(p1, redPlusTwo);
    expectUnocabError(
      () => game.play(p2, redOne),
      "Must draw or play another +2 on a +2"
    );
  });

  test("Cannot pass without drawing", () => {
    const [game, p1] = makeGame([{ type: "one", color: "red" }]);
    expectUnocabError(() => game.pass(p1), "Cannot pass without drawing");
  });

  test("Cannot draw twice in a row", () => {
    const [game, p1] = makeGame([{ type: "one", color: "red" }]);
    game.draw(p1);
    expectUnocabError(() => game.draw(p1), "Cannot draw twice in a row");
  });

  test("Cannot call bluff when the last card is not a +4 or a color has not yet been chosen", () => {
    const [game, p1] = makeGame([{ type: "one", color: "red" }]);
    expectUnocabError(
      () => game.callBluff(p1),
      "You cannot call bluff when the last card is not a +4 or a color has not yet been chosen"
    );
  });

  test(`can only switch colors if you played one of [${colorSwitchingScs.options}] in the last turn`, () => {
    const [game, p1] = makeGame([{ type: "one", color: "red" }]);
    expectUnocabError(
      () => game.chooseColor(p1, "red"),
      `You can only switch colors if you played one of [${colorSwitchingScs.options}] in the last turn`
    );
  });

  test("Must either draw or call bluff after +4", () => {
    const redOne: Card = { type: "one", color: "red" };
    const plusFour: Card = { type: "plus-four" };
    const [game, p1, p2] = makeGame([
      redOne,
      ...Array(6).fill(redOne),
      plusFour,
      ...Array(7).fill(redOne),
    ]);

    game.play(p1, redOne);
    game.play(p2, redOne);
    game.play(p1, plusFour);
    game.chooseColor(p1, "red");

    expectUnocabError(
      () => game.play(p2, redOne),
      "Must either draw or call bluff after +4"
    );
  });
}

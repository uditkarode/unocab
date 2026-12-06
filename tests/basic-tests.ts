import { expect, expectTypeOf, test } from "bun:test";
import { Game } from "../game.ts";
import {
  type Card,
  type CardPlayedEvent,
  colorSwitchingScs,
} from "../types.ts";
import { type MakeGame, expectUnocabError } from "./test-utils.ts";
import { ENGINE_ID } from "../utils.ts";

export default function basicTests(makeGame: MakeGame) {
  test("Cards are removed from deck when played", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const [game, p1] = makeGame([redOne, redOne]);

    const getRedOnes = () =>
      game
        .handOf(p1)
        .filter((card) => card.type == "one" && card.color == "red").length;

    const oldRedOnes = getRedOnes();
    game.play(p1, redOne);
    const newRedOnes = getRedOnes();

    expect(oldRedOnes - 1).toEqual(newRedOnes);
  });

  test("Cannot play cards of a different color and different type", () => {
    const [game, p1] = makeGame([
      { type: "one", color: "red" },
      { type: "two", color: "blue" },
    ]);
    expectUnocabError(
      () => game.play(p1, { type: "two", color: "blue" }),
      "Must play card of type one or color red, found two of color blue"
    );
  });

  test("Can play cards of same color but different type", () => {
    const [game, p1] = makeGame([
      { type: "one", color: "red" },
      { type: "two", color: "red" },
    ]);
    game.play(p1, { type: "two", color: "red" });
  });

  test("Can play cards of same type but different color", () => {
    const [game, p1] = makeGame([
      { type: "one", color: "red" },
      { type: "one", color: "blue" },
    ]);
    game.play(p1, { type: "one", color: "blue" });
  });

  test("Player not in the match cannot perform any actions", () => {
    const [game] = makeGame();
    const fakeId = "hey, I am a fake uuid! I'm not even in the right format.";

    const checkThrows = (fn: () => void) =>
      expectUnocabError(fn, `This player is not in the game`);

    checkThrows(() => game.play(fakeId, { type: "plus-four" }));
    checkThrows(() => game.chooseColor(fakeId, "red"));
    checkThrows(() => game.callBluff(fakeId));
    checkThrows(() => game.draw(fakeId));
    checkThrows(() => game.pass(fakeId));
    checkThrows(() => game.leave(fakeId));
  });

  test("Bluff call fails if the +4 player does not have a card of the current color", () => {
    const blueTwo = { type: "two", color: "blue" } satisfies Card;
    const [game, p1, p2] = makeGame([
      { type: "one", color: "red" },
      ...Array(6).fill(blueTwo),
      { type: "plus-four" },
    ]);

    game.play(p1, { type: "plus-four" });
    game.chooseColor(p1, "blue");
    const cardsBeforeBluffCall = game.handOf(p2).length;
    game.callBluff(p2);
    const cardsAfterBluffCall = game.handOf(p2).length;
    expect(cardsAfterBluffCall).toEqual(cardsBeforeBluffCall + 6);

    const state = game.state;
    if (!state.shorthandMode) {
      const lastEvent = state.events.at(-1)!;
      if (
        lastEvent.type != "game_info" ||
        lastEvent.info.type != "bluff_call_failed" ||
        lastEvent.info.by != p2 ||
        lastEvent.info.of != p1
      ) {
        throw new Error("Invalid game_info entry");
      }
    }
  });

  test("Bluff call succeeds if the +4 player has a card of the current color", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const [game, p1, p2] = makeGame([redOne, redOne, { type: "plus-four" }]);

    game.play(p1, { type: "plus-four" });
    game.chooseColor(p1, "blue");
    const cardsBeforeBluffCall = game.handOf(p1).length;
    game.callBluff(p2);
    const cardsAfterBluffCall = game.handOf(p1).length;
    expect(cardsAfterBluffCall).toEqual(cardsBeforeBluffCall + 4);

    if (!game.state.shorthandMode) {
      const lastEvent = game.state.events.at(-1)!;
      if (
        lastEvent.type != "game_info" ||
        lastEvent.info.type != "bluff_call_succeeded" ||
        lastEvent.info.by != p2 ||
        lastEvent.info.of != p1
      ) {
        throw new Error("Invalid game_info entry");
      }
    }
  });

  test("Expected card is undefined (meaning any card) after playing a color switching card", () => {
    for (const cardType of colorSwitchingScs.options) {
      const csCard = { type: cardType } satisfies Card;
      const redOne = { type: "one", color: "red" } satisfies Card;

      const [game, p1, p2] = makeGame([
        redOne,
        ...Array(6).fill(redOne),
        csCard,
        redOne,
      ]);

      game.play(p1, redOne);
      game.play(p2, redOne);
      game.play(p1, csCard);
      game.chooseColor(p1, "red");

      const expected = game.expectedCard();
      expect(expected.expectedType).toEqual(undefined);
    }
  });

  test("Color picker changes color", () => {
    const colorPicker = { type: "color-chooser" } satisfies Card;
    const [game, p1] = makeGame([{ type: "one", color: "red" }, colorPicker]);
    game.play(p1, colorPicker);
    game.chooseColor(p1, "yellow");
    expect(game.expectedCard().expectedColor).toEqual("yellow");
  });

  test("Expected card after +2 and a draw is of +2 or the previous +2's color", () => {
    const redPlusTwo = { type: "plus-two", color: "red" } satisfies Card;
    const [game, p1, p2] = makeGame([
      { type: "one", color: "red" },
      redPlusTwo,
    ]);

    game.play(p1, redPlusTwo);
    game.draw(p2);

    expect(game.expectedCard()).toEqual({
      expectedType: "plus-two",
      expectedColor: "red",
    });
  });

  test("Can play +2 of another color after playing a +2 and having the other player draw", () => {
    const redPlusTwo = { type: "plus-two", color: "red" } satisfies Card;
    const bluePlusTwo = { type: "plus-two", color: "blue" } satisfies Card;
    const redOne = { type: "one", color: "red" } satisfies Card;

    const [game, p1, p2] = makeGame([redOne, redPlusTwo, bluePlusTwo]);

    game.play(p1, redPlusTwo);
    game.draw(p2);

    expect(game.expectedCard()).toEqual({
      expectedType: "plus-two",
      expectedColor: "red",
    });

    game.play(p1, bluePlusTwo);
  });

  test("Cannot play a color switching card as the last card", () => {
    colorSwitchingScs.options.forEach((csCardType) => {
      const redOne = { type: "one", color: "red" } satisfies Card;
      const csCard = { type: csCardType } satisfies Card;
      const [game, p1, p2] = makeGame([
        redOne,
        ...Array(6).fill(redOne),
        csCard,
        ...Array(7).fill(redOne),
      ]);

      Array(6)
        .fill(null)
        .forEach(() => {
          game.play(p1, redOne);
          game.play(p2, redOne);
        });

      expectUnocabError(
        () => game.play(p1, csCard),
        `Cannot play one of ${colorSwitchingScs.options} as the last card`
      );
    });
  });

  test("At most 10 players can join a game", () => {
    const [game] = makeGame([], 10);
    expectUnocabError(
      () => game.join(ENGINE_ID),
      "At most 10 players can join a game"
    );
  });

  test("Game ends when only one player is left with cards and reports loser", () => {
    const redOne: Card = { type: "one", color: "red" };
    const [game, p1, p2] = makeGame(Array(15).fill(redOne));

    Array(6)
      .fill(null)
      .forEach(() => {
        game.play(p1, redOne);
        game.play(p2, redOne);
      });

    game.play(p1, redOne);

    expectUnocabError(() => game.play(p2, redOne), "This game has ended");

    expect(game.hasEnded()).toEqual({ loser: p2 });
  });

  test("Chosen card is always random without customRandomCards", () => {
    let cpe1: CardPlayedEvent;
    let cpe2: CardPlayedEvent;

    // random cards might sometimes end up being the same.
    // retry 3 times just in case this happens.
    const retryAttempts = 3;
    for (let attempt = 0; attempt < retryAttempts; attempt++) {
      const game = new Game();
      const game2 = new Game();

      // the engine always plays the first card
      cpe1 = game.eventsOfType("card_played")[0]!;
      cpe2 = game2.eventsOfType("card_played")[0]!;

      const cardsAreSame =
        cpe1.card.type == cpe2.card.type && cpe1.card.color == cpe2.card.color;

      if (!cardsAreSame) break;
    }

    expect(cpe1!).not.toEqual(cpe2!);
  });

  test("Cannot play cards you don't have", () => {
    const redOne: Card = { type: "one", color: "red" };
    const blueOne: Card = { type: "one", color: "blue" };

    const [game, p1] = makeGame(Array(8).fill(redOne));
    expectUnocabError(
      () => game.play(p1, blueOne),
      "You do not have this card"
    );
  });

  test("Able to serialise, deserialise, and continue a game without impacting state", () => {
    const redOne: Card = { type: "one", color: "red" };
    const [originalGame, p1, p2] = makeGame(Array(15).fill(redOne));

    originalGame.play(p1, redOne);
    originalGame.play(p2, redOne);

    const serialisedState = originalGame.serialise();
    const deserialisedGame = new Game<true>({ serialisedState });

    originalGame.play(p1, redOne);
    originalGame.play(p2, redOne);

    deserialisedGame.play(p1, redOne);
    deserialisedGame.play(p2, redOne);

    expect(originalGame.state).toEqual(deserialisedGame.state);
  });

  test("Playing pile is shuffled and turned into deck", () => {
    const redOne: Card = { type: "one", color: "red" };
    const blueOne: Card = { type: "one", color: "blue" };

    const [game, p1] = makeGame(Array(8).fill(redOne));
    expectUnocabError(
      () => game.play(p1, blueOne),
      "You do not have this card"
    );
  });

  test("Games with the same initial seed create the same initial state", () => {
    const game1 = new Game({ initialSeed: 4087001209 });
    const game2 = new Game({ initialSeed: 4087001209 });

    const game3 = new Game({ initialSeed: "cats" });
    const game4 = new Game({ initialSeed: "cats" });

    expect(game1.state).toEqual(game2.state);
    expect(game3.state).toEqual(game4.state);
  });

  test("Games with different initial seed create different initial state", () => {
    const game1 = new Game({ initialSeed: 4087001209 });
    const game2 = new Game({ initialSeed: 9326378342 });

    const game3 = new Game({ initialSeed: "cats" });
    const game4 = new Game({ initialSeed: "dogs" });

    expect(game1.state).not.toEqual(game2.state);
    expect(game3.state).not.toEqual(game4.state);
  });

  test("State is not modifiable", () => {
    const [game] = makeGame();
    game.state.index = -100;
    expect(game.state.index).not.toEqual(-100);
  });

  test("Unable to perform any actions with less than 2 players", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const [game, p1, p2] = makeGame(Array(22).fill(redOne));
    game.leave(p1, p2);

    const checkThrows = (fn: () => void) =>
      expectUnocabError(fn, "An active game must have at least two players");

    checkThrows(() => game.play(p1, redOne));
    game.join(p1);
    checkThrows(() => game.play(p1, redOne));
    game.join(p2);
    game.play(p1, redOne);
  });

  // these assertions are checked by `bun check`, not at runtime
  test("Type of state changes accordingly with shorthand mode argument", () => {
    expectTypeOf(new Game().state.shorthandMode).toEqualTypeOf<false>();
    expectTypeOf(
      new Game<boolean>().state.shorthandMode
    ).toEqualTypeOf<boolean>();
    expectTypeOf(
      new Game({ shorthandMode: true }).state.shorthandMode
    ).toEqualTypeOf<true>();
    expectTypeOf(
      new Game({ shorthandMode: false }).state.shorthandMode
    ).toEqualTypeOf<false>();
  });

  test("getPile() returns the pile", () => {
    const redOne: Card = { type: "one", color: "red" };
    const [game, p1, p2] = makeGame([redOne, ...Array(14).fill(redOne)]);
    game.play(p1, redOne);
    game.play(p2, redOne);
    game.draw(p1);
    game.pass(p1);
    game.play(p2, redOne);
    game.play(p1, redOne);

    const pile = game.getPile();
    expect(pile).toEqual([redOne, redOne, redOne, redOne, redOne]);
  });

  test("Cards passed to or returned by the game are copies", () => {
    const redOne = { type: "one", color: "red" } satisfies Card;
    const [game, p1, p2] = makeGame(Array(16).fill(redOne));

    const played: Card = { type: "one", color: "red" };
    game.play(p1, played);
    played.color = "blue";

    const drawn = game.draw(p2);
    if (drawn.type == "drawing_cards") drawn.cards[0]!.type = "two";

    const [firstPlay] = game.eventsOfType("card_played");
    firstPlay!.card = { type: "plus-four" };

    expect(game.getPile()).toEqual([redOne, redOne]);
    expect(game.handOf(p2)).toEqual(Array(8).fill(redOne));
    expect(game.eventsOfType("card_played")[0]!.card).toEqual(redOne);
  });

  test("Playing pile is shuffled into deck when it ends", () => {
    const redOne: Card = { type: "one", color: "red" };
    const [game, p1, p2] = makeGame([redOne, ...Array(14).fill(redOne)]);
    game.play(p1, redOne);
    game.play(p2, redOne);
    game.draw(p1);
    game.pass(p1);
    game.play(p2, redOne);
    game.play(p1, redOne);

    Array(46)
      .fill(null)
      .forEach(() => {
        [p2, p1].forEach((p) => {
          game.draw(p);
          game.pass(p);
        });
      });

    game.draw(p2);
    game.pass(p2);

    // the deck is now empty
    expect(game.state.cache.deck.length).toEqual(0);

    const pile = game.getPile();
    const pileCards = pile.length;
    expect(pileCards).toEqual(5);
    expect(pile).toEqual([redOne, redOne, redOne, redOne, redOne]);

    // the top card stays on the pile, the other 4 become the deck
    const result = game.draw(p1);
    expect(result?.formatted).toEqual("Drawing 1 card(s)");
    expect(game.state.cache.deck.length).toEqual(3);
    expect(game.getPile()).toEqual([redOne]);
    expect(game.expectedCard()).toEqual({
      expectedType: "one",
      expectedColor: "red",
    });
  });
}

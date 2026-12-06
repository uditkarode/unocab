import { expect, test } from "bun:test";
import { expectUnocabError, makeGame } from "./test-utils.ts";
import type { Card } from "../types.ts";
import { Game } from "../game.ts";
import { ENGINE_ID } from "../utils.ts";

test("expectedCard() works after 5 draw/pass in shorthand mode", () => {
  const [game, p1, p2] = makeGame(true)([{ type: "one", color: "red" }]);

  game.draw(p1);
  game.pass(p1);
  game.draw(p2);
  game.pass(p2);
  game.draw(p1);
  game.pass(p1);

  const expected = game.expectedCard();
  expect(expected).not.toEqual({
    expectedType: undefined,
    expectedColor: undefined,
  });
});

test("expectedCard() works after calling bluff after some draw/pass", () => {
  const plusFour: Card = { type: "plus-four" };
  const yellowZero: Card = { type: "zero", color: "yellow" };
  const [game, p1, p2] = makeGame(true)([
    yellowZero,
    ...Array(7).fill(yellowZero),
    ...Array(6).fill(yellowZero),
    plusFour,
  ]);

  game.draw(p1);
  game.pass(p1);
  game.draw(p2);
  game.play(p2, plusFour);
  game.chooseColor(p2, "blue");
  game.callBluff(p1);

  const expected = game.expectedCard();
  expect(expected).not.toEqual({
    expectedType: undefined,
    expectedColor: undefined,
  });
});

test("eventsOfType returns all events of mentioned type", () => {
  const redOne: Card = { type: "one", color: "red" };
  const [game, p1, p2] = makeGame(false)([redOne, ...Array(14).fill(redOne)]);
  game.play(p1, redOne);
  game.play(p2, redOne);
  game.draw(p1);
  game.pass(p1);
  game.play(p2, redOne);

  const cardPlayEvents = game.eventsOfType("card_played");
  expect(cardPlayEvents).toEqual([
    { type: "card_played", by: ENGINE_ID, card: redOne },
    { type: "card_played", by: p1, card: redOne },
    { type: "card_played", by: p2, card: redOne },
    { type: "card_played", by: p2, card: redOne },
  ]);

  const drawEvents = game.eventsOfType("draw");
  expect(drawEvents).toEqual([{ type: "draw", by: p1 }]);

  const passEvents = game.eventsOfType("pass");
  expect(passEvents).toEqual([{ type: "pass", by: p1 }]);
});

test("An event is created when a player leaves", () => {
  const [game, p1] = makeGame(false)();
  game.leave(p1);
  expect(game.state.events.at(-1)).toEqual({
    type: "game_info",
    info: {
      type: "player_left",
      id: p1,
    },
  });
});

test("Jumping to the latest event gives the same state", () => {
  const game = new Game();
  const oldState = game.state;
  game.jumpToEventIndex(0);
  const newState = game.state;
  expect(oldState).toEqual(newState);
});

test("Able to undo a move using jumpToEventIndex", () => {
  const game = new Game({ initialSeed: 4087001194 });
  const p1 = "383f5d8b-ac86-439b-a836-9829adde2d39";

  game.join(p1, crypto.randomUUID());
  game.play(p1, { type: "seven", color: "blue" });

  // jump to the second last index, where the above move does not exist
  game.jumpToEventIndex(-2);

  game.play(p1, { type: "seven", color: "blue" });
});

test("jumpToEventIndex keeps the game options", () => {
  const game = new Game({ initialSeed: 42, stackPlusTwos: false });
  game.join("p1", "p2");
  game.jumpToEventIndex(-1);
  expect(game.state.stackPlusTwos).toBe(false);
});

test("jumpToEventIndex throws UnocabErrors", () => {
  expectUnocabError(
    () => new Game({ shorthandMode: true }).jumpToEventIndex(0),
    "Cannot jump to index in shorthand mode"
  );
  expectUnocabError(
    () => new Game().jumpToEventIndex(1),
    "Invalid event index"
  );
});

test("jumpToEventIndex keeps players who left after the game ended", () => {
  const game = new Game({ initialSeed: 1 });
  game.join("p1", "p2");

  // play the last valid event, which is a card whenever one can be played
  for (let move = 0; move < 1000 && !game.hasEnded(); move++) {
    game.processNewEvent(game.validEvents(game.activePlayer()).at(-1)!);
  }

  const ended = game.hasEnded();
  expect(ended).not.toEqual(false);

  game.leave(ended ? ended.loser : "");
  const state = game.state;
  game.jumpToEventIndex(-1);
  expect(game.state).toEqual(state);
});

test("An initial seed of 0 is used", () => {
  const game1 = new Game({ initialSeed: 0 });
  const game2 = new Game({ initialSeed: 0 });
  expect(game1.state.initialSeed).toBe(0);
  expect(game1.state).toEqual(game2.state);
});

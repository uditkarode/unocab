// the first custom random card is going to be the first card of the game
// the next 7 cards are the cards of the first player

import { describe } from "bun:test";
import basicTests from "./basic-tests.ts";
import drawTests from "./draw-tests.ts";
import playerTests from "./player-tests.ts";
import ruleViolationTests from "./rule-violation-tests.ts";
import { type Suite, makeGame } from "./test-utils.ts";
import turnTests from "./turn-tests.ts";

// every suite runs once in full mode and once in shorthand mode
const suites: Suite[] = [
  basicTests,
  drawTests,
  playerTests,
  ruleViolationTests,
  turnTests,
];

describe.each([
  ["full", false],
  ["shorthand", true],
] as const)("%s mode", (_, shorthandMode) => {
  for (const suite of suites) suite(makeGame(shorthandMode));
});

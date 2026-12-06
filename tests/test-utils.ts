import { expect } from "bun:test";
import { Game } from "../game.ts";
import { type UECode, UnocabError } from "../errors.ts";
import type { Card } from "../types.ts";
import type { XOR } from "../utils.ts";

export class TestGame<T extends boolean = false> extends Game<T> {
  private customRandomCards: { cards: Card[]; index: number } | undefined;

  private customRandomCard() {
    if (!this.customRandomCards) return;
    if (this.customRandomCards.index >= this.customRandomCards.cards.length)
      return;
    return this.customRandomCards.cards[this.customRandomCards.index++];
  }

  constructor(
    props: XOR<
      { serialisedState?: string },
      {
        shorthandMode?: T;
        stackPlusTwos?: boolean;
        initialSeed?: string | number;
        customRandomCards?: Card[];
      }
    > = {}
  ) {
    const { customRandomCards, ...gameProps } = props;
    super(gameProps);

    if (customRandomCards) {
      this.customRandomCards = { cards: customRandomCards, index: 0 };

      // deal again, so that the first custom card starts the pile
      this.init(this.customRandomCard());
    }
  }

  protected override deckTopCard() {
    const crCard = this.customRandomCard();
    const deckTopCard = super.deckTopCard();
    return crCard ?? deckTopCard;
  }

  override jumpToEventIndex(index: number) {
    if (this.customRandomCards) {
      console.log(
        "! warning ! using jumpToEventIndex with custom random cards"
      );
    }

    return super.jumpToEventIndex(index);
  }
}

/** a tuple of `N` player IDs */
type Players<N extends number, R extends string[] = []> = R["length"] extends N
  ? R
  : Players<N, [...R, string]>;

/**
 * the make game function.
 * the first card is the pile top card, and every 7 cards after that are the decks.
 * @param shorthandMode whether to use shorthand mode for the game
 * @returns a function that takes custom random cards and creates a game
 */
export const makeGame =
  (shorthandMode: boolean) =>
  <N extends number = 2>(
    customRandomCards: Card[] = [],
    playerCount: N = 2 as N,
    stackPlusTwos = true
  ): [TestGame<boolean>, ...Players<N>] => {
    const players = Array.from({ length: playerCount }, () =>
      crypto.randomUUID()
    );

    const game = new TestGame({
      customRandomCards,
      shorthandMode,
      stackPlusTwos,
    });
    game.join(...players);
    return [game, ...players] as [TestGame<boolean>, ...Players<N>];
  };

export type MakeGame = ReturnType<typeof makeGame>;

/** draws and passes until the deck is empty, leaving one card on the pile */
export function drainDeck(game: Game<boolean>) {
  while (game.state.cache.deck.length) {
    const player = game.activePlayer();
    game.draw(player);

    // drawing for a +2 already ends the turn
    if (game.activePlayer() == player) game.pass(player);
  }
}

/** a group of tests that is run once per game mode (full and shorthand) */
export type Suite = (makeGame: MakeGame) => void;

/** asserts that `fn` throws an {@link UnocabError} whose message contains `message` */
export function expectUnocabError(fn: () => unknown, message: string) {
  let error: unknown;
  try {
    fn();
  } catch (e) {
    error = e;
  }

  expect(error).toBeInstanceOf(UnocabError);
  expect((error as UnocabError<UECode>).message).toContain(message);
}

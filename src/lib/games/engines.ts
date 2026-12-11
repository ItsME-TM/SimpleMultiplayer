import "server-only";
import { connectFourEngine } from "./connectFour";
import { dotsAndBoxesEngine } from "./dotsAndBoxes";
import { fiveInARowEngine } from "./fiveInARow";
import { hiddenFleetEngine } from "./hiddenFleet";
import { lastStickEngine } from "./lastStick";
import { memoryMatchEngine } from "./memoryMatch";
import { numberDuelEngine } from "./numberDuel";
import { rockPaperScissorsEngine } from "./rockPaperScissors";
import { ticTacToeEngine } from "./ticTacToe";
import { reversiEngine } from "./reversi";
import { checkersEngine } from "./checkers";
import { mancalaEngine } from "./mancala";
import { ultimateTicTacToeEngine } from "./ultimateTicTacToe";
import { hexEngine } from "./hex";
import { nineMensMorrisEngine } from "./nineMensMorris";
import { isolationEngine } from "./isolation";
import { domineeringEngine } from "./domineering";
import { foxAndHoundsEngine } from "./foxAndHounds";
import { chompEngine } from "./chomp";
import { pigEngine } from "./pig";
import { snakesAndLaddersEngine } from "./snakesAndLadders";
import { twentyOneEngine } from "./twentyOne";
import { gemHuntEngine } from "./gemHunt";
import { tugOfWarEngine } from "./tugOfWar";
import { prizeBidEngine } from "./prizeBid";
import { colorFloodEngine } from "./colorFlood";
import { sumToFifteenEngine } from "./sumToFifteen";
import { cornerRaceEngine } from "./cornerRace";
import { wordRaceEngine } from "./wordRace";
import { bluffDiceEngine } from "./bluffDice";
import { landGrabEngine } from "./landGrab";
import { partyLineEngine } from "./partyLine";
import { bombCountEngine } from "./bombCount";
import { uniquePickEngine } from "./uniquePick";
import { cardChainEngine } from "./cardChain";
import { chessEngine } from "./chess";
import { crazyEightsEngine } from "./crazyEights";
import { heartsEngine } from "./hearts";
import { yachtDiceEngine } from "./yachtDice";
import { mafiaEngine } from "./mafia";
import { iDoubtItEngine } from "./iDoubtIt";
import { goFishEngine } from "./goFish";
import type { BaseGameState, GameEngine, GameType } from "./types";

// The registry is loosely typed on purpose: the room service only needs the shared BaseGameState fields.
const GAME_ENGINES: Record<GameType, GameEngine<BaseGameState, unknown>> = {
  "tic-tac-toe": ticTacToeEngine as unknown as GameEngine<BaseGameState, unknown>,
  "connect-four": connectFourEngine as unknown as GameEngine<BaseGameState, unknown>,
  "rock-paper-scissors": rockPaperScissorsEngine as unknown as GameEngine<BaseGameState, unknown>,
  "dots-and-boxes": dotsAndBoxesEngine as unknown as GameEngine<BaseGameState, unknown>,
  "five-in-a-row": fiveInARowEngine as unknown as GameEngine<BaseGameState, unknown>,
  "last-stick": lastStickEngine as unknown as GameEngine<BaseGameState, unknown>,
  "number-duel": numberDuelEngine as unknown as GameEngine<BaseGameState, unknown>,
  "memory-match": memoryMatchEngine as unknown as GameEngine<BaseGameState, unknown>,
  "hidden-fleet": hiddenFleetEngine as unknown as GameEngine<BaseGameState, unknown>,
  "reversi": reversiEngine as unknown as GameEngine<BaseGameState, unknown>,
  "checkers": checkersEngine as unknown as GameEngine<BaseGameState, unknown>,
  "mancala": mancalaEngine as unknown as GameEngine<BaseGameState, unknown>,
  "ultimate-tic-tac-toe": ultimateTicTacToeEngine as unknown as GameEngine<BaseGameState, unknown>,
  "hex": hexEngine as unknown as GameEngine<BaseGameState, unknown>,
  "nine-mens-morris": nineMensMorrisEngine as unknown as GameEngine<BaseGameState, unknown>,
  "isolation": isolationEngine as unknown as GameEngine<BaseGameState, unknown>,
  "domineering": domineeringEngine as unknown as GameEngine<BaseGameState, unknown>,
  "fox-and-hounds": foxAndHoundsEngine as unknown as GameEngine<BaseGameState, unknown>,
  "chomp": chompEngine as unknown as GameEngine<BaseGameState, unknown>,
  "pig": pigEngine as unknown as GameEngine<BaseGameState, unknown>,
  "snakes-and-ladders": snakesAndLaddersEngine as unknown as GameEngine<BaseGameState, unknown>,
  "twenty-one": twentyOneEngine as unknown as GameEngine<BaseGameState, unknown>,
  "gem-hunt": gemHuntEngine as unknown as GameEngine<BaseGameState, unknown>,
  "tug-of-war": tugOfWarEngine as unknown as GameEngine<BaseGameState, unknown>,
  "prize-bid": prizeBidEngine as unknown as GameEngine<BaseGameState, unknown>,
  "color-flood": colorFloodEngine as unknown as GameEngine<BaseGameState, unknown>,
  "sum-to-fifteen": sumToFifteenEngine as unknown as GameEngine<BaseGameState, unknown>,
  "corner-race": cornerRaceEngine as unknown as GameEngine<BaseGameState, unknown>,
  "word-race": wordRaceEngine as unknown as GameEngine<BaseGameState, unknown>,
  "bluff-dice": bluffDiceEngine as unknown as GameEngine<BaseGameState, unknown>,
  "land-grab": landGrabEngine as unknown as GameEngine<BaseGameState, unknown>,
  "party-line": partyLineEngine as unknown as GameEngine<BaseGameState, unknown>,
  "bomb-count": bombCountEngine as unknown as GameEngine<BaseGameState, unknown>,
  "unique-pick": uniquePickEngine as unknown as GameEngine<BaseGameState, unknown>,
  "card-chain": cardChainEngine as unknown as GameEngine<BaseGameState, unknown>,
  "chess": chessEngine as unknown as GameEngine<BaseGameState, unknown>,
  "yacht-dice": yachtDiceEngine as unknown as GameEngine<BaseGameState, unknown>,
  "crazy-eights": crazyEightsEngine as unknown as GameEngine<BaseGameState, unknown>,
  "hearts": heartsEngine as unknown as GameEngine<BaseGameState, unknown>,
  "mafia": mafiaEngine as unknown as GameEngine<BaseGameState, unknown>,
  "i-doubt-it": iDoubtItEngine as unknown as GameEngine<BaseGameState, unknown>,
  "go-fish": goFishEngine as unknown as GameEngine<BaseGameState, unknown>,
};

export function getGameEngine(gameType: GameType): GameEngine<BaseGameState, unknown> {
  return GAME_ENGINES[gameType];
}

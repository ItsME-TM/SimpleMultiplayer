import type { GameType } from "./types";

/**
 * "How to play" for every game: a goal line and a few short rules, shown from the room.
 * Client-safe (display text only). Keep these in step with the engines when rules change.
 */
export interface GameRules {
  goal: string;
  rules: string[];
}

export const GAME_RULES: Record<GameType, GameRules> = {
  "tic-tac-toe": {
    goal: "Get three of your marks in a row: across, down or diagonally.",
    rules: ["Take turns placing one mark on an empty square.", "A full board with no line is a draw."],
  },
  "connect-four": {
    goal: "Line up four of your discs in a row, in any direction.",
    rules: ["Tap a column to drop a disc. It falls to the lowest empty spot.", "A full board with no line is a draw."],
  },
  "rock-paper-scissors": {
    goal: "Win three rounds first.",
    rules: [
      "Both players pick in secret. Picks are revealed together.",
      "Rock beats scissors, scissors beats paper, paper beats rock. Same pick is a tie round.",
    ],
  },
  "dots-and-boxes": {
    goal: "Close more boxes than your friend.",
    rules: [
      "Take turns drawing one line between two dots.",
      "Draw the fourth side of a box and it's yours, and you draw again.",
      "Try not to draw the third side of a box: that hands it to the next player.",
    ],
  },
  "five-in-a-row": {
    goal: "Line up five stones in a row on the 15×15 board.",
    rules: ["Take turns placing one stone anywhere empty.", "Lines can go across, down or diagonally."],
  },
  "last-stick": {
    goal: "Make your friend take the very last stick.",
    rules: [
      "The rows start with 1, 3, 5 and 7 sticks.",
      "On your turn take as many sticks as you like, but all from one row.",
      "Whoever takes the last stick loses.",
    ],
  },
  "number-duel": {
    goal: "Guess your friend's secret number before they guess yours.",
    rules: [
      "Each player hides a number from 1 to 100.",
      "Take turns guessing. Each guess is answered with higher or lower.",
    ],
  },
  "memory-match": {
    goal: "Find more matching pairs than your friend.",
    rules: [
      "Flip two cards on your turn. A pair stays yours and you go again.",
      "No match? Both cards flip back, so remember where they were.",
    ],
  },
  "hidden-fleet": {
    goal: "Sink all of your friend's ships first.",
    rules: [
      "Hide 4 ships (sizes 4, 3, 3 and 2) on your 8×8 grid.",
      "Take turns firing at a square on their grid.",
      "A hit lets you fire again. A miss passes the turn.",
    ],
  },
  reversi: {
    goal: "Have the most discs of your color when the board is full.",
    rules: [
      "Place a disc so it traps a straight line of your friend's discs between two of yours. They flip to your color.",
      "Every move must flip at least one disc. With no legal move you pass.",
    ],
  },
  checkers: {
    goal: "Capture every enemy piece, or leave them with no move.",
    rules: [
      "Move diagonally forward onto dark squares.",
      "Jump over an enemy piece to capture it. Jumps are forced, and you keep jumping if you can.",
      "Reach the far row to become a king that moves both ways.",
      "80 moves in a row with no capture is a draw.",
    ],
  },
  mancala: {
    goal: "Collect the most seeds in your store.",
    rules: [
      "Pick one of your pits and sow its seeds one by one, counter-clockwise, into the following pits and your own store.",
      "Last seed in your store? Go again.",
      "Last seed in one of your empty pits captures it and the seeds in the pit opposite.",
      "When one side runs out, each player keeps the seeds left on their side.",
    ],
  },
  "ultimate-tic-tac-toe": {
    goal: "Win three small boards in a row on the big board.",
    rules: [
      "Win a small board with three in a row on it.",
      "The square you play in sends your friend to the matching small board for their move.",
      "If that board is already won or full, they can play on any open board.",
    ],
  },
  hex: {
    goal: "Build an unbroken chain between your two sides of the board.",
    rules: [
      "Take turns placing one stone on any empty hexagon.",
      "The host links top and bottom, the guest links left and right (see the colored edges).",
      "Hex can never end in a draw.",
    ],
  },
  "nine-mens-morris": {
    goal: "Leave your friend with only two pieces, or with no move.",
    rules: [
      "First, take turns placing your 9 pieces on the points.",
      "Then move a piece along a line to a free neighbouring point.",
      "Three of yours in a line is a mill: remove one enemy piece.",
      "Down to three pieces, you may fly to any free point.",
      "60 moves in a row with no capture is a draw.",
    ],
  },
  isolation: {
    goal: "Leave your friend with nowhere to move.",
    rules: [
      "Move your piece any distance in a straight line, like a chess queen.",
      "The square you leave burns. Nobody can land on or cross burned squares or the other piece.",
    ],
  },
  domineering: {
    goal: "Be the last player able to place a domino.",
    rules: [
      "One player places dominoes upright (vertical), the other flat (horizontal).",
      "Each domino covers two empty squares. If you can't place one on your turn, you lose.",
    ],
  },
  "fox-and-hounds": {
    goal: "Fox: slip past the hounds to their starting row. Hounds: trap the fox.",
    rules: [
      "The fox moves one square diagonally in any direction.",
      "Hounds move one square diagonally forward only.",
      "Players swap sides on every rematch.",
    ],
  },
  chomp: {
    goal: "Make your friend eat the poisoned top-left square.",
    rules: ["Tap a square to bite it and every square below and to the right of it.", "Whoever eats the poison loses."],
  },
  pig: {
    goal: "Be the first to bank 50 points.",
    rules: [
      "Roll as many times as you like. Each roll adds to your turn total.",
      "Hold to bank your turn total.",
      "Roll a 1 and you lose this turn's points.",
    ],
  },
  "snakes-and-ladders": {
    goal: "Reach square 100 first.",
    rules: [
      "Roll and move forward. Ladders carry you up; snakes slide you down.",
      "You must land exactly on 100. Roll too high and you bounce back.",
    ],
  },
  "twenty-one": {
    goal: "Finish closer to 21 than your friend without going over.",
    rules: [
      "Each of you gets one hidden card (only you see it) and one face-up card.",
      "Take turns: hit to draw another card, or stand to stop.",
      "Go over 21 and you lose at once. When both stand, the hidden cards are shown and the higher total wins.",
      "Face cards count 10, aces 1 or 11.",
    ],
  },
  "gem-hunt": {
    goal: "Find 6 of the 11 hidden gems first.",
    rules: [
      "Take turns digging a square.",
      "A number tells you how many gems touch that square, diagonals included.",
      "Find a gem and you dig again.",
    ],
  },
  "tug-of-war": {
    goal: "Pull the rope three steps to your side.",
    rules: [
      "You each have 50 energy for the whole game.",
      "Each round both bid energy in secret. The higher bid pulls the rope one step. Both bids are spent.",
      "If energy runs out or 25 rounds pass, the side the rope leans to wins.",
    ],
  },
  "prize-bid": {
    goal: "Win the most prize points.",
    rules: [
      "You each hold cards 1 to 13. A prize card is shown each round.",
      "Both play a card in secret. The higher card wins the prize. A tie wins nothing.",
      "Played cards are gone, so plan when to spend your big ones.",
    ],
  },
  "color-flood": {
    goal: "Own more than half of the board.",
    rules: [
      "You start in a corner. Pick a color to repaint your whole area.",
      "Your area then soaks up every touching square of that color.",
      "You can't pick your own color or your friend's.",
    ],
  },
  "sum-to-fifteen": {
    goal: "Own three numbers that add up to exactly 15.",
    rules: ["Take turns claiming a number from 1 to 9.", "If every number is taken with no 15, it's a draw."],
  },
  "corner-race": {
    goal: "Move all your pieces into the opposite corner first.",
    rules: [
      "Step one square in any direction, or hop over a single piece to the empty square beyond.",
      "Hops can chain in one turn.",
      "Leaving pieces at home to block your friend doesn't work: a full camp with one of their pieces in it counts for them.",
    ],
  },
  "word-race": {
    goal: "Score more points than your friend while revealing a hidden word.",
    rules: [
      "Take turns guessing a letter.",
      "A right letter scores 1 point for each time it appears, and you guess again.",
      "When the whole word is revealed, the higher score wins.",
    ],
  },
  "bluff-dice": {
    goal: "Be the last player with dice.",
    rules: [
      "Everyone rolls 5 dice in secret.",
      "Take turns bidding how many dice on the whole table show one face, like 'four 5s'. Each bid must be more dice, or the same number of a higher face.",
      "Instead of bidding, call the last bid a bluff. All dice are shown: whoever was wrong loses a die.",
    ],
  },
  "land-grab": {
    goal: "Own the biggest land when nobody can grow.",
    rules: [
      "Everyone starts in a corner.",
      "On your turn claim one empty square next to your land (up, down, left or right).",
      "Box others in. A player with nowhere to grow is skipped.",
    ],
  },
  "party-line": {
    goal: "Be the first to line up four of your pieces.",
    rules: ["3 or 4 players take turns placing one piece anywhere on the 9×9 board.", "Lines can go across, down or diagonally."],
  },
  "bomb-count": {
    goal: "Be the last player standing.",
    rules: [
      "Take turns adding 1, 2 or 3 to the count.",
      "Whoever makes the count reach 21 is blown out, and the count starts again at 0.",
    ],
  },
  "unique-pick": {
    goal: "Score 15 points first.",
    rules: [
      "Each round everyone picks a number from 1 to 10 in secret.",
      "The lowest number that nobody else picked wins, and scores its own value.",
    ],
  },
  "card-chain": {
    goal: "Empty your hand first.",
    rules: [
      "Start a suit's row by playing its 7.",
      "Then grow rows one card at a time: the next card down or up in that suit.",
      "If you can play you must; if you can't, pass.",
    ],
  },
  chess: {
    goal: "Checkmate the enemy king: attack it so it has no escape.",
    rules: [
      "White moves first. Colors swap on every rematch.",
      "Castling, en passant and pawn promotion (you pick the piece) all work.",
      "You can't make a move that leaves your king in check.",
      "No legal move while not in check is stalemate, a draw. So are threefold repetition, 50 moves without a capture or pawn move, and too few pieces left to mate.",
    ],
  },
  "yacht-dice": {
    goal: "Have the highest total once every box on the score sheets is filled.",
    rules: [
      "On your turn roll 5 dice up to three times. Tap dice to keep them between rolls.",
      "Then score the dice in one empty box. A box that doesn't fit scores 0.",
      "Score 63 or more in Ones to Sixes for a 35 point bonus.",
      "Full house 25, small straight (4 in a row) 30, large straight 40, Yacht (5 of a kind) 50.",
    ],
  },
  "crazy-eights": {
    goal: "Be the first to empty your hand.",
    rules: [
      "Play a card that matches the top card's suit or number.",
      "Eights are wild: play one any time and name the next suit.",
      "Can't or don't want to play? Draw one card, then play or pass.",
      "If nobody can play and the deck is empty, the fewest cards wins.",
    ],
  },
  mafia: {
    goal: "Town: vote out every Mafia member. Mafia: match the town in number.",
    rules: [
      "Everyone gets a secret role. 4-6 players have 1 Mafia, 7-8 have 2. There's always a Detective, and a Doctor from 5 players.",
      "Night: the Mafia pick someone to take out, the Doctor protects someone, the Detective checks if someone is Mafia. Villagers pick a hunch so nobody can tell who's acting.",
      "Day: talk it over (out loud or in chat), then everyone votes. The most votes is out. A tie, or skip winning, means nobody goes.",
      "Players who are out have their role revealed and must stay quiet.",
    ],
  },
  "i-doubt-it": {
    goal: "Be the first to get rid of all your cards.",
    rules: [
      "The whole deck is dealt. Claims go in order: Aces, 2s, 3s … Kings, then Aces again.",
      "On your turn play 1-4 cards face down and claim they're the rank that's due. You can lie!",
      "Instead of playing, you can doubt the last claim. The cards are shown: if it was a lie, the liar takes the whole pile. If it was true, you take it.",
      "Play your last card and the next player must doubt it or accept that you won.",
    ],
  },
  "go-fish": {
    goal: "Collect the most books (all four cards of a rank).",
    rules: [
      "On your turn, ask another player for a rank you already hold.",
      "If they have any, they hand them all over and you ask again.",
      "If not, go fish: draw a card. If it's the rank you asked for, you go again.",
      "Books are laid down automatically. When all 13 are made, the most books wins.",
    ],
  },
  hearts: {
    goal: "Have the lowest score when someone reaches 50.",
    rules: [
      "The 2 of clubs leads the first trick. Follow the suit that was led if you can.",
      "The highest card of the led suit takes the trick and leads the next one.",
      "Each heart you take is 1 point, the queen of spades 13. No points on the first trick.",
      "You can't lead hearts until one has been played.",
      "Take all the points in a round to shoot the moon: everyone else gets 26.",
    ],
  },
};

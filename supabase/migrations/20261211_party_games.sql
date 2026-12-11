-- Adds Mafia, I Doubt It and Go Fish to the allowed game types.
-- Safe to run more than once. Run it on the live database before deploying the app.
ALTER TABLE public.rooms DROP CONSTRAINT IF EXISTS rooms_game_type_check;
ALTER TABLE public.rooms ADD CONSTRAINT rooms_game_type_check
    CHECK (game_type IN (
                    'tic-tac-toe', 'connect-four', 'rock-paper-scissors',
                    'dots-and-boxes', 'five-in-a-row', 'last-stick',
                    'number-duel', 'memory-match', 'hidden-fleet',
                    'reversi', 'checkers', 'mancala',
                    'ultimate-tic-tac-toe', 'hex', 'nine-mens-morris',
                    'isolation', 'domineering', 'fox-and-hounds',
                    'chomp', 'pig', 'snakes-and-ladders',
                    'twenty-one', 'gem-hunt', 'tug-of-war',
                    'prize-bid', 'color-flood', 'sum-to-fifteen',
                    'corner-race', 'word-race', 'bluff-dice',
                    'land-grab', 'party-line', 'bomb-count',
                    'unique-pick', 'card-chain', 'chess',
                    'yacht-dice', 'crazy-eights', 'hearts',
                    'mafia', 'i-doubt-it', 'go-fish'
    ));

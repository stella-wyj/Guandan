const { createDeck, shuffleDeck, classifyCombination, beats, calcPromotion, RANKS } = require('./gameLogic');

// Players are indexed by seat for the entire match, even when a bot takes over.
function deal(players, previous) {
    const deck = shuffleDeck(createDeck());
    const handNumber = previous ? previous.handNumber + 1 : 1;
    const level = previous?.level || [2, 2];
    const atkTeam = previous?.handResult.winnerTeam ?? 0;
    for (const player of players) {
        const start = player.seat * 27;
        player.cards = deck.slice(start, start + 27);
        player.cards.forEach((card, i) => { card.id = `${handNumber}-${start + i}`; });
    }
    return {
        players, handNumber, level, atkTeam, atkLevel: level[atkTeam],
        currentTurn: players[atkTeam].id, phase: 'playing',
        finishOrder: [], lastPlay: null, passed: [],
    };
}

function finishHand(game) {
    const { players, finishOrder, level } = game;
    const first = players.find(p => p.id === finishOrder[0]);
    const partner = players[(first.seat + 2) % 4];
    if (partner.cards.length && finishOrder.length < 3) return;

    const winnerTeam = first.seat % 2;
    const place = finishOrder.indexOf(partner.id) + 1 || 4;
    const winType = `1-${place}`;
    const atAce = game.atkTeam === winnerTeam && game.atkLevel === 14;
    const promotion = Math.min(calcPromotion(winType), 14 - level[winnerTeam]);
    level[winnerTeam] += promotion;
    game.handResult = { winnerTeam, winType, promotion };
    game.phase = atAce && place <= 3 ? 'gameEnd' : 'handEnd';
    game.currentTurn = null;
}

function advance(game, seat) {
    do {
        seat = (seat + 3) % 4;
    } while (!game.players[seat].cards.length);
    game.currentTurn = game.players[seat].id;
}

function play(game, player, ids) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 10) return 'Select 1 to 10 cards.';
    // Resolve against the actual hand. Repeated IDs do not count as a pair.
    const cards = player.cards.filter(c => ids.includes(c.id));
    if (cards.length !== ids.length) return 'Select distinct cards from your hand.';
    const combo = classifyCombination(cards, game.atkLevel);
    if (!combo) return 'Those cards don’t form a combination.';
    if (!beats(game.lastPlay?.combo, combo)) return 'Play a higher combination or pass.';

    player.cards = player.cards.filter(c => !ids.includes(c.id));
    cards.sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank));
    game.lastPlay = { playerId: player.id, cards, combo };
    game.passed = [];
    if (!player.cards.length) {
        game.finishOrder.push(player.id);
        finishHand(game);
    }
    if (game.phase === 'playing') advance(game, player.seat);
}

function pass(game, player) {
    if (!game.lastPlay) return 'You’re leading. Play a combination first.';
    game.passed.push(player.id);
    const leader = game.players.find(p => p.id === game.lastPlay.playerId);
    const responders = game.players.filter(p => p !== leader && p.cards.length);
    if (game.passed.length < responders.length) {
        advance(game, player.seat);
        return;
    }
    // An out player's partner inherits the lead after everyone else passes.
    game.currentTurn = leader.cards.length ? leader.id : game.players[(leader.seat + 2) % 4].id;
    game.lastPlay = null;
    game.passed = [];
}

module.exports = { deal, play, pass };

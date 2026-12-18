const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyCombination, beats } = require('./gameLogic');
const { deal, play, pass } = require('./game');
const { suggest } = require('./botAgent');

function cards(...ranks) {
    return ranks.map((rank, id) => ({ id, rank, suit: rank.endsWith('J') && rank.length === 2 ? 'joker' : id % 2 ? 'C' : 'D' }));
}

function table() {
    return deal(Array.from({ length: 4 }, (_, seat) => ({ id: `p${seat}`, seat })));
}

test('four jokers beat a ten-card bomb, but wilds cannot impersonate jokers', () => {
    const jokers = cards('BJ', 'BJ', 'RJ', 'RJ');
    const wild = { id: 4, rank: '2', suit: 'H' };
    const bomb = classifyCombination(jokers, 2);
    assert.equal(bomb.type, 'bomb_joker4');
    assert.ok(beats({ type: 'bomb_10', rank: 14 }, bomb));
    assert.equal(classifyCombination([jokers[0], wild], 2), null);
    assert.deepEqual(suggest([...jokers, wild], { combo: { type: 'bomb_10', rank: 14 } }, 2), [0, 1, 2, 3]);
});

test('ace-low runs rank below natural runs; wilds fill the strongest legal window', () => {
    const low = classifyCombination(cards('A', '2', '3', '4', '5'), 9);
    const high = classifyCombination(cards('2', '3', '4', '5', '6'), 9);
    assert.ok(beats(low, high));
    const wild = { rank: '9', suit: 'H' };
    assert.deepEqual(classifyCombination([...cards('3', '4', '5', '6'), wild], 9), { type: 'straight', rank: 7 });
    assert.equal(classifyCombination(cards('A', 'A', '2', '2', '3', '3'), 9).rank, 3);
    assert.equal(classifyCombination(cards('A', 'A', 'A', '2', '2', '2'), 9).rank, 2);
});

test('after a player finishes, their partner inherits the lead, then only two passes are needed', () => {
    const game = table();
    const [lead, left, partner, right] = game.players;
    lead.cards = cards('4');
    play(game, lead, [0]);
    for (const p of [right, partner, left]) pass(game, p);
    assert.equal(game.currentTurn, partner.id);
    assert.equal(game.lastPlay, null);
    play(game, partner, [partner.cards[0].id]);
    pass(game, left);
    pass(game, right);
    assert.equal(game.currentTurn, partner.id);
    assert.equal(game.lastPlay, null);
});

test('promotion to Ace requires another qualifying win at Ace', () => {
    let game = table();
    game.level[0] = game.atkLevel = 12;
    for (const expected of ['handEnd', 'gameEnd']) {
        const [first, , partner, right] = game.players;
        first.cards = cards('4');
        partner.cards = cards('5');
        play(game, first, [0]);
        pass(game, right);
        play(game, partner, [0]);
        assert.equal(game.phase, expected);
        assert.equal(game.level[0], 14);
        assert.equal(game.handResult.winType, '1-2');
        game = deal(game.players, game);
    }
});

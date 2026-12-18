const SUITS = ['D', 'H', 'C', 'S'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

function createDeck() {
    const deck = [];

    //  two decks, the game always requires two
    for (let i = 0; i < 2; i++) {
        for (const suit of SUITS) {
            for (const rank of RANKS) {
                deck.push({ suit, rank });
            }
        }
        // push two jokers of each kind
        deck.push({ suit: 'joker', rank: 'RJ' });
        deck.push({ suit: 'joker', rank: 'BJ' });
    }
    return deck;
}

function shuffleDeck(deck) {
    const d = [...deck]; // iterable
    for (let i = d.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        // swap and shuffle
        [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
}

function getLevelOrderValue(card, level) {
    if (card.rank === 'RJ') { return 16 };
    if (card.rank === 'BJ') { return 15 };
    const trump = RANKS[level - 2];
    // if the card is the level, it is the trump card
    if (card.rank === trump) { return 14 };

    const naturalIndex = RANKS.indexOf(card.rank);
    return naturalIndex + 1; // will index the play from 1 to 13 (based on their ranks)
}

function isWild(card, level) {
    const trump = RANKS[level - 2];
    return card.rank === trump && card.suit === 'H';
}

// Test the strongest window first. An ace below 2 counts as 1, not 14.
function sequenceRank(counts, width, copies) {
    const groups = [...counts];
    for (let high = 14; high >= width; high--) {
        const low = high - width + 1;
        const fits = groups.every(([rank, count]) => {
            const value = rank === 'A' && low === 1 ? 1 : RANKS.indexOf(rank) + 2;
            return count <= copies && value >= low && value <= high;
        });
        // Exactly width * copies cards: wilds fill every gap.
        if (fits) return high;
    }
    return null;
}

function classifyCombination(play, level) {
    const n = play?.length;
    if (!n || n > 10) return null;
    if (n === 1) return { type: 'single', rank: getLevelOrderValue(play[0], level) };

    const fixed = play.filter(c => !isWild(c, level));
    const counts = new Map();
    for (const { rank } of fixed) counts.set(rank, (counts.get(rank) || 0) + 1);
    if (n === 4 && counts.get('BJ') === 2 && counts.get('RJ') === 2) {
        return { type: 'bomb_joker4', rank: 999 };
    }

    const jokers = (counts.get('BJ') || 0) + (counts.get('RJ') || 0);
    if (counts.size <= 1) {
        if (jokers && !(n === 2 && jokers === 2)) return null;
        const type = { 2: 'pair', 3: 'triple', 4: 'bomb_quad', 5: 'bomb_quint' }[n] || `bomb_${n}`;
        return { type, rank: getLevelOrderValue(fixed[0] || play[0], level) };
    }

    if (n === 5 && counts.size === 2) {
        // A natural pair of matching jokers is allowed, but a wild cannot be a joker.
        let best = 0;
        for (const [rank, count] of counts) {
            if (!RANKS.includes(rank) || count > 3 || fixed.length - count > 2) continue;
            if (jokers && jokers !== 2) continue;
            best = Math.max(best, getLevelOrderValue({ rank }, level));
        }
        if (best) return { type: 'fullhouse', rank: best };
    }
    if (jokers) return null;
    if (n === 5) {
        const rank = sequenceRank(counts, 5, 1);
        const flush = fixed.every(c => c.suit === fixed[0].suit);
        if (rank) return { type: flush ? 'bomb_sf' : 'straight', rank };
    }
    if (n === 6) {
        const tube = sequenceRank(counts, 3, 2);
        if (tube) return { type: 'tube', rank: tube };
        const plate = sequenceRank(counts, 2, 3);
        if (plate) return { type: 'plate', rank: plate };
    }
    return null;
}

// Type order for bombs
const BOMB_TYPE_ORDER = {
    'bomb_quad': 1,
    'bomb_quint': 2,
    'bomb_sf': 3,
    'bomb_6': 4,
    'bomb_7': 5,
    'bomb_8': 6,
    'bomb_9': 7,
    'bomb_10': 8,
    'bomb_joker4': 9,
};

function isBomb(type) {
    return type && type.startsWith('bomb_');
}

// Returns true if combo2 beats combo1
function beats(combo1, combo2) {
    if (!combo1) return true; // Leading
    if (!combo2) return false;

    const bomb1 = isBomb(combo1.type);
    const bomb2 = isBomb(combo2.type);

    if (!bomb1 && !bomb2) {
        // Must be same type
        if (combo1.type !== combo2.type) return false;
        return combo2.rank > combo1.rank;
    }

    if (bomb2 && !bomb1) return true;
    if (bomb1 && !bomb2) return false;

    // Both bombs
    const order1 = BOMB_TYPE_ORDER[combo1.type];
    const order2 = BOMB_TYPE_ORDER[combo2.type];
    if (order2 !== order1) return order2 > order1;
    return combo2.rank > combo1.rank;
}

// Determine how many levels winners go up
function calcPromotion(winType) {
    if (winType === '1-2') return 4;
    if (winType === '1-3') return 2;
    if (winType === '1-4') return 1;
    return 0;
}

// Level rank from number (2-14 -> '2'..'A')
function levelToRank(level) {
    return RANKS[level - 2];
}

module.exports = {
    createDeck, shuffleDeck, classifyCombination, beats,
    isWild, getLevelOrderValue, calcPromotion,
    levelToRank, RANKS, isBomb
};

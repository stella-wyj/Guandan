const { classifyCombination, beats, isBomb, isWild, RANKS } = require('./gameLogic');

const botNames = ['Wei Chen', 'Mei Lin', 'Old Zhang', 'Xiao Fang'];
const run = ['A', ...RANKS];

// Generate rank patterns, not subsets of a 27-card hand. The same rules used
// to accept moves decide whether a candidate can actually beat the table.
function suggest(cards, lastPlay, level) {
    const groups = new Map();
    const wilds = [];
    for (const card of cards) {
        if (isWild(card, level)) wilds.push(card);
        else {
            if (!groups.has(card.rank)) groups.set(card.rank, []);
            groups.get(card.rank).push(card);
        }
    }
    let best = null;
    let bestCost = Infinity;
    function consider(choice) {
        const combo = classifyCombination(choice, level);
        if (!combo || !beats(lastPlay?.combo, combo)) return;
        // Finish when possible, otherwise save bombs and wilds. Lead longer runs.
        const cost = choice.length === cards.length ? -Infinity :
            (isBomb(combo.type) ? 500 + choice.length * 20 : -choice.length * 16)
            + choice.filter(c => isWild(c, level)).length * 18 + combo.rank;
        if (cost < bestCost) {
            bestCost = cost;
            best = choice;
        }
    }

    function pattern(ranks, copies, suit) {
        const choice = [];
        let needed = 0;
        for (const rank of ranks) {
            const group = groups.get(rank) || [];
            const matches = suit ? group.filter(c => c.suit === suit) : group;
            const count = typeof copies === 'number' ? copies : copies[rank];
            needed += Math.max(0, count - matches.length);
            if (needed > wilds.length) return;
            choice.push(...matches.slice(0, count));
        }
        choice.push(...wilds.slice(0, needed));
        consider(choice);
    }

    if (wilds.length) consider(wilds.slice(0, 1));
    if (wilds.length === 2) consider(wilds);
    for (const [rank, group] of groups) {
        for (let n = 1; n <= group.length + wilds.length; n++) pattern([rank], n);
        if (!lastPlay || lastPlay.combo.type === 'fullhouse') {
            for (const other of groups.keys()) {
                if (rank !== other) pattern([rank, other], { [rank]: 3, [other]: 2 });
            }
        }
    }
    if (groups.get('BJ')?.length === 2 && groups.get('RJ')?.length === 2) {
        consider([...groups.get('BJ'), ...groups.get('RJ')]);
    }
    for (const [width, copies] of [[5, 1], [3, 2], [2, 3]]) {
        if (cards.length < width * copies) continue;
        for (let i = 0; i + width <= run.length; i++) {
            const ranks = run.slice(i, i + width);
            pattern(ranks, copies);
            if (width === 5) {
                for (const suit of ['S', 'C', 'D', 'H']) pattern(ranks, 1, suit);
            }
        }
    }
    return best?.map(c => c.id);
}

module.exports = { botNames, suggest };

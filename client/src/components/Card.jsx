const symbols = { S: '♠', H: '♥', D: '♦', C: '♣', joker: '★' };
const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

export function CardDisplay({ card, level }) {
  const { rank, suit } = card;
  const red = suit === 'H' || suit === 'D' || rank === 'RJ';
  const wild = suit === 'H' && rank === level;
  const label = suit === 'joker' ? (red ? 'Red joker' : 'Black joker') : `${rank}${symbols[suit]}${wild ? ' wild' : ''}`;
  return <span className={`card ${red ? 'red' : ''} ${wild ? 'wild' : ''}`} role="img" aria-label={label}>
    <span className="corner">{suit === 'joker' ? (red ? 'RJ' : 'BJ') : rank}<span>{symbols[suit]}</span></span>
    <span className="pip">{symbols[suit]}</span>
    {wild && <span className="wild-label">Wild</span>}
  </span>;
}

export function Hand({ cards, selected, toggle, level, bySuit }) {
  const value = c => c.rank === 'RJ' ? 17 : c.rank === 'BJ' ? 16 :
    !bySuit && c.rank === level ? 15 : ranks.indexOf(c.rank);
  const suit = c => ['C', 'D', 'S', 'H', 'joker'].indexOf(c.suit);
  const sorted = [...cards].sort((a, b) => bySuit ? suit(b) - suit(a) || value(b) - value(a) :
    value(b) - value(a) || suit(b) - suit(a));
  return <div className="hand" aria-label="Your hand">
    {sorted.map(card => <button key={card.id} className="slot" aria-pressed={selected.includes(card.id)} onClick={() => toggle(card.id)}>
      <CardDisplay card={card} level={level} />
    </button>)}
  </div>;
}

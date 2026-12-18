import { useState } from 'react';
import { CardDisplay, Hand } from './Card';

const rank = n => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' })[n] || String(n);
const combos = {
  fullhouse: 'full house', tube: 'three pairs', plate: 'two triples',
  bomb_sf: 'straight flush', bomb_joker4: 'four jokers',
};

function Seat({ player, game, position }) {
  const active = player.id === game.currentTurn;
  const place = game.finishOrder.indexOf(player.id) + 1;
  const status = !player.connected ? 'Reconnecting…' : place ? `Finished #${place}` :
    active ? 'Playing' : game.passed.includes(player.id) ? 'Passed' : position === 'partner' ? 'Partner' : 'Rival';
  return <section className={`opponent ${position} ${active ? 'active' : ''}`}>
    <div className="player-name"><b>{player.name}</b>{player.isBot && <small>Bot</small>}</div>
    <div className="backs" aria-label={`${player.cardCount} cards`}>
      {Array.from({ length: Math.min(5, player.cardCount) }, (_, i) => <i key={i} />)}
      {player.cardCount > 0 && <strong>{player.cardCount}</strong>}
    </div>
    <span>{status}</span>
  </section>;
}

function Trick({ game, players, myTurn, level }) {
  const last = game.lastPlay;
  if (!last) return <div className="trick empty">
    <span aria-hidden="true">♠ ♥ ♣ ♦</span>
    <strong>{myTurn ? 'Your lead' : 'New trick'}</strong>
    {myTurn && <span>Choose a combination</span>}
  </div>;
  const type = last.combo.type;
  const name = players.find(p => p.id === last.playerId).name;
  return <div className="trick">
    <b>{name}</b>
    <div className="played">{last.cards.map(card => <CardDisplay key={card.id} card={card} level={level} />)}</div>
    <span>{combos[type] || (type.startsWith('bomb_') ? `${last.cards.length}-card bomb` : type)}</span>
  </div>;
}

export function GameTable({ room, send, disabled }) {
  const { players, myId, game, hand } = room;
  const me = players.find(p => p.id === myId);
  const team = me.seat % 2;
  const level = rank(game.atkLevel);
  const myTurn = game.currentTurn === myId;
  const [selected, setSelected] = useState([]);
  const [bySuit, setBySuit] = useState(false);
  const toggle = id => setSelected(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);
  const clear = () => setSelected([]);
  const current = players.find(p => p.id === game.currentTurn);
  const result = game.handResult;
  const over = game.phase === 'gameEnd';

  return <main className="game">
    <div className="score">
      <span>Your team <b>{rank(game.level[team])}</b></span>
      <span>Hand {game.handNumber} <em>Wild {level}♥</em></span>
      <span>Rivals <b>{rank(game.level[1 - team])}</b></span>
    </div>
    {players.some(p => !p.connected) && <div className="recovery">Holding a seat for 45 seconds before a bot takes over.</div>}
    <div className="board">
      {['left', 'partner', 'right'].map((position, i) => <Seat key={position} position={position}
        player={players[(me.seat + i + 1) % 4]} game={game} />)}
      <Trick game={game} players={players} level={level} myTurn={myTurn} />
    </div>
    <section className="rack">
      <div className="rack-top">
        <span>{hand.length} cards</span>
        <strong aria-live="polite" className={myTurn ? 'your-turn' : ''}>
          {myTurn ? 'Your turn' : current ? `${current.name}’s turn` : 'Hand complete'}
        </strong>
        <button onClick={() => setBySuit(!bySuit)}>Sort by {bySuit ? 'rank' : 'suit'}</button>
      </div>
      {hand.length ? <Hand cards={hand} selected={selected} toggle={toggle} level={level} bySuit={bySuit} /> :
        <p>You finished #{game.finishOrder.indexOf(myId) + 1}. Watch the rest of the hand.</p>}
      <div className="actions">
        <button className="ghost" disabled={disabled || !myTurn} onClick={() => send('hint', {}, reply => setSelected(reply.ids))}>Hint</button>
        <button className="ghost" disabled={!selected.length} onClick={clear}>Clear</button>
        <button className="ghost" disabled={disabled || !myTurn || !game.lastPlay} onClick={() => send('pass', {}, clear)}>Pass</button>
        <button className="primary" disabled={disabled || !myTurn || !selected.length}
          onClick={() => send('playCards', { ids: selected }, clear)}>Play{selected.length ? ` (${selected.length})` : ''}</button>
      </div>
    </section>
    {result && <div className="results"><section className="paper">
      <small>{over ? 'Match complete' : `Hand ${game.handNumber} complete`}</small>
      <h2>{result.winnerTeam === team ? 'Your team wins!' : 'Rivals win'}</h2>
      <p>{result.winType} finish · {result.promotion ? `+${result.promotion} levels` : 'Ace level'}</p>
      <p>Your team: {rank(game.level[team])} · Rivals: {rank(game.level[1 - team])}</p>
      {room.hostId === myId ? <button className="primary wide" disabled={disabled} onClick={() => send(over ? 'rematch' : 'nextHand')}>
        {over ? 'Play again' : 'Next hand'}
      </button> : <p>Waiting for the host…</p>}
    </section></div>}
  </main>;
}

import { useState } from 'react';
import fan from '../fan.svg';

function Welcome({ children }) {
  return <main className="welcome">
    <div className="hero">
      <img src={fan} alt="" />
      <h1>Guandan <span lang="zh">掼蛋</span></h1>
      <p>4 players <i /> 2 teams <i /> 108 cards</p>
    </div>
    <section className="paper panel">{children}</section>
  </main>;
}

export function Lobby({ onEnter, code, disabled }) {
  const [name, setName] = useState('');
  const [roomId, setRoomId] = useState(code);
  const [join, setJoin] = useState(!!code);
  return <Welcome>
    <div className="ornament" aria-hidden="true">♠ <span>♥</span> ♣ <span>♦</span></div>
    <h2>Take a seat</h2>
    <div className="tabs">
      <button aria-pressed={!join} onClick={() => setJoin(false)}>Create room</button>
      <button aria-pressed={join} onClick={() => setJoin(true)}>Join room</button>
    </div>
    <form onSubmit={event => {
      event.preventDefault();
      onEnter(name.trim(), join ? roomId : null);
    }}>
      <label>Your name<input placeholder="Enter a display name" autoComplete="nickname" value={name}
        required maxLength={20} onChange={event => setName(event.target.value)} /></label>
      {join && <label>Room code<input className="code" required maxLength={6} pattern="[A-Z0-9]{6}"
        placeholder="6-character code" value={roomId} autoComplete="off"
        onChange={event => setRoomId(event.target.value.trim().toUpperCase())} /></label>}
      <button className="primary wide" disabled={disabled || !name.trim() || (join && roomId.length !== 6)}>
        {join ? 'Join game' : 'Create room'} <span aria-hidden="true">→</span>
      </button>
    </form>
    {!join && <>
      <div className="divider">or</div>
      <button className="secondary wide" disabled={disabled} onClick={() => onEnter(name.trim() || 'Guest', null, true)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <rect x="3" y="7" width="18" height="14" rx="4"/><path d="M12 7V3m-2 0h4M8 12v3m8-3v3M1 12v4m22-4v4" />
        </svg> Practice with bots
      </button>
    </>}
  </Welcome>;
}

export function WaitingRoom({ room, send, disabled }) {
  const { players, hostId, myId, id } = room;
  const [copy, setCopy] = useState('');
  const open = 4 - players.length;
  const disconnected = players.some(p => !p.connected);
  const me = players.find(p => p.id === myId);
  async function invite() {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopy('Copied!');
    } catch {
      setCopy('manual');
    }
  }
  return <Welcome>
    <h2>Your table</h2>
    <div className="invite">
      <div><small>Room code</small><strong>{id}</strong></div>
      <button className="secondary" onClick={invite}>{copy === 'Copied!' ? copy : 'Copy invite link'}</button>
    </div>
    {copy === 'manual' && <input readOnly aria-label="Invite link" value={location.href} onFocus={e => e.target.select()} />}
    <div className="seats">
      {[0, 2, 1, 3].map(seat => {
        const p = players.find(member => member.seat === seat);
        return <div key={seat} className={`seat team${seat % 2}`}>
          <span className="seat-number">{seat + 1}</span>
          {p ? <><b>{p.name}</b>{p.id === myId && ' (you)'}
            <small>{!p.connected ? 'Reconnecting…' : p.id === hostId ? 'Host' : ''}</small></> :
            <button disabled={disabled} onClick={() => send('changeSeat', { seat })}>Move here</button>}
          <span>{seat % 2 === me.seat % 2 ? 'Your team' : 'Rivals'}</span>
        </div>;
      })}
    </div>
    {disconnected ? <p>Holding a seat for up to 45 seconds…</p> : hostId === myId ?
      <button className="primary wide" disabled={disabled} onClick={() => send(open ? 'startWithBots' : 'startGame')}>
        {open ? `Start with ${open} bot${open === 1 ? '' : 's'}` : 'Start game'}
      </button> : <p>Waiting for the host to start…</p>}
  </Welcome>;
}

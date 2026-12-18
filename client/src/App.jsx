import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Lobby, WaitingRoom } from './components/Lobby';
import { GameTable } from './components/GameTable';
import './App.css';

const inviteCode = () => new URLSearchParams(location.search).get('room')?.toUpperCase() || '';
const seatKey = code => `guandan:seat:${code}`;

function Rules() {
  const dialog = useRef(null);
  return <>
    <button className="rules ghost" onClick={() => dialog.current.showModal()}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" />
      </svg> How to play
    </button>
    <dialog ref={dialog} className="paper" aria-labelledby="rules-title">
      <form method="dialog"><button className="close" aria-label="Close rules">×</button></form>
      <h2 id="rules-title">How to play</h2>
      <p>Two decks, four players, 27 cards each. Your partner sits opposite. Get rid of your cards first, then help your partner finish.</p>
      <h3>Lead or follow</h3>
      <p>Lead with a combination. The next player must beat it with the same type, play a bomb, or pass. When everyone else passes, the last player to play leads again. If they’re out, their partner leads.</p>
      <h3>Combinations</h3>
      <p>Single, pair, triple, full house (3 + 2), straight (5 in a row), tube (3 consecutive pairs), or plate (2 consecutive triples). Aces can be high or low in runs.</p>
      <h3>Level & wilds</h3>
      <p>Red joker beats black joker, then the current level, then A down to 2. Runs use natural order. The two hearts of the current level can stand for any non-joker.</p>
      <h3>Bombs, low to high</h3>
      <p>Four of a kind, five of a kind, straight flush, six through ten of a kind, then all four jokers.</p>
      <h3>Winning</h3>
      <p>First out wins the hand for their team. Partner finishes second, third or fourth? Advance 4, 2 or 1 levels respectively. Win 1–2 or 1–3 on your team’s Ace level to win the match.</p>
    </dialog>
  </>;
}

export default function App() {
  const socket = useRef(null);
  const [room, setRoom] = useState(null);
  const [online, setOnline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const leaveDialog = useRef(null);

  useEffect(() => {
    const connection = io({ autoConnect: false });
    socket.current = connection;
    connection.on('roomUpdate', setRoom);
    connection.on('connect', () => {
      const roomId = inviteCode();
      const token = sessionStorage.getItem(seatKey(roomId));
      if (!token) return setOnline(true);
      connection.emit('resumeRoom', { roomId, token }, reply => {
        if (reply.error) {
          sessionStorage.removeItem(seatKey(roomId));
          setRoom(null);
          setError(reply.error);
        }
        setOnline(true);
      });
    });
    connection.on('disconnect', reason => {
      setOnline(false);
      setBusy(false);
      if (reason === 'io server disconnect') {
        setError('This seat is active in another tab. Reload to reconnect here.');
      }
    });
    connection.connect();
    return () => { connection.off(); connection.disconnect(); };
  }, []);

  function send(event, data = {}, onSuccess) {
    const connection = socket.current;
    if (!connection.connected || !online || busy) return;
    setBusy(true);
    setError('');
    connection.timeout(8000).emit(event, data, (timeout, reply) => {
      setBusy(false);
      if (timeout) {
        if (connection.connected) connection.disconnect().connect();
        return;
      }
      if (reply.error) return setError(reply.error);
      onSuccess?.(reply);
    });
  }

  function enter(name, code, practice) {
    send(code ? 'joinRoom' : 'createRoom', { name, roomId: code }, ({ roomId, token }) => {
      sessionStorage.setItem(seatKey(roomId), token);
      history.replaceState(null, '', `?room=${roomId}`);
      if (practice) send('startWithBots');
    });
  }

  function leave() {
    send('leaveRoom', {}, () => {
      sessionStorage.removeItem(seatKey(room.id));
      history.replaceState(null, '', location.pathname);
      setRoom(null);
      leaveDialog.current.close();
    });
  }

  const disabled = busy || !online;
  return <div className={room?.game ? 'app playing' : 'app'}>
    <header className="topbar">
      <div className="brand"><span className="mark" aria-hidden="true">♠</span> Guandan</div>
      <div className="nav">
        {!room && <span className={`status ${online ? 'online' : ''}`}>{online ? 'Online' : 'Connecting…'}</span>}
        <Rules />
        {room && <button className="ghost" disabled={disabled} onClick={() => room.game ? leaveDialog.current.showModal() : leave()}>Leave</button>}
      </div>
    </header>
    {(error || (room && !online)) && <div role="alert" className="notice">
      {error || 'Reconnecting… Your seat is held for 45 seconds.'}
      {error && <button aria-label="Dismiss" onClick={() => setError('')}>×</button>}
    </div>}
    {!room ? <Lobby onEnter={enter} code={inviteCode()} disabled={disabled} /> :
      room.game ? <GameTable key={`${room.game.handNumber}-${room.game.phase}`} room={room} send={send} disabled={disabled} /> :
        <WaitingRoom room={room} send={send} disabled={disabled} />}
    <dialog className="paper" ref={leaveDialog} aria-labelledby="leave-title">
      <h2 id="leave-title">Leave the table?</h2>
      <p>A bot will take your seat. You won’t be able to rejoin this match.</p>
      <div className="actions"><button className="secondary" onClick={() => leaveDialog.current.close()}>Stay</button>
        <button className="primary" onClick={leave} disabled={disabled}>Leave game</button></div>
    </dialog>
  </div>;
}

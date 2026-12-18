const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createRequire } = require('node:module');
const { io } = createRequire(require.resolve('../client/package.json'))('socket.io-client');
const server = require('./index');

// Use real clients so serialization, private hands and reconnects cross the wire.
test('four seats, host transfer, private hands, recovery and bot takeover', { timeout: 7000 }, async t => {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = `http://127.0.0.1:${server.address().port}`;
    const clients = [];
    async function connect() {
        const socket = io(url, { transports: ['websocket'], reconnection: false });
        clients.push(socket);
        socket.on('roomUpdate', room => { socket.room = room; });
        await once(socket, 'connect');
        return socket;
    }
    t.after(async () => {
        for (const socket of clients) {
            if (!socket.connected) continue;
            await socket.emitWithAck('leaveRoom', {});
            socket.disconnect();
        }
        server.close();
    });
    function update(socket, predicate) {
        return new Promise(resolve => {
            function receive(state) {
                if (!predicate(state)) return;
                socket.off('roomUpdate', receive);
                resolve(state);
            }
            socket.on('roomUpdate', receive);
        });
    }
    const host = await connect();
    const { roomId, token } = await host.emitWithAck('createRoom', { name: 'Alice' });
    const bob = await connect();
    await bob.emitWithAck('joinRoom', { roomId: roomId.toLowerCase(), name: 'Bob' });
    await bob.emitWithAck('changeSeat', { seat: 2 });
    assert.equal(bob.room.players.find(p => p.id === bob.room.myId).seat, 2);
    assert.ok((await bob.emitWithAck('startWithBots', {})).error);
    for (const name of ['Chen', 'Dina']) {
        const client = await connect();
        await client.emitWithAck('joinRoom', { name, roomId });
    }
    const extra = await connect();
    assert.ok((await extra.emitWithAck('joinRoom', { roomId, name: 'Eve' })).error);
    const dealt = clients.slice(1, 4).map(c => update(c, state => state.game));
    await host.emitWithAck('startGame', {});
    await Promise.all(dealt);
    const seen = new Set();
    for (const client of clients.slice(0, 4)) {
        const { hand, players, game } = client.room;
        assert.equal(hand.length, 27);
        assert.equal(game.currentTurn, host.room.myId);
        for (const card of hand) seen.add(card.id);
        assert.ok(players.every(p => !p.cards && !p.token && !p.socket));
        assert.equal(game.players, undefined);
    }
    assert.equal(seen.size, 108);
    assert.ok((await bob.emitWithAck('pass', {})).error);
    const id = host.room.hand[0].id;
    assert.ok((await host.emitWithAck('playCards', { ids: [id, id] })).error);
    assert.ok((await host.emitWithAck('playCards', { ids: [bob.room.hand[0].id] })).error);
    const dropped = update(bob, state => !state.players[0].connected);
    host.disconnect();
    await dropped;
    assert.ok(bob.room.players.some(p => p.connected && p.id === bob.room.hostId));
    assert.ok((await extra.emitWithAck('resumeRoom', { roomId, token: host.room.myId })).error);
    await extra.emitWithAck('resumeRoom', { roomId, token });
    assert.deepEqual(extra.room.hand, host.room.hand);
    assert.equal(extra.room.myId, host.room.myId);
    await extra.emitWithAck('playCards', { ids: [id] });
    assert.equal(extra.room.hand.length, 26);
    assert.deepEqual(extra.room.game.lastPlay.cards, [host.room.hand[0]]);
    const next = clients.find(c => c.room.myId === extra.room.game.currentTurn);
    const botMove = update(extra, state => state.game.currentTurn !== next.room.myId);
    await next.emitWithAck('leaveRoom', {});
    const after = await botMove;
    assert.ok(after.players.find(p => p.id === next.room.myId).isBot);
    assert.equal(after.game.currentTurn, bob.room.myId);
});

const express = require('express');
const http = require('node:http');
const path = require('node:path');
const { randomInt, randomUUID } = require('node:crypto');
const { Server } = require('socket.io');
const { deal, play, pass } = require('./game');
const { botNames, suggest } = require('./botAgent');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const rooms = new Map();
const seats = [0, 1, 2, 3];
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function createRoom() {
    let id;
    do {
        id = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
    } while (rooms.has(id));
    const room = { id, players: [], game: null };
    rooms.set(id, room);
    return room;
}

function roomInfo(room) {
    return {
        id: room.id,
        hostId: room.hostId,
        status: room.game ? 'playing' : 'waiting',
        players: room.players.map(p => ({
            id: p.id, seat: p.seat, name: p.name, isBot: p.isBot,
            connected: !!p.socket || p.isBot, cardCount: p.cards?.length,
        })),
    };
}

function publish(room) {
    const info = roomInfo(room);
    // Only the seat owner gets its hand. Never serialize the roster's private fields.
    if (room.game) {
        const { players, ...game } = room.game;
        info.game = game;
    }
    for (const player of room.players) {
        player.socket?.emit('roomUpdate', { ...info, hand: player.cards, myId: player.id });
    }

    const game = room.game;
    if (game?.phase !== 'playing' || room.botTimer || !room.hostId) return;
    const current = room.players.find(p => p.id === game.currentTurn);
    if (!current.isBot) return;
    room.botTimer = setTimeout(() => {
        room.botTimer = null;
        const ids = suggest(current.cards, game.lastPlay, game.atkLevel);
        const partner = room.players[(current.seat + 2) % 4];
        const supportPartner = game.lastPlay?.playerId === partner.id && ids?.length !== current.cards.length;
        if (ids && !supportPartner) play(game, current, ids);
        else pass(game, current);
        publish(room);
    }, 900);
}

function release(room, player) {
    if (room.game) {
        player.isBot = true;
        player.name = botNames[player.seat];
        delete player.token;
    } else {
        room.players.splice(room.players.indexOf(player), 1);
    }
    if (!room.players.some(p => !p.isBot)) {
        clearTimeout(room.botTimer);
        rooms.delete(room.id);
    } else {
        publish(room);
    }
}

io.on('connection', socket => {
    let room, player;

    function attach(target, member) {
        room = target;
        player = member;
        clearTimeout(player.expiry);
        player.socket = socket;
        room.hostId ??= player.id;
        publish(room);
        return { roomId: room.id, token: player.token };
    }

    function detach(leave) {
        if (!player) return;
        player.socket = null;
        if (room.hostId === player.id) room.hostId = room.players.find(p => p.socket)?.id;
        if (leave) release(room, player);
        else {
            player.expiry = setTimeout(release, 45_000, room, player).unref();
            publish(room);
        }
        room = player = null;
    }

    function enter({ name, roomId }, create) {
        if (player) return { error: 'Leave your current room first.' };
        if (typeof name !== 'string' || !name.trim() || name.trim().length > 20) {
            return { error: 'Enter a name of up to 20 characters.' };
        }
        const target = create ? createRoom() : rooms.get(typeof roomId === 'string' && roomId.trim().toUpperCase());
        if (!target) return { error: 'Room not found. Check the code and try again.' };
        if (target.game) return { error: 'That game is already in progress.' };
        const seat = seats.find(s => !target.players.some(p => p.seat === s));
        if (seat === undefined) return { error: 'That room is full.' };
        const member = { id: randomUUID(), token: randomUUID(), name: name.trim(), seat, isBot: false };
        target.players.push(member);
        return attach(target, member);
    }

    function start(fill) {
        if (room.game) return { error: 'Game already started.' };
        if (!fill && room.players.length !== 4) return { error: 'Wait for four players or add bots.' };
        if (room.players.some(p => !p.socket)) return { error: 'Wait for disconnected players to return.' };
        for (const seat of seats) {
            if (!room.players.some(p => p.seat === seat)) {
                room.players.push({ id: randomUUID(), name: botNames[seat], seat, isBot: true });
            }
        }
        room.players.sort((a, b) => a.seat - b.seat);
        room.game = deal(room.players);
    }

    function action(event, data) {
        if (event === 'createRoom' || event === 'joinRoom') return enter(data, event === 'createRoom');
        if (event === 'resumeRoom') {
            const target = rooms.get(data.roomId);
            const member = target?.players.find(p => !p.isBot && p.token === data.token);
            if (player || !member) return { error: 'Your seat has expired. Join a room to play again.' };
            // A reload can arrive before the old connection times out.
            member.socket?.disconnect(true);
            return attach(target, member);
        }
        if (!player) return { error: 'Join a room first.' };
        if (event === 'leaveRoom') return detach(true);
        if (event === 'changeSeat') {
            if (room.game || !seats.includes(data.seat) || room.players.some(p => p.seat === data.seat)) {
                return { error: 'That seat is unavailable.' };
            }
            player.seat = data.seat;
            return;
        }
        const game = room.game;
        if (['startGame', 'startWithBots', 'nextHand', 'rematch'].includes(event)) {
            if (room.hostId !== player.id) return { error: 'Only the host can deal.' };
            if (event === 'startGame' || event === 'startWithBots') return start(event === 'startWithBots');
            if (event === 'nextHand' && game?.phase === 'handEnd') room.game = deal(room.players, game);
            else if (event === 'rematch' && game?.phase === 'gameEnd') room.game = deal(room.players);
            else return { error: 'Finish this hand first.' };
            return;
        }
        if (game?.phase !== 'playing' || game.currentTurn !== player.id) return { error: 'Not your turn.' };
        if (event === 'hint') {
            const ids = suggest(player.cards, game.lastPlay, game.atkLevel);
            return ids ? { ids } : { error: 'No higher play found. Try passing.' };
        }
        const error = event === 'pass' ? pass(game, player) : play(game, player, data.ids);
        if (error) return { error };
    }

    for (const event of ['createRoom', 'joinRoom', 'resumeRoom', 'leaveRoom', 'changeSeat',
        'startGame', 'startWithBots', 'nextHand', 'rematch', 'playCards', 'pass', 'hint']) {
        socket.on(event, (data, ack) => {
            const reply = action(event, data ?? {});
            if (!reply && room) publish(room);
            if (typeof ack === 'function') ack(reply || { success: true });
        });
    }
    socket.on('disconnect', () => detach(false));
});

app.get('/rooms/:id', (req, res) => {
    const room = rooms.get(req.params.id);
    if (!room) return res.status(404).json({ error: 'Not found' });
    res.json(roomInfo(room));
});
app.use(express.static(path.join(__dirname, '../client/dist')));

if (require.main === module) {
    const port = process.env.PORT || 3001;
    server.listen(port, '0.0.0.0', () => console.log(`Guandan listening on port ${port}`));
}
module.exports = server;

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const PORT = process.env.PORT || 3000;
const rooms = new Map();
app.use(express.static(__dirname));
app.get('/health', (_req, res) => res.json({ ok: true, game: 'NO MIRES ATRÁS' }));
function makeCode(){ let s=''; const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; for(let i=0;i<6;i++) s+=chars[Math.floor(Math.random()*chars.length)]; return s; }
function publicRoom(room){ return { code: room.code, hostId: room.hostId, started: room.started, players: [...room.players.values()].map(p=>({id:p.id,name:p.name,role:p.role})) }; }
function emitRoom(room){ io.to(room.code).emit('room:update', publicRoom(room)); }
function leaveRoom(socket){ const code=socket.data.roomCode; if(!code) return; const room=rooms.get(code); socket.leave(code); socket.data.roomCode=null; if(!room) return; room.players.delete(socket.id); if(room.players.size===0){rooms.delete(code);return;} if(room.hostId===socket.id) room.hostId=room.players.keys().next().value; emitRoom(room); }
io.on('connection', socket=>{
 socket.on('room:create', ({name}={})=>{ leaveRoom(socket); let code; do{code=makeCode()}while(rooms.has(code)); const room={code,hostId:socket.id,started:false,players:new Map()}; room.players.set(socket.id,{id:socket.id,name:String(name||'Jugador').slice(0,18),role:'Superviviente'}); rooms.set(code,room); socket.join(code); socket.data.roomCode=code; socket.emit('room:joined',publicRoom(room)); emitRoom(room); });
 socket.on('room:join', ({code,name}={})=>{ const key=String(code||'').trim().toUpperCase(); const room=rooms.get(key); if(!room)return socket.emit('game:error','No existe esa sala.'); if(room.started)return socket.emit('game:error','La partida ya comenzó.'); if(room.players.size>=5)return socket.emit('game:error','La sala está completa (5 jugadores).'); leaveRoom(socket); room.players.set(socket.id,{id:socket.id,name:String(name||'Jugador').slice(0,18),role:'Superviviente'}); socket.join(key); socket.data.roomCode=key; socket.emit('room:joined',publicRoom(room)); emitRoom(room); });
 socket.on('player:role', role=>{const room=rooms.get(socket.data.roomCode);if(!room||room.started)return;const p=room.players.get(socket.id);if(!p)return;if(role!=='Superviviente'&&role!=='Observador')return;if(role==='Observador'&&[...room.players.values()].some(x=>x.role==='Observador'))return socket.emit('game:error','Ya hay un Observador en esta sala.');if(role==='Superviviente'&&p.role==='Observador')p.role=role;else if(role==='Observador')p.role=role;emitRoom(room);});
 socket.on('game:start',()=>{const room=rooms.get(socket.data.roomCode);if(!room||room.hostId!==socket.id)return socket.emit('game:error','Solo el anfitrión puede iniciar.');if(room.players.size<2)return socket.emit('game:error','Se necesitan al menos 2 jugadores.');if(![...room.players.values()].some(p=>p.role==='Observador')){const first=[...room.players.values()][0];first.role='Observador';}room.started=true;io.to(room.code).emit('game:started',publicRoom(room));emitRoom(room);});
 socket.on('player:state',state=>{const room=rooms.get(socket.data.roomCode);if(!room||!room.started)return;socket.to(room.code).emit('player:state',{id:socket.id,x:Number(state?.x)||0,y:Number(state?.y)||0,rotation:Number(state?.rotation)||0});});
 socket.on('disconnect',()=>leaveRoom(socket));
});
server.listen(PORT,()=>console.log(`NO MIRES ATRÁS server listening on ${PORT}`));

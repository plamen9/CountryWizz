// js/multiplayer/api.js — Fetch helpers + token storage for multiplayer

const API_BASE = window.COUNTRYWIZZ_API_BASE || '/api';

let _playerToken = null;
let _playerId = null;
let _hostToken = null;
let _roomCode = null;

export function getPlayerToken() { return _playerToken; }
export function getPlayerId() { return _playerId; }
export function getHostToken() { return _hostToken; }
export function getRoomCode() { return _roomCode; }
export function isHost() { return !!_hostToken; }

export function clearSession() {
    _playerToken = null;
    _playerId = null;
    _hostToken = null;
    _roomCode = null;
}

function authHeaders(tokenOverride) {
    const token = tokenOverride || _hostToken || _playerToken;
    return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
}

async function request(method, path, body, tokenOverride) {
    const url = `${API_BASE}${path}`;
    const opts = { method, headers: authHeaders(tokenOverride) };
    if (body !== undefined) opts.body = JSON.stringify(body);
    const res = await fetch(url, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
}

/**
 * POST /api/rooms — Host creates a room.
 */
export async function createRoom(name, questionCount, questions) {
    const data = await request('POST', '/rooms', { name, questionCount, questions });
    _roomCode = data.roomCode;
    _hostToken = data.hostToken;
    _playerId = data.playerId;
    _playerToken = data.playerToken;
    return data;
}

/**
 * POST /api/rooms/:code/join — Guest joins a room.
 */
export async function joinRoom(name, code) {
    const upperCode = code.toUpperCase();
    const data = await request('POST', `/rooms/${upperCode}/join`, { name });
    _roomCode = upperCode;
    _playerId = data.playerId;
    _playerToken = data.playerToken;
    _hostToken = null; // guest is not host
    return data;
}

/**
 * POST /api/rooms/:code/start — Host starts the game.
 */
export async function startGame(code) {
    return request('POST', `/rooms/${code || _roomCode}/start`, {});
}

/**
 * POST /api/rooms/:code/answer — Submit an answer.
 * Always uses playerToken (not hostToken) since the answer handler identifies players by token.
 */
export async function submitAnswer(code, questionId, selectedOption) {
    return request('POST', `/rooms/${code || _roomCode}/answer`, { questionId, selectedOption }, _playerToken);
}

/**
 * GET /api/rooms/:code/state — Poll current state.
 */
export async function pollState(code) {
    return request('GET', `/rooms/${code || _roomCode}/state`);
}

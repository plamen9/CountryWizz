// js/multiplayer/state.js — Client-side multiplayer state + polling

import { pollState, getPlayerId, getRoomCode, isHost } from './api.js';

/* ------------------------------------------------------------------ */
/*  State object                                                       */
/* ------------------------------------------------------------------ */

const mpState = {
    mode: null,           // 'host' | 'guest' | null
    roomCode: null,
    playerId: null,
    playerToken: null,
    isHost: false,
    status: 'lobby',      // 'lobby' | 'in_progress' | 'complete'
    players: [],           // [{id, name, isHost, score, answeredCount, finished, finishedAt}]
    questions: [],         // server questions with revealed flag
    currentQuestionIndex: 0,
    timer: { startTime: null, serverNow: null },
    leader: null,          // {id, finishAt} | null
    liveBonus: 0,
    finalBonus: 0,
    winner: null,          // {id, name, tie?} | null
    config: { questionCount: 0 },
};

export function getState() {
    return mpState;
}

export function setState(partial) {
    Object.assign(mpState, partial);
}

export function resetState() {
    mpState.mode = null;
    mpState.roomCode = null;
    mpState.playerId = null;
    mpState.playerToken = null;
    mpState.isHost = false;
    mpState.status = 'lobby';
    mpState.players = [];
    mpState.questions = [];
    mpState.currentQuestionIndex = 0;
    mpState.timer = { startTime: null, serverNow: null };
    mpState.leader = null;
    mpState.liveBonus = 0;
    mpState.finalBonus = 0;
    mpState.winner = null;
    mpState.config = { questionCount: 0 };
    mpState._leaderEmitted = false;
}

/* ------------------------------------------------------------------ */
/*  Custom events                                                      */
/* ------------------------------------------------------------------ */

function emit(name, detail) {
    document.dispatchEvent(new CustomEvent(name, { detail }));
}

/* ------------------------------------------------------------------ */
/*  Polling                                                            */
/* ------------------------------------------------------------------ */

let pollInterval = null;

export function startPolling(intervalMs = 1000) {
    stopPolling();
    poll(); // immediate first poll
    pollInterval = setInterval(poll, intervalMs);
}

export function stopPolling() {
    if (pollInterval !== null) {
        clearInterval(pollInterval);
        pollInterval = null;
    }
}

async function poll() {
    const code = getRoomCode();
    if (!code) return;

    try {
        const data = await pollState(code);

        const prevStatus = mpState.status;
        const prevRevealedCount = mpState.questions.filter((q) => q.revealed).length;
        const prevLiveBonus = mpState.liveBonus;

        // Update state
        mpState.roomCode = data.roomCode;
        mpState.playerId = getPlayerId();
        mpState.isHost = isHost();
        mpState.status = data.status;
        mpState.players = data.players;
        mpState.questions = data.questions;
        mpState.timer = data.timer;
        mpState.leader = data.leader;
        mpState.liveBonus = data.liveBonus;
        mpState.finalBonus = data.finalBonus;
        mpState.winner = data.winner;
        mpState.config = data.config;

        // Emit events based on diffs
        emit('room-updated', mpState);

        // Status transitions
        if (prevStatus === 'lobby' && data.status === 'in_progress') {
            emit('game-started', mpState);
        }

        // New question revealed
        const newRevealedCount = data.questions.filter((q) => q.revealed).length;
        if (newRevealedCount > prevRevealedCount) {
            emit('question-revealed', mpState);
        }

        // Leader finished (gap timer should start) — emit only once
        if (data.leader && data.status === 'in_progress' && !mpState._leaderEmitted) {
            mpState._leaderEmitted = true;
            emit('leader-finished', mpState);
        }

        // Bonus tick
        if (data.liveBonus > prevLiveBonus) {
            emit('bonus-tick', { bonus: data.liveBonus });
        }

        // Game complete
        if (data.status === 'complete' && prevStatus !== 'complete') {
            emit('game-complete', mpState);
            stopPolling();
        }
    } catch (err) {
        console.error('[CountryWizz MP] Poll error:', err);
    }
}

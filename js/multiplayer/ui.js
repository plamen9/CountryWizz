// js/multiplayer/ui.js — Main multiplayer UI orchestrator

import { createRoom, joinRoom, startGame, submitAnswer, clearSession, getPlayerId } from './api.js';
import { getState, setState, resetState, startPolling, stopPolling } from './state.js';
import { renderLobby, renderScoreboard, renderQuestion, renderReveal, renderProgressDots, showWaitingOverlay, hideWaitingOverlay } from './renderer.js';
import { startStopwatch, stopStopwatch, startGapTimer, stopGapTimer } from './timer.js';
import { showWinnerPopup, animateBonusFloat } from './fireworks.js';
import { buildMultiplayerPayload } from '../question-bank.js';

/* ------------------------------------------------------------------ */
/*  DOM references                                                     */
/* ------------------------------------------------------------------ */

const $ = (id) => document.getElementById(id);

/* ------------------------------------------------------------------ */
/*  Public init — called once from app.js after data is loaded         */
/* ------------------------------------------------------------------ */

let countryDataset = [];

export function initMultiplayer(dataset) {
    countryDataset = dataset;
    wireEvents();
}

/* ------------------------------------------------------------------ */
/*  Section visibility                                                 */
/* ------------------------------------------------------------------ */

function showSection(id) {
    ['landing-chooser', 'sp-game', 'mp-lobby', 'mp-game'].forEach((s) => {
        const el = $(s);
        if (el) el.classList.toggle('hidden', s !== id);
    });
    // Hide SP header controls unless in single-player mode
    const spHeader = $('sp-header-controls');
    if (spHeader) spHeader.classList.toggle('hidden', id !== 'sp-game');
}

export function showLanding() {
    showSection('landing-chooser');
}

export function showSinglePlayer() {
    showSection('sp-game');
}

/* ------------------------------------------------------------------ */
/*  Event wiring                                                       */
/* ------------------------------------------------------------------ */

function wireEvents() {
    // Landing chooser
    const mpBtn = $('btn-multiplayer');
    if (mpBtn) mpBtn.addEventListener('click', () => showSection('mp-lobby'));

    // Back to landing from lobby
    const backBtn = $('mp-back-btn');
    if (backBtn) backBtn.addEventListener('click', () => {
        stopPolling();
        clearSession();
        resetState();
        showSection('landing-chooser');
    });

    // Create room form
    const createForm = $('mp-create-form');
    if (createForm) createForm.addEventListener('submit', handleCreate);

    // Join room form
    const joinForm = $('mp-join-form');
    if (joinForm) joinForm.addEventListener('submit', handleJoin);

    // Start button
    const startBtn = $('mp-start-btn');
    if (startBtn) startBtn.addEventListener('click', handleStart);

    // Next question button
    const nextBtn = $('mp-next-btn');
    if (nextBtn) nextBtn.addEventListener('click', handleNext);

    // State events
    document.addEventListener('room-updated', onRoomUpdated);
    document.addEventListener('game-started', onGameStarted);
    document.addEventListener('question-revealed', onQuestionRevealed);
    document.addEventListener('leader-finished', onLeaderFinished);
    document.addEventListener('bonus-tick', onBonusTick);
    document.addEventListener('game-complete', onGameComplete);
}

/* ------------------------------------------------------------------ */
/*  Create / Join / Start handlers                                     */
/* ------------------------------------------------------------------ */

async function handleCreate(e) {
    e.preventDefault();
    const name = $('mp-create-name')?.value.trim();
    const questionCount = parseInt($('mp-question-count')?.value || '10', 10);
    if (!name) return alert('Please enter your name.');

    const statusEl = $('mp-lobby-status');
    if (statusEl) statusEl.textContent = 'Creating room…';

    try {
        const questions = buildMultiplayerPayload(countryDataset, questionCount);
        const data = await createRoom(name, questionCount, questions);

        setState({
            mode: 'host',
            roomCode: data.roomCode,
            playerId: data.playerId,
            isHost: true,
            questions: data.questions,
            config: { questionCount: data.questionCount },
            status: 'lobby',
            players: [{ id: data.playerId, name, isHost: true, score: 0, answeredCount: 0, finished: false }],
        });

        showLobbyWaiting();
        startPolling();
    } catch (err) {
        if (statusEl) statusEl.textContent = `Error: ${err.message}`;
    }
}

async function handleJoin(e) {
    e.preventDefault();
    const name = $('mp-join-name')?.value.trim();
    const code = $('mp-join-code')?.value.trim();
    if (!name) return alert('Please enter your name.');
    if (!code) return alert('Please enter a room code.');

    const statusEl = $('mp-lobby-status');
    if (statusEl) statusEl.textContent = 'Joining room…';

    try {
        const data = await joinRoom(name, code);

        setState({
            mode: 'guest',
            roomCode: code.toUpperCase(),
            playerId: data.playerId,
            isHost: false,
            questions: data.questions,
            config: { questionCount: data.questionCount },
            status: data.status,
            players: data.players.map((p) => ({ ...p, score: 0, answeredCount: 0, finished: false })),
        });

        showLobbyWaiting();
        startPolling();
    } catch (err) {
        if (statusEl) statusEl.textContent = `Error: ${err.message}`;
    }
}

async function handleStart() {
    const startBtn = $('mp-start-btn');
    if (startBtn) startBtn.disabled = true;

    try {
        await startGame();
    } catch (err) {
        alert(`Failed to start: ${err.message}`);
        if (startBtn) startBtn.disabled = false;
    }
}

/* ------------------------------------------------------------------ */
/*  Lobby rendering                                                    */
/* ------------------------------------------------------------------ */

function showLobbyWaiting() {
    // Hide forms, show waiting area
    const formsEl = $('mp-lobby-forms');
    const waitingEl = $('mp-lobby-waiting');
    if (formsEl) formsEl.classList.add('hidden');
    if (waitingEl) waitingEl.classList.remove('hidden');

    renderLobby(getState());
}

/* ------------------------------------------------------------------ */
/*  Event handlers                                                     */
/* ------------------------------------------------------------------ */

function onRoomUpdated(e) {
    const state = e.detail;

    if (state.status === 'lobby') {
        renderLobby(state);
    } else if (state.status === 'in_progress') {
        renderScoreboard(state);
        renderProgressDots(state);
    }
}

function onGameStarted(e) {
    const state = e.detail;
    showSection('mp-game');
    state.currentQuestionIndex = 0;
    setState({ currentQuestionIndex: 0 });

    // Start stopwatch
    const swEl = $('mp-stopwatch');
    if (swEl && state.timer.startTime) {
        startStopwatch(swEl, state.timer.startTime, state.timer.serverNow);
    }

    renderScoreboard(state);
    renderProgressDots(state);
    showCurrentQuestion(state);
}

function onQuestionRevealed(e) {
    const state = e.detail;
    const question = state.questions[state.currentQuestionIndex];
    if (question && question.revealed) {
        hideWaitingOverlay();
        renderReveal(question, state);

        // Show next button
        const nextBtn = $('mp-next-btn');
        if (nextBtn) nextBtn.classList.remove('hidden');
    }
}

function onLeaderFinished(e) {
    const state = e.detail;
    if (!state.leader || state.status === 'complete') return;

    const gapEl = $('mp-gap-timer');
    if (gapEl) {
        gapEl.classList.remove('hidden');
        startGapTimer(gapEl, state.leader.finishAt, state.timer.serverNow, (bonusCount) => {
            const chipEl = $('mp-bonus-chip');
            if (chipEl) animateBonusFloat(chipEl);
        });
    }
}

function onBonusTick(e) {
    const chipEl = $('mp-bonus-chip');
    if (chipEl) animateBonusFloat(chipEl);
}

function onGameComplete(e) {
    const state = e.detail;
    stopStopwatch();
    stopGapTimer();

    renderScoreboard(state);

    const players = state.players.map((p) => ({ name: p.name, score: p.score }));
    const leaderPlayer = state.leader ? state.players.find((p) => p.id === state.leader.id) : null;

    showWinnerPopup({
        winnerName: state.winner?.name || null,
        isTie: state.winner?.tie || false,
        players,
        finalBonus: state.finalBonus,
        leaderName: leaderPlayer?.name || null,
        onClose: () => {
            stopPolling();
            clearSession();
            resetState();
            showSection('landing-chooser');
        },
    });
}

/* ------------------------------------------------------------------ */
/*  In-game question flow                                              */
/* ------------------------------------------------------------------ */

function showCurrentQuestion(state) {
    const question = state.questions[state.currentQuestionIndex];
    if (!question) return;

    hideWaitingOverlay();
    const nextBtn = $('mp-next-btn');
    if (nextBtn) nextBtn.classList.add('hidden');
    const revealBanner = $('mp-reveal-banner');
    if (revealBanner) {
        revealBanner.classList.add('hidden');
        revealBanner.innerHTML = '';
    }

    if (question.revealed) {
        // Already revealed — show it with answers
        renderQuestion(question, state, null);
        renderReveal(question, state);
        if (nextBtn) nextBtn.classList.remove('hidden');
    } else {
        renderQuestion(question, state, handleAnswer);
    }

    renderProgressDots(state);
}

async function handleAnswer(questionId, selectedOption) {
    const state = getState();

    // Disable option buttons immediately
    const container = $('mp-options-container');
    if (container) {
        Array.from(container.children).forEach((btn) => {
            btn.disabled = true;
            if (btn.textContent === selectedOption) {
                btn.classList.add('selected');
            }
        });
    }

    try {
        const result = await submitAnswer(null, questionId, selectedOption);

        // If immediately revealed (both answered), show it
        if (result.revealed) {
            // The next poll will bring the full reveal data — or we can do an immediate poll
            // For snappiness we just wait for the next poll cycle
        } else {
            showWaitingOverlay();
        }
    } catch (err) {
        console.error('[CountryWizz MP] Answer error:', err);
    }
}

function handleNext() {
    const state = getState();
    const nextIndex = state.currentQuestionIndex + 1;

    if (nextIndex >= state.config.questionCount) {
        // All questions done — wait for game-complete event
        return;
    }

    setState({ currentQuestionIndex: nextIndex });
    showCurrentQuestion(getState());
}

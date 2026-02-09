// js/multiplayer/renderer.js — Pure render functions for multiplayer UI

const QUESTION_IMAGE_CLASSES = {
    capital: 'question-image--capital',
    flag: 'question-image--flag',
    airline: 'question-image--airline',
};
const QUESTION_IMAGE_CLASS_LIST = Object.values(QUESTION_IMAGE_CLASSES);

/* ------------------------------------------------------------------ */
/*  Lobby                                                              */
/* ------------------------------------------------------------------ */

export function renderLobby(state) {
    const codeEl = document.getElementById('mp-room-code');
    const slotsEl = document.getElementById('mp-player-slots');
    const startBtn = document.getElementById('mp-start-btn');

    if (codeEl) codeEl.textContent = state.roomCode || '------';

    if (slotsEl) {
        slotsEl.innerHTML = '';
        for (let i = 0; i < 2; i++) {
            const player = state.players[i];
            const slot = document.createElement('div');
            slot.className = player ? 'player-slot player-slot--filled' : 'player-slot player-slot--empty';
            slot.innerHTML = player
                ? `<span class="player-slot__icon">🧑</span>
                   <span class="player-slot__name">${escHtml(player.name)}</span>
                   ${player.isHost ? '<span class="player-slot__badge">Host</span>' : ''}`
                : `<span class="player-slot__icon">⏳</span>
                   <span class="player-slot__name">Waiting for player…</span>`;
            slotsEl.appendChild(slot);
        }
    }

    if (startBtn) {
        startBtn.classList.toggle('hidden', !state.isHost);
        startBtn.disabled = state.players.length < 2;
    }
}

/* ------------------------------------------------------------------ */
/*  Scoreboard (in-game header)                                        */
/* ------------------------------------------------------------------ */

export function renderScoreboard(state) {
    const myId = state.playerId;

    state.players.forEach((p) => {
        const prefix = p.id === myId ? 'mp-my' : 'mp-opp';
        const nameEl = document.getElementById(`${prefix}-name`);
        const scoreEl = document.getElementById(`${prefix}-score`);
        const answeredEl = document.getElementById(`${prefix}-answered`);
        const streakEl = document.getElementById(`${prefix}-streak`);

        if (nameEl) nameEl.textContent = p.name;
        if (scoreEl) scoreEl.textContent = p.score;
        if (answeredEl) answeredEl.textContent = p.answeredCount - p.score;
        if (streakEl) {
            // Calculate streak from answers
            const streak = computeStreak(p, state.questions);
            streakEl.textContent = streak;
        }
    });

    // Live bonus chip
    const bonusChipEl = document.getElementById('mp-bonus-chip');
    if (bonusChipEl) {
        const bonus = state.finalBonus || state.liveBonus || 0;
        if (bonus > 0 && state.leader) {
            const leaderPlayer = state.players.find((p) => p.id === state.leader.id);
            bonusChipEl.textContent = `⚡ +${bonus} speed bonus${leaderPlayer ? ` (${leaderPlayer.name})` : ''}`;
            bonusChipEl.classList.remove('hidden');
        } else {
            bonusChipEl.classList.add('hidden');
        }
    }
}

function computeStreak(player, questions) {
    // We don't have per-player answer details in the player summary.
    // The streak is computed from revealed questions' playerAnswers.
    let streak = 0;
    for (const q of questions) {
        if (!q.revealed || !q.playerAnswers) continue;
        const pa = q.playerAnswers.find((a) => a.playerId === player.id);
        if (pa && pa.isCorrect) {
            streak++;
        } else {
            streak = 0;
        }
    }
    return streak;
}

/* ------------------------------------------------------------------ */
/*  Questions                                                          */
/* ------------------------------------------------------------------ */

export function renderQuestion(question, state, onAnswer) {
    const container = document.getElementById('mp-question-container');
    if (!container) return;

    container.innerHTML = '';

    // Media
    const mediaDiv = document.createElement('div');
    mediaDiv.className = 'question-media';

    const img = document.createElement('img');
    img.id = 'mp-question-image';
    img.alt = question.imageAlt || 'Question image';
    img.className = QUESTION_IMAGE_CLASSES[question.type] || '';

    if (question.image) {
        img.src = question.image;
        if (question.imageFallback && question.imageFallback !== question.image) {
            img.onerror = () => {
                img.onerror = null;
                img.src = question.imageFallback;
            };
        }
    } else {
        img.classList.add('hidden');
    }
    mediaDiv.appendChild(img);

    // Flag overlay for capital questions
    if (question.type === 'capital' && question.flagImage) {
        const flag = document.createElement('img');
        flag.className = 'question-flag';
        flag.src = question.flagImage;
        flag.alt = `${question.country} flag`;
        mediaDiv.appendChild(flag);
    }

    container.appendChild(mediaDiv);

    // Prompt text
    const textDiv = document.createElement('div');
    textDiv.className = 'mp-question-text';
    textDiv.innerHTML = formatPrompt(question);
    container.appendChild(textDiv);

    // Options
    const optionsDiv = document.createElement('div');
    optionsDiv.className = 'mp-options-container';
    optionsDiv.id = 'mp-options-container';

    question.options.forEach((opt) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = opt;
        btn.className = 'option-btn';
        btn.addEventListener('click', () => {
            if (onAnswer) onAnswer(question.id, opt);
        });
        optionsDiv.appendChild(btn);
    });

    container.appendChild(optionsDiv);
}

function formatPrompt(question) {
    const hl = (text, extra = '') => {
        const cls = extra ? `prompt-highlight ${extra}` : 'prompt-highlight';
        return `<span class="${cls}">${escHtml(text)}</span>`;
    };

    if (question.type === 'capital') {
        return `What is the capital of ${hl(question.country)}?`;
    }
    if (question.type === 'airline') {
        const name = question.airlineName || question.imageAlt || 'this airline';
        return `Which country is ${hl(name, 'prompt-highlight--airline')} from?`;
    }
    return escHtml(question.prompt || '');
}

/* ------------------------------------------------------------------ */
/*  Answer reveal                                                      */
/* ------------------------------------------------------------------ */

export function renderReveal(question, state) {
    if (!question.revealed || !question.playerAnswers) return;

    const optionsContainer = document.getElementById('mp-options-container');
    if (!optionsContainer) return;

    // Disable all buttons and color them
    Array.from(optionsContainer.children).forEach((btn) => {
        btn.disabled = true;
        if (btn.textContent === question.answer) {
            btn.classList.add('correct', 'answer-flash');
        }
    });

    // Show reveal banner
    const banner = document.getElementById('mp-reveal-banner');
    if (banner) {
        banner.classList.remove('hidden');
        banner.innerHTML = question.playerAnswers.map((pa) => {
            const cls = pa.isCorrect ? 'mp-answer--correct' : 'mp-answer--incorrect';
            const icon = pa.isCorrect ? '✅' : '❌';
            return `<div class="${cls}">${icon} <strong>${escHtml(pa.name)}</strong>: ${escHtml(pa.selectedOption || '—')}</div>`;
        }).join('');
    }
}

/* ------------------------------------------------------------------ */
/*  Progress dots                                                      */
/* ------------------------------------------------------------------ */

export function renderProgressDots(state) {
    const container = document.getElementById('mp-progress-dots');
    if (!container) return;

    container.innerHTML = '';
    state.questions.forEach((q, i) => {
        const dot = document.createElement('div');
        if (q.revealed) {
            dot.className = 'mp-dot mp-dot--revealed';
        } else if (i === state.currentQuestionIndex) {
            dot.className = 'mp-dot mp-dot--current';
        } else {
            dot.className = 'mp-dot mp-dot--pending';
        }
        container.appendChild(dot);
    });
}

/* ------------------------------------------------------------------ */
/*  Waiting overlay                                                    */
/* ------------------------------------------------------------------ */

export function showWaitingOverlay() {
    const el = document.getElementById('mp-waiting-overlay');
    if (el) el.classList.remove('hidden');
}

export function hideWaitingOverlay() {
    const el = document.getElementById('mp-waiting-overlay');
    if (el) el.classList.add('hidden');
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function escHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
}

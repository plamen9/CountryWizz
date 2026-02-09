// worker/src/room.ts — Durable Object managing a single multiplayer room

import { generateRoomCode, generateToken, jsonResponse, errorResponse } from './utils';

/* ------------------------------------------------------------------ */
/*  Type definitions                                                   */
/* ------------------------------------------------------------------ */

interface QuestionPayload {
  id: number;
  prompt: string;
  type: string;
  answer: string;
  answerType: string;
  options: string[];
  image: string;
  imageFallback: string;
  imageAlt: string;
  country: string;
  flagImage: string;
  airlineName: string;
}

interface AnswerRecord {
  questionId: number;
  selectedOption: string;
  isCorrect: boolean;
  submittedAt: number;
}

interface PlayerState {
  name: string;
  joinedAt: number;
  isHost: boolean;
  token: string;
  answers: AnswerRecord[];
  finishedAt: number | null;
  score: number;
}

type RoomStatus = 'lobby' | 'in_progress' | 'complete';

interface RoomState {
  roomCode: string;
  hostToken: string;
  questionCount: number;
  questions: QuestionPayload[];
  players: Record<string, PlayerState>;
  status: RoomStatus;
  startTime: number | null;
  createdAt: number;
  leaderId: string | null;
  leaderFinishAt: number | null;
  trailerFinishAt: number | null;
  finalBonus: number;
  winnerId: string | null;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function playerIds(state: RoomState): string[] {
  return Object.keys(state.players);
}

function playerCount(state: RoomState): number {
  return playerIds(state).length;
}

function bothAnswered(state: RoomState, questionId: number): boolean {
  const ids = playerIds(state);
  if (ids.length < 2) return false;
  return ids.every((pid) =>
    state.players[pid].answers.some((a) => a.questionId === questionId),
  );
}

function computeRevealedSet(state: RoomState): Set<number> {
  const revealed = new Set<number>();
  for (const q of state.questions) {
    if (bothAnswered(state, q.id)) {
      revealed.add(q.id);
    }
  }
  return revealed;
}

/* ------------------------------------------------------------------ */
/*  Durable Object class                                               */
/* ------------------------------------------------------------------ */

export class RoomDurableObject implements DurableObject {
  private state: DurableObjectState;
  private room: RoomState | null = null;

  constructor(state: DurableObjectState, _env: unknown) {
    this.state = state;
  }

  /* ---------- persistence helpers ---------- */
  private async load(): Promise<RoomState | null> {
    if (this.room) return this.room;
    this.room = (await this.state.storage.get<RoomState>('room')) ?? null;
    return this.room;
  }

  private async save(): Promise<void> {
    if (this.room) {
      await this.state.storage.put('room', this.room);
    }
  }

  /* ---------- fetch router ---------- */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname; // e.g. /create, /join, /start, /answer, /state

    try {
      if (request.method === 'POST' && path === '/create') return this.handleCreate(request);
      if (request.method === 'POST' && path === '/join') return this.handleJoin(request);
      if (request.method === 'POST' && path === '/start') return this.handleStart(request);
      if (request.method === 'POST' && path === '/answer') return this.handleAnswer(request);
      if (request.method === 'GET' && path === '/state') return this.handleState(request);

      return errorResponse('Not found', 404);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Internal error';
      return errorResponse(message, 500);
    }
  }

  /* ================================================================ */
  /*  Handlers                                                         */
  /* ================================================================ */

  /** POST /create — Host creates a room. roomCode is injected by the router. */
  private async handleCreate(request: Request): Promise<Response> {
    const existing = await this.load();
    if (existing) return errorResponse('Room already exists', 409);

    const body = (await request.json()) as {
      name: string;
      questionCount: number;
      questions: QuestionPayload[];
      roomCode: string;
    };

    if (!body.name || !body.questions?.length || !body.questionCount || !body.roomCode) {
      return errorResponse('Missing name, questionCount, questions, or roomCode');
    }

    const roomCode = body.roomCode;
    const hostToken = generateToken();
    const playerId = generateToken();
    const playerToken = generateToken();

    const hostPlayer: PlayerState = {
      name: body.name,
      joinedAt: Date.now(),
      isHost: true,
      token: playerToken,
      answers: [],
      finishedAt: null,
      score: 0,
    };

    this.room = {
      roomCode,
      hostToken,
      questionCount: body.questionCount,
      questions: body.questions.slice(0, body.questionCount),
      players: { [playerId]: hostPlayer },
      status: 'lobby',
      startTime: null,
      createdAt: Date.now(),
      leaderId: null,
      leaderFinishAt: null,
      trailerFinishAt: null,
      finalBonus: 0,
      winnerId: null,
    };

    await this.save();

    return jsonResponse({
      roomCode,
      hostToken,
      playerId,
      playerToken,
      questions: this.room.questions,
      questionCount: this.room.questionCount,
    }, 201);
  }

  /** POST /join — Guest joins a room. */
  private async handleJoin(request: Request): Promise<Response> {
    const room = await this.load();
    if (!room) return errorResponse('Room not found', 404);
    if (room.status !== 'lobby') return errorResponse('Game already started', 400);
    if (playerCount(room) >= 2) return errorResponse('Room is full', 409);

    const body = (await request.json()) as { name: string };
    if (!body.name) return errorResponse('Missing name');

    const playerId = generateToken();
    const playerToken = generateToken();

    room.players[playerId] = {
      name: body.name,
      joinedAt: Date.now(),
      isHost: false,
      token: playerToken,
      answers: [],
      finishedAt: null,
      score: 0,
    };

    await this.save();

    // Build players summary for the joiner
    const playersSummary = Object.entries(room.players).map(([id, p]) => ({
      id,
      name: p.name,
      isHost: p.isHost,
    }));

    return jsonResponse({
      playerId,
      playerToken,
      questions: room.questions,
      questionCount: room.questionCount,
      status: room.status,
      players: playersSummary,
    });
  }

  /** POST /start — Host starts the game. */
  private async handleStart(request: Request): Promise<Response> {
    const room = await this.load();
    if (!room) return errorResponse('Room not found', 404);

    const auth = request.headers.get('Authorization')?.replace('Bearer ', '');
    if (auth !== room.hostToken) return errorResponse('Unauthorized', 403);
    if (room.status !== 'lobby') return errorResponse('Game already started', 400);
    if (playerCount(room) < 2) return errorResponse('Need 2 players to start', 400);

    room.status = 'in_progress';
    room.startTime = Date.now();
    await this.save();

    return jsonResponse({ status: room.status, startTime: room.startTime });
  }

  /** POST /answer — Player submits an answer. */
  private async handleAnswer(request: Request): Promise<Response> {
    const room = await this.load();
    if (!room) return errorResponse('Room not found', 404);
    if (room.status !== 'in_progress') return errorResponse('Game not in progress', 400);

    // Authenticate player by token
    const auth = request.headers.get('Authorization')?.replace('Bearer ', '');
    const entry = Object.entries(room.players).find(([, p]) => p.token === auth);
    if (!entry) return errorResponse('Unauthorized', 403);
    const [playerId, player] = entry;

    const body = (await request.json()) as { questionId: number; selectedOption: string };
    if (body.questionId === undefined || !body.selectedOption) {
      return errorResponse('Missing questionId or selectedOption');
    }

    // Prevent double-answer
    if (player.answers.some((a) => a.questionId === body.questionId)) {
      return errorResponse('Already answered this question', 409);
    }

    // Find question
    const question = room.questions.find((q) => q.id === body.questionId);
    if (!question) return errorResponse('Invalid questionId', 400);

    const isCorrect = body.selectedOption === question.answer;
    const now = Date.now();

    player.answers.push({
      questionId: body.questionId,
      selectedOption: body.selectedOption,
      isCorrect,
      submittedAt: now,
    });

    if (isCorrect) player.score += 1;

    // Check if this player just finished all questions
    if (player.answers.length === room.questionCount && player.finishedAt === null) {
      player.finishedAt = now;

      if (!room.leaderFinishAt) {
        // First to finish
        room.leaderId = playerId;
        room.leaderFinishAt = now;
      } else {
        // Second to finish
        room.trailerFinishAt = now;
        room.finalBonus = Math.floor((now - room.leaderFinishAt) / 10000);
        // Apply bonus to leader
        room.players[room.leaderId!].score += room.finalBonus;
        // Determine winner
        const ids = playerIds(room);
        const [a, b] = ids;
        if (room.players[a].score > room.players[b].score) {
          room.winnerId = a;
        } else if (room.players[b].score > room.players[a].score) {
          room.winnerId = b;
        } else {
          room.winnerId = null; // tie
        }
        room.status = 'complete';
      }
    }

    await this.save();

    const revealed = bothAnswered(room, body.questionId);

    return jsonResponse({
      accepted: true,
      isCorrect,
      revealed,
      score: player.score,
      answeredCount: player.answers.length,
    });
  }

  /** GET /state — Poll current room state. */
  private async handleState(request: Request): Promise<Response> {
    const room = await this.load();
    if (!room) return errorResponse('Room not found', 404);

    // Authenticate — accept player token OR host token
    const auth = request.headers.get('Authorization')?.replace('Bearer ', '');
    const callerEntry = Object.entries(room.players).find(([, p]) => p.token === auth);
    const isHostAuth = auth === room.hostToken;
    if (!callerEntry && !isHostAuth) return errorResponse('Unauthorized', 403);

    const callerId = callerEntry?.[0] ?? null;
    const serverNow = Date.now();
    const revealedSet = computeRevealedSet(room);

    // Build players summary
    const players = Object.entries(room.players).map(([id, p]) => ({
      id,
      name: p.name,
      isHost: p.isHost,
      score: p.score,
      answeredCount: p.answers.length,
      finished: p.finishedAt !== null,
      finishedAt: p.finishedAt,
    }));

    // Build questions with reveal info
    const questions = room.questions.map((q) => {
      const revealed = revealedSet.has(q.id);
      const base: Record<string, unknown> = {
        id: q.id,
        prompt: q.prompt,
        type: q.type,
        answerType: q.answerType,
        options: q.options,
        image: q.image,
        imageFallback: q.imageFallback,
        imageAlt: q.imageAlt,
        country: q.country,
        flagImage: q.flagImage,
        airlineName: q.airlineName,
        revealed,
      };

      if (revealed) {
        base.answer = q.answer;
        base.playerAnswers = Object.entries(room.players).map(([pid, p]) => {
          const ans = p.answers.find((a) => a.questionId === q.id);
          return {
            playerId: pid,
            name: p.name,
            selectedOption: ans?.selectedOption ?? null,
            isCorrect: ans?.isCorrect ?? false,
          };
        });
      }

      return base;
    });

    // Live bonus (non-mutating, derived)
    let liveBonus = 0;
    if (room.leaderFinishAt && !room.trailerFinishAt) {
      liveBonus = Math.floor((serverNow - room.leaderFinishAt) / 10000);
    }

    return jsonResponse({
      status: room.status,
      roomCode: room.roomCode,
      players,
      questions,
      timer: {
        startTime: room.startTime,
        serverNow,
      },
      leader: room.leaderId
        ? {
            id: room.leaderId,
            finishAt: room.leaderFinishAt,
          }
        : null,
      liveBonus,
      finalBonus: room.finalBonus,
      winner: room.winnerId
        ? {
            id: room.winnerId,
            name: room.players[room.winnerId]?.name ?? 'Unknown',
          }
        : room.status === 'complete'
          ? { id: null, name: null, tie: true }
          : null,
      config: {
        questionCount: room.questionCount,
      },
    });
  }
}

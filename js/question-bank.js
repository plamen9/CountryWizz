// js/question-bank.js — Shared question-bank builder (used by both single-player and multiplayer)

/**
 * Fisher–Yates-ish shuffle (good enough for a quiz game).
 */
export function shuffle(array) {
    const a = [...array];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

/**
 * Build the full question bank from country data.
 * Returns a shuffled array of question objects.
 * If `limit` is provided, the bank is sliced to that count.
 */
export function buildQuestionBank(data, limit) {
    const bank = [];
    data.forEach((country) => {
        if (country.capital && country.capital.toLowerCase() !== 'n/a') {
            const capitalImage = country.capitalImage || '';
            const flagImage = country.flagImage || '';
            const displayImage = capitalImage || flagImage;
            const fallbackImage = flagImage || capitalImage;
            const altText = capitalImage
                ? `${country.capital} landmark photo`
                : `${country.name} flag placeholder`;
            bank.push({
                type: 'capital',
                prompt: `What is the capital of ${country.name}?`,
                answer: country.capital,
                answerType: 'capital',
                image: displayImage,
                imageFallback: fallbackImage,
                imageAlt: altText,
                country: country.name,
                capital: country.capital,
                flagImage,
            });
        }

        if (country.flagImage) {
            bank.push({
                type: 'flag',
                prompt: 'Which country does this flag belong to?',
                answer: country.name,
                answerType: 'country',
                image: country.flagImage,
                imageFallback: '',
                imageAlt: `${country.name} flag`,
                country: country.name,
            });
        }

        (country.airlines || []).forEach((airline) => {
            bank.push({
                type: 'airline',
                prompt: `Which country is ${airline.name} from?`,
                answer: country.name,
                answerType: 'country',
                image: airline.logo,
                imageFallback: '',
                imageAlt: `${airline.name} airline badge`,
                country: country.name,
                airlineName: airline.name,
            });
        });
    });

    const shuffled = shuffle(bank);
    if (typeof limit === 'number' && limit > 0) {
        return shuffled.slice(0, limit);
    }
    return shuffled;
}

/**
 * Pick `count` distractors from the pool of capitals or countries.
 */
export function getDistractors(answerType, correctAnswer, count, allCapitals, allCountries) {
    const pool = answerType === 'capital'
        ? allCapitals.filter((c) => c !== correctAnswer)
        : allCountries.filter((c) => c !== correctAnswer);
    return shuffle(pool).slice(0, count);
}

/**
 * Generate 4 shuffled options (1 correct + 3 distractors) for a question.
 */
export function generateOptions(question, allCapitals, allCountries) {
    const distractors = getDistractors(question.answerType, question.answer, 3, allCapitals, allCountries);
    return shuffle([question.answer, ...distractors]);
}

/**
 * Prepare a question payload for sending to the multiplayer server.
 * Includes pre-generated options so both players see the same set.
 */
export function buildMultiplayerPayload(countryData, questionCount) {
    const allCountries = countryData.map((c) => c.name);
    const allCapitals = countryData.map((c) => c.capital);
    const bank = buildQuestionBank(countryData, questionCount);

    return bank.map((q, index) => ({
        id: index,
        prompt: q.prompt,
        type: q.type,
        answer: q.answer,
        answerType: q.answerType,
        options: generateOptions(q, allCapitals, allCountries),
        image: q.image,
        imageFallback: q.imageFallback || '',
        imageAlt: q.imageAlt,
        country: q.country,
        flagImage: q.flagImage || '',
        airlineName: q.airlineName || '',
    }));
}

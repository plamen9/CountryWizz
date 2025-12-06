// app.js

const CARD_REVEAL_DELAY = 2000;
const CORRECT_FLASH_CLASS = 'answer-flash';
const QUESTION_IMAGE_CLASSES = {
    capital: 'question-image--capital',
    flag: 'question-image--flag',
    airline: 'question-image--airline'
};
const QUESTION_IMAGE_CLASS_LIST = Object.values(QUESTION_IMAGE_CLASSES);

document.addEventListener('DOMContentLoaded', () => {
        const questionImage = document.getElementById('question-image');
    const questionFlag = document.getElementById('question-flag');
        const questionText = document.getElementById('question-text');
        const optionsContainer = document.getElementById('options-container');
    const correctCountEl = document.getElementById('correct-count');
    const incorrectCountEl = document.getElementById('incorrect-count');
    const streakCountEl = document.getElementById('streak-count');
    const resetButton = document.getElementById('reset-button');
    const viewAnswersButton = document.getElementById('view-answers-button');
    const successRateEl = document.getElementById('success-rate');
        const resultMessage = document.getElementById('result-message');
        const answerDetails = document.getElementById('answer-details');
        const nextButton = document.getElementById('next-button');
        const flashcard = document.querySelector('.flashcard');
    const summarySection = document.getElementById('session-summary');
    const summaryHeading = document.getElementById('summary-heading');
    const summarySubtitle = document.getElementById('summary-subtitle');
    const summaryList = document.getElementById('summary-list');

        const worldMap = d3
            .select('#world-map')
            .attr('viewBox', '0 0 960 500')
            .attr('preserveAspectRatio', 'xMidYMid meet');
        const projection = d3.geoMercator().scale(140).translate([480, 300]);
        const path = d3.geoPath().projection(projection);

        const countryNameOverrides = {
            'united states': 'United States of America'
        };

        const normalizeName = (name = '') => name.toLowerCase().replace(/[^a-z]/g, '');
        const getCountryKey = (name = '') => {
            const normalizedInput = name.toLowerCase();
            const canonicalName = countryNameOverrides[normalizedInput] || name;
            return normalizeName(canonicalName);
        };

        let questions = [];
        let allCountries = [];
        let allCapitals = [];
        let currentQuestionIndex = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let currentStreak = 0;
    let quizFinished = false;
    let nextUnlockTimeout;
    let cardFlipTimeout;
    let countryDataset = [];
    const answerHistory = [];
        const unlockedCountries = new Set();

        Promise.all([
            d3.json('data/countries.json'),
            d3.json('assets/images/map/world-countries.json')
        ])
            .then(([quizData, mapData]) => {
                countryDataset = quizData.countries || [];
                allCountries = countryDataset.map((c) => c.name);
                allCapitals = countryDataset.map((c) => c.capital);

                if (countryDataset.length === 0) {
                    questionText.textContent = 'No questions available yet. Add more countries to play.';
                    return;
                }

                const featureCollection = mapData.type === 'Topology'
                    ? topojson.feature(mapData, mapData.objects[Object.keys(mapData.objects)[0]])
                    : mapData;
                const mapFeatures = (featureCollection && featureCollection.features) ? featureCollection.features : [];

                worldMap
                    .selectAll('path')
                    .data(mapFeatures)
                    .enter()
                    .append('path')
                    .attr('class', 'country')
                    .attr('d', path)
                    .attr('data-country-name', (d) => d?.properties?.name || 'Unknown');

                startQuiz(countryDataset);
            })
            .catch((err) => {
                console.error(err);
                questionText.textContent = 'Unable to load quiz or map data. Please try again after reloading the page.';
            });

        function startQuiz(countryData) {
            questions = buildQuestionBank(countryData);
            currentQuestionIndex = 0;
            correctCount = 0;
            incorrectCount = 0;
            currentStreak = 0;
            quizFinished = false;
            answerHistory.length = 0;
            unlockedCountries.clear();
            updateMap();
            updateScoreboard();
            resetSummary();
            renderSummary();
            clearTimeout(nextUnlockTimeout);
            clearTimeout(cardFlipTimeout);
            if (nextButton) {
                nextButton.disabled = true;
                nextButton.textContent = 'Next Question';
                nextButton.classList.remove('restart');
            }
            flashcard.classList.remove('flipped');

            if (questions.length === 0) {
                questionText.textContent = 'No questions available yet. Add more countries to play.';
                return;
            }

            displayQuestion();
        }

        function resetSummary() {
            if (summarySection) {
                summarySection.classList.add('hidden');
            }
            if (summaryList) {
                summaryList.innerHTML = '';
            }
            if (summaryHeading) {
                    summaryHeading.textContent = 'Answer summary';
            }
            if (summarySubtitle) {
                summarySubtitle.textContent = 'Review each response once you finish the quiz.';
            }
            if (successRateEl) {
                successRateEl.textContent = '0%';
            }
            if (viewAnswersButton) {
                viewAnswersButton.textContent = 'View Answers';
            }
        }

        function updateScoreboard() {
            if (correctCountEl) {
                correctCountEl.textContent = correctCount;
            }
            if (incorrectCountEl) {
                incorrectCountEl.textContent = incorrectCount;
            }
            if (streakCountEl) {
                streakCountEl.textContent = currentStreak;
            }
        }

        function buildQuestionBank(data) {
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
                        flagImage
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
                        country: country.name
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
                        airlineName: airline.name
                    });
                });
            });

            return shuffle(bank);
        }

        function shuffle(array) {
            return [...array].sort(() => 0.5 - Math.random());
        }

        function getDistractors(type, correctAnswer, count) {
            const pool = type === 'capital'
                ? allCapitals.filter((capital) => capital !== correctAnswer)
                : allCountries.filter((country) => country !== correctAnswer);
            return shuffle(pool).slice(0, count);
        }

        function generateOptions(question) {
            const options = [question.answer, ...getDistractors(question.answerType, question.answer, 3)];
            return shuffle(options);
        }

        function displayQuestion() {
            const currentQuestion = questions[currentQuestionIndex];
            if (!currentQuestion) {
                return;
            }

            questionText.innerHTML = formatQuestionPrompt(currentQuestion);
            updateQuestionFlag(currentQuestion);
            loadQuestionVisual(currentQuestion);

            resultMessage.textContent = '';
            resultMessage.className = '';
            answerDetails.textContent = '';
            nextButton.disabled = true;
            clearTimeout(cardFlipTimeout);
            flashcard.classList.remove('flipped');

            const options = generateOptions(currentQuestion);
            renderOptions(options, currentQuestion);
        }

        function updateQuestionFlag(question) {
            if (!questionFlag) {
                return;
            }

            if (question.type === 'capital' && question.flagImage) {
                questionFlag.src = question.flagImage;
                questionFlag.alt = `${question.country || 'Unknown'} flag`;
                questionFlag.classList.remove('hidden');
            } else {
                questionFlag.src = '';
                questionFlag.alt = '';
                questionFlag.classList.add('hidden');
            }
        }

        function loadQuestionVisual(question) {
            applyQuestionImageClass(question?.type);
            setQuestionImage(question.image, question.imageAlt, question.imageFallback);
        }

        function applyQuestionImageClass(questionType) {
            if (!questionImage) {
                return;
            }

            if (QUESTION_IMAGE_CLASS_LIST.length) {
                questionImage.classList.remove(...QUESTION_IMAGE_CLASS_LIST);
            }

            const className = QUESTION_IMAGE_CLASSES[questionType];
            if (className) {
                questionImage.classList.add(className);
            }
        }

        function formatQuestionPrompt(question) {
            if (!question) {
                return '';
            }

            const highlight = (text, extraClass = '') => {
                const safeText = text || '';
                const className = extraClass ? `prompt-highlight ${extraClass}` : 'prompt-highlight';
                return `<span class="${className}">${safeText}</span>`;
            };

            if (question.type === 'capital') {
                return `What is the capital of ${highlight(question.country)}?`;
            }

            if (question.type === 'airline') {
                const airlineName = question.airlineName || question.imageAlt || 'this airline';
                return `Which country is ${highlight(airlineName, 'prompt-highlight--airline')} from?`;
            }

            return question.prompt || '';
        }

        function setQuestionImage(imageUrl, altText, fallbackUrl) {
            if (!imageUrl) {
                questionImage.src = '';
                questionImage.alt = '';
                questionImage.classList.add('hidden');
                questionImage.onerror = null;
                return;
            }

            questionImage.classList.remove('hidden');
            questionImage.alt = altText || 'Question visual';
            questionImage.onerror = null;

            if (fallbackUrl && fallbackUrl !== imageUrl) {
                questionImage.onerror = () => {
                    questionImage.onerror = null;
                    questionImage.src = fallbackUrl;
                };
            }

            questionImage.src = imageUrl;
        }


        function renderOptions(options, question) {
            optionsContainer.innerHTML = '';
            options.forEach((option) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = option;
                button.classList.add('option-btn');
                button.addEventListener('click', () => handleAnswer(option, question));
                optionsContainer.appendChild(button);
            });
        }

        function handleAnswer(selectedOption, question) {
            if (quizFinished) {
                return;
            }

            const isCorrect = selectedOption === question.answer;
            if (isCorrect) {
                correctCount += 1;
                currentStreak += 1;
                unlockCountry(question.country);
                resultMessage.textContent = 'Correct!';
                resultMessage.className = 'correct';
            } else {
                incorrectCount += 1;
                currentStreak = 0;
                resultMessage.textContent = 'Not quite.';
                resultMessage.className = 'incorrect';
            }

            updateScoreboard();

            answerHistory.push({
                question: question.prompt,
                selected: selectedOption,
                correctAnswer: question.answer,
                isCorrect,
                type: question.type,
                country: question.country
            });

            answerDetails.textContent = `The correct answer is ${question.answer}.`;
            nextButton.disabled = true;
            clearTimeout(nextUnlockTimeout);
            clearTimeout(cardFlipTimeout);
            const isLastQuestion = currentQuestionIndex >= questions.length - 1;

            if (!isLastQuestion) {
                nextUnlockTimeout = setTimeout(() => {
                    nextButton.disabled = false;
                }, CARD_REVEAL_DELAY);
            }
            cardFlipTimeout = setTimeout(() => {
                flashcard.classList.add('flipped');
            }, CARD_REVEAL_DELAY);

            Array.from(optionsContainer.children).forEach((btn) => {
                btn.disabled = true;
                if (btn.textContent === question.answer) {
                    btn.classList.add('correct', CORRECT_FLASH_CLASS);
                } else if (btn.textContent === selectedOption) {
                    btn.classList.add('incorrect');
                }
            });

            renderSummary();

            if (isLastQuestion) {
                finishQuiz();
            }
        }

        function unlockCountry(countryName) {
            if (!countryName) {
                return;
            }
            const key = getCountryKey(countryName);
            if (!unlockedCountries.has(key)) {
                unlockedCountries.add(key);
                updateMap();
            }
        }

        function updateMap() {
            worldMap
                .selectAll('.country')
                .classed('unlocked', (d) => unlockedCountries.has(getCountryKey(d?.properties?.name || '')));
        }

        nextButton.addEventListener('click', () => {
            if (quizFinished) {
                startQuiz(countryDataset);
                return;
            }

            if (currentQuestionIndex >= questions.length - 1) {
                finishQuiz();
                return;
            }

            currentQuestionIndex += 1;
            displayQuestion();
        });

        if (resetButton) {
            resetButton.addEventListener('click', () => {
                if (countryDataset.length === 0) {
                    return;
                }
                startQuiz(countryDataset);
            });
        }

        if (viewAnswersButton) {
            viewAnswersButton.addEventListener('click', () => {
                if (!summarySection) {
                    return;
                }
                if (summarySection.classList.contains('hidden')) {
                    renderSummary({ forceReveal: true, scrollIntoView: true });
                } else {
                    summarySection.classList.add('hidden');
                    viewAnswersButton.textContent = 'View Answers';
                }
            });
        }

        function finishQuiz() {
            if (quizFinished) {
                return;
            }
            quizFinished = true;
            clearTimeout(nextUnlockTimeout);
            clearTimeout(cardFlipTimeout);
            nextButton.disabled = false;
            nextButton.textContent = 'Restart Quiz';
            nextButton.classList.add('restart');
            resultMessage.textContent = "You've completed all questions!";
            resultMessage.className = 'correct';
            answerDetails.textContent = `Final score: ${correctCount} / ${questions.length}`;
            renderSummary({ forceReveal: true, scrollIntoView: true });
        }

        function renderSummary({ forceReveal = false, scrollIntoView = false } = {}) {
            if (!summarySection || !summaryList) {
                return;
            }

            const answeredCount = answerHistory.length;
            const summaryLabel = answeredCount ? `Answer summary (${correctCount}/${answeredCount} correct)` : 'Answer summary';
            if (summaryHeading) {
                summaryHeading.textContent = summaryLabel;
            }
            if (summarySubtitle) {
                summarySubtitle.textContent = answeredCount
                    ? `You've answered ${answeredCount} question${answeredCount === 1 ? '' : 's'} so far.`
                    : 'No answers recorded yet.';
            }
            if (successRateEl) {
                const percentage = answeredCount ? `${((correctCount / answeredCount) * 100).toFixed(1)}%` : '0%';
                successRateEl.textContent = percentage;
            }

            summaryList.innerHTML = '';
            answerHistory.forEach((entry, index) => {
                const item = document.createElement('li');
                item.className = `summary-item ${entry.isCorrect ? 'correct' : 'incorrect'}`;
                const userAnswerText = entry.selected || 'No response';
                const userAnswerClass = `summary-answer summary-answer--user ${entry.isCorrect ? 'summary-answer--correct' : 'summary-answer--incorrect'}`;
                item.innerHTML = `
                    <div class="summary-item__header">
                        <strong>Q${index + 1}: ${entry.question}</strong>
                        <span class="summary-item__status">${entry.isCorrect ? 'Correct' : 'Incorrect'}</span>
                    </div>
                    <div class="summary-item__answers">
                        <span class="${userAnswerClass}">Your answer: ${userAnswerText}</span>
                        <span class="summary-answer summary-answer--correct">Correct: ${entry.correctAnswer}</span>
                    </div>
                `;
                summaryList.appendChild(item);
            });

            if (forceReveal) {
                summarySection.classList.remove('hidden');
                if (viewAnswersButton) {
                    viewAnswersButton.textContent = 'Hide Answers';
                }
                if (scrollIntoView) {
                    summarySection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }
        }

});
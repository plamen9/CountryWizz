// This file contains the logic for the quiz game, including functions to generate questions, check answers, and keep track of the score. It also manages the flashcard functionality and the map's color changes based on correct answers.

let score = 0;
let currentQuestionIndex = 0;
let questions = [];

// Function to load questions from the countries data
function loadQuestions(countries) {
    questions = countries.map(country => ({
        question: `What is the capital of ${country.name}?`,
        answer: country.capital,
        flagImage: country.flagImage,
        capitalImage: country.capitalImage,
        airlines: country.airlines || []
    }));
}

// Function to display the current question
function displayQuestion() {
    const questionElement = document.getElementById('question');
    const currentQuestion = questions[currentQuestionIndex];
    questionElement.innerText = currentQuestion.question;
    // Additional code to display flag and airline can be added here
}

// Function to check the user's answer
function checkAnswer(userAnswer) {
    const currentQuestion = questions[currentQuestionIndex];
    if (userAnswer.toLowerCase() === currentQuestion.answer.toLowerCase()) {
        score++;
        // Code to update the map color can be added here
    }
    currentQuestionIndex++;
    if (currentQuestionIndex < questions.length) {
        displayQuestion();
    } else {
        endGame();
    }
}

// Function to end the game and display the score
function endGame() {
    const resultElement = document.getElementById('result');
    resultElement.innerText = `Game Over! Your score is ${score} out of ${questions.length}.`;
}

// Export functions for use in app.js
export { loadQuestions, displayQuestion, checkAnswer, endGame };
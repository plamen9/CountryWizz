# CountryWizz

CountryWizz is a web-based quiz game that tests your knowledge of world countries, their capitals, flags, and airlines. The game is designed to be interactive and educational, providing users with a fun way to learn about geography.

## Features

- **Flashcard Quiz**: Users can guess the country based on its capital, flag, or airline.
- **Interactive World Map**: The map starts grayed out and becomes colorful as users answer questions correctly.
- **Airline Quiz**: Users can guess which country an airline is from.
- **Responsive Design**: The application is designed to work on various devices.
- **Offline Asset Pack**: Local SVG placeholders for flags, airline logos, capital skylines, and the world map mean the experience works without an internet connection.

## Project Structure

```
CountryWizz
├── css
│   └── style.css        # Styles for the application
├── assets
│   └── images           # Offline SVGs for flags, airlines, capitals, and the world map
├── data
│   └── countries.json   # JSON data for countries, capitals, flags, and airlines
├── js
│   ├── app.js           # Main JavaScript file for app initialization and UI updates
│   └── quiz.js          # Logic for the quiz game, including question generation and scoring
├── index.html           # Main HTML document for the application
└── README.md            # Documentation for the project
```

## Setup Instructions

1. **Clone the Repository**: Download or clone the CountryWizz project to your local machine.
2. **Open index.html**: Open the `index.html` file in your web browser. The application does not require an internet connection to function.
3. **Play the Game**: Follow the on-screen instructions to start the quiz game.

### Asset Notes

- All imagery is stored in `assets/images`. Each flag, airline, and capital illustration uses lightweight SVGs generated specifically for this app, so no external downloads are required.
- `data/countries.json` references these assets via relative paths (`assets/images/...`). If you add a new country, create the accompanying SVGs (or drop in photos) and update the JSON entry with the new file paths.
- Two world map states exist: `world-map-gray.svg` for the locked state and `world-map-color.svg` for the unlocked state. The script swaps between them as players answer correctly.

### Refreshing capital landmark photos

Real-world skyline/landmark photos for every capital are bundled under `assets/images/capitals`. If you ever want to refresh or expand that collection, run the helper script:

```bash
python3 scripts/python/update_capital_landmarks.py --overwrite
```

The script calls the public Wikipedia REST API (with a polite user agent and throttling) and saves the resulting photos into the paths referenced by `data/countries.json`. Feel free to pass `--limit N` while testing.
If you encounter SSL errors, install the [`certifi`](https://pypi.org/project/certifi/) package so the downloader can reuse a modern CA bundle.

Useful flags:

- `--max-width 960` (default) keeps the saved JPEGs capped at that width so they stay lightweight. Set it lower (e.g., `--max-width 800`) if you want even smaller files, or `--max-width 0` to preserve original resolutions.
- `--overwrite` is essential when you change the width cap—re-running with this flag will replace existing multi-megabyte photos with the newly optimized versions.

### Refreshing airline logos

Airline logos live under `assets/images/airlines`. To download or refresh those SVGs/photos from Wikimedia Commons, run:

```bash
python3 scripts/python/update_airline_logos.py --overwrite
```

This script reuses the curated airline list, guesses the best Wikimedia logo for each carrier, and stores it locally (throttled with a friendly User-Agent). After fetching new logos, update `data/countries.json` so each airline points at the freshly downloaded files:

```bash
python3 scripts/python/update_airline_assets.py
```

As with the capital downloader, installing [`certifi`](https://pypi.org/project/certifi/) avoids SSL trust issues.

## Contributing

Feel free to contribute to the project by submitting issues or pull requests. Your feedback and suggestions are welcome!

## License

This project is open-source and available under the MIT License.
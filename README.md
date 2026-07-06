# Anki Word Capture

Chrome extension that translates selected English words into Russian and adds reviewed cards to Anki through AnkiConnect.

## Features

- Shows a page pop-up after selecting a word.
- Translates through the free MyMemory API.
- Extracts the sentence where the word was found.
- Opens a review form with `Alt+A` before adding the card.
- Adds cards to Anki through AnkiConnect.
- Lets you configure deck, model, field names, tags, languages, and AnkiConnect URL from the extension popup.
- Checks the AnkiConnect connection from the extension popup.
- Loads deck names from Anki and lets you choose the default deck.
- Lets you override the deck in the review form before adding a word.

## Install

1. Install the AnkiConnect add-on in Anki.
2. Keep Anki open while adding cards.
3. Open `chrome://extensions`.
4. Enable `Developer mode`.
5. Click `Load unpacked`.
6. Select this folder.

## Default Settings

- AnkiConnect URL: `http://localhost:8765`
- Deck name: `Default`
- Model name: `Basic`
- Word field: `Front`
- Translation field: `Back`
- Sentence field: `Back`
- Source language: `en`
- Target language: `ru`
- Tags: `chrome-extension, word-capture`

With the default `Basic` note type, translation and sentence are combined into the `Back` field.

## Usage

1. Select a word on any page.
2. Wait for the translation pop-up.
3. Press `Alt+A` to open the review form.
4. Edit the word, translation, or sentence if needed.
5. Click `Add to Anki`.

You can change the shortcut in `chrome://extensions/shortcuts`.

## Popup Settings

Click the extension icon and open the `Settings` tab to configure:

- Deck name, loaded from Anki.
- Model name, loaded from Anki.
- Word field.
- Translation field.
- Sentence field.
- AnkiConnect URL.
- Source and target languages.
- Tags.

Use `Check Anki connection` to verify that Anki is open and AnkiConnect is reachable.
Use `Load decks from Anki` to fetch available decks from AnkiConnect.
Use `Load models from Anki` to fetch available note types and their field names from AnkiConnect.

When adding a card, the review form also includes a `Deck` selector. It defaults to the saved deck, but you can change it for the current card before clicking `Add to Anki`.

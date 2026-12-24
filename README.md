# SansFlappy: Śabda-Yātrā

**शब्दयात्रा** — a Sanskrit vocabulary journey through **705 words**, **38 categories**, and **nine temple worlds**.

The original SansFlappy was a Flappy-style letter collector. This edition keeps that flight, then rebuilds it as a picture-first expedition: see the image, read the IAST, and gather each akṣara through stone toraṇa gates.

![Title screen](docs/screenshot-title.png)

## Play

```bash
npm ci
npm run dev
```

Then open the local Vite URL. For a production build:

```bash
npm ci
npm run build
npm run preview
```

The built site uses relative asset paths, so it can be hosted at a domain root or under a subpath such as GitHub Pages.

## Features

- **Journey map** grouping all 38 categories into nine worlds, each with its own palette and scenery
- **Picture-first flight**: the target word appears with a local illustration or an original category emblem, plus IAST
- **Temple-pillar gates** offering the next akṣara and visually similar distractors (ब/व, श/ष/स, and related forms)
- **Modes**: Journey, Endless, Practice, Daily challenge (UTC-seeded), and Quiz
- **Kośa** word gallery with mastery stars, plus a Varṇamālā reference chart
- **Sanskrit bird skins**: यात्री, गरुडः, उलूकः, कपोतः, काकः
- **Synthesized audio**: tanpura-style drone, light percussion, and flight effects; optional Hindi speech fallback, off by default
- **Desktop and touch controls**, pause, reduced motion, and color-blind cues

![Journey map](docs/screenshot-journey.png)

![Flight through temple gates](docs/screenshot-flight.png)

![Word gallery](docs/screenshot-gallery.png)

![Mobile title](docs/screenshot-mobile.png)

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Flap | Space, ↑, or W | Tap the canvas |
| Start | Begin, Space, or click | Tap Begin |
| Pause | Escape or P | Pause button |
| Menus | Click or Tab + Enter | Tap |

## Worlds

1. Living Beings — animals, birds, reptiles, people
2. Home & Daily Life — household, rooms, dress, cosmetics, accessories
3. Nature — landscapes, plants, flowers, fruits, spices, farming
4. Sky & Stars — zodiac, constellations, astrology
5. The Body
6. Professions & Arts
7. Sacred Places
8. Directions & Forms
9. Tools & Devices

The first world is open. Later worlds unlock as earlier ones are remembered.

## Data

The library still contains every original word and category. Display labels repair historical key typos (`servies` → Services, `constillation` → Constellations & sky, `partsOfaPlant` → Parts of a plant) while the ids stay stable.

Ten letter lists that did not spell their word were corrected by hand. The report lives in [`data/fixes-report.json`](data/fixes-report.json). Duplicate names are preserved and listed there, including the repeated नागवल्ली entry.

Runtime images are local only. 78 words map to artwork already in the repository; the rest use original category emblems in `public/images/placeholders/`. The game does not hot-link third-party hosts.

IAST is computed with a deterministic Devanagari transliterator and covered by unit tests.

## Develop and test

```bash
npm ci
npm run data:build
npm run data:validate
npm test
npm run lint
npm run build
```

Tests cover:

- integrity of all 705 words and 38 categories
- Devanagari → IAST transliteration
- collision, scoring, seeded daily challenge
- save migration

## Credits

Developed by Alen George | GitHub [@not0aag](https://github.com/not0aag)

Local illustrations come from the original SansFlappy image set. Noto fonts are used for Devanagari and IAST.

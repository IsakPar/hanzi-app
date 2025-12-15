# HanziMaster App V2

A React Native (Expo) app for learning Chinese characters.

## Features

- **Vocabulary Practice** - Flashcards, Quiz, Typing modes
- **Writing Practice** - Character stroke order with scoring (BETA)
- **AI Tutor** - Personalized conversation practice
- **Stories** - Reading practice with graded content
- **Lessons** - Structured learning with multiple block types
- **Profile** - Progress tracking and analytics

## Tech Stack

- **Framework**: Expo SDK 54
- **UI**: React Native with Reanimated
- **Navigation**: React Navigation 7
- **Icons**: Lucide React Native
- **Styling**: StyleSheet + expo-linear-gradient

## Getting Started

```bash
# Install dependencies
pnpm install

# Start Expo dev server
pnpm start

# Run on iOS
pnpm ios

# Run on Android
pnpm android
```

## Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── ai-tutor/       # AI Tutor components
│   ├── handwriting/    # Writing practice components
│   ├── lesson/         # Lesson block components
│   ├── profile/        # Profile charts/stats
│   ├── stories/        # Story components
│   └── vocabulary/     # Vocab practice components
├── context/            # React Context providers
├── data/               # Mock data & stroke database
├── screens/            # Main app screens
├── services/           # Business logic services
│   └── handwriting/    # Writing engine
├── theme/              # Design tokens
└── types/              # TypeScript types
```

## Writing Practice (BETA)

The handwriting feature uses stroke data from [HanziWriter](https://hanziwriter.org/).

To download more character data:
```bash
node scripts/download-stroke-data.js
```

## License

Private - HanziMaster


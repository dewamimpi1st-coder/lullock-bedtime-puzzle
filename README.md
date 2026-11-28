# Lullock — the bedtime puzzle that dims you to sleep

[![make.fun · u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![rank](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/dewamimpi1st-coder/lullock-bedtime-puzzle/rank.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![reward](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/dewamimpi1st-coder/lullock-bedtime-puzzle/reward.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)

An entry for the make.fun bounty [Lullock: the bedtime puzzle that dims you to sleep](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95).

## What it is

One slow rotating puzzle for an adult who plays to switch off. A crescent
moon turns at a gentle pace in a night sky. Drag it, slowly, into its place
in the sky. As the moon nears home the scene gradually dims and the ambient
sound gradually quiets. When the moon slots in, the session closes on a
short breathing cue — breathe in, breathe out, twice — then goodnight.

There is no score, no timer, no fail state and no fast action. The whole
point is a calm wind down.

## How to open it

Open `game/index.html` in desktop Chrome. No install, no network, no build
step. Everything is drawn in code and the sound is generated with WebAudio,
so the app works fully offline.

- **Drag** the moon with the mouse or touch to guide it home. It turns on
  its own; near its place it eases in by itself.
- **Arrow keys** nudge the moon, if you prefer the keyboard.
- **Sound: on/off** (top right) mutes the ambient pad. The sound fades on
  its own as the night dims.
- **Play again** restarts the session after goodnight.

## How it was built

The program (`main.ts`, Node 22, standard library only) copies `game/` and
`screenshots/` into the output directory and writes `dossier.json` with the
vendored make.fun dossier library (`vendor/makefun-game.ts`). It reads
nothing from the network and writes the same bytes on every run.

Referral: https://make.fun/r/a23jzwmt

# Changelog

All notable changes to this project are documented here.
This project adheres to [semantic versioning](https://semver.org/).

## 2.3.0

- New option `dots` sets the amount of dots. `1` is about 20,000 dots.
- `splash: 0` now turns all water off. Before, a few drops still ran off the skin.

## 2.2.0

- The smoke finishes when the dolphins are removed, so it drifts on over the next page. Before, it was cut off.

## 2.1.0

- The dolphins and the water have a quarter of the dots, and each dot is a little bigger. A frame costs less than half on a computer without a graphics card.

## 2.0.1

- The animation pauses while it is scrolled out of view.
- The flat line of foam on the water is gone. Only drops fly up and fall back.
- A dolphin no longer flashes up for a moment after `reset`.

## 2.0.0

The dolphins no longer explode. They swim on and turn into smoke, from the tail to the nose.

- **Breaking:** `explode` is now `dissolve`.
- **Breaking:** In React, `isExploding` is now `isDissolving`, and `onBurst` is now `onDissolve`.

## 1.0.0

Initial release.

- `Dolphins` for plain JavaScript, and a React component in `@callsy/dolphins/react`.
- Seven jumps and a mix of all of them.
- An area with `maxWidth`, `maxHeight` and `align` that the dolphins never leave.
- `explode` turns everything into a burst over the whole container.

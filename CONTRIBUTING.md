# Contributing

Thank you for helping. Bug reports, ideas and pull requests are all welcome.

## Set up

You need Node.js 22 or newer.

```bash
npm install
npm run dev        # Opens the playground.
npm test           # Runs the tests.
npm run typecheck  # Checks the types.
npm run build      # Builds the package into dist.
```

## Where things are

- `src/dolphins.ts` - The class. It follows the page and runs the animation.
- `src/react.tsx` - The React component around the class.
- `src/jumps.ts` - The jumps and their physics. It knows nothing about the page.
- `src/scene.ts` - Holds the dolphins and the splashes, and moves them.
- `src/painter.ts` and `src/shaders.ts` - Draw the scene on the graphics card.
- `src/shape.ts` - The shape of the dolphin and its dots.
- `demo` - The playground.

## Add a jump

1. Add its name to `JUMP_NAMES` in `src/types.ts`.
2. Add its leaps to `GROUPS` in `src/jumps.ts`. TypeScript tells you when it is missing.
3. Run `npm test`. The tests check that every jump stays inside the area and follows gravity.

## Release

1. Set the new version in `package.json` and describe it in `CHANGELOG.md`.
2. Push a tag with the same version, for example `v1.1.0`. The release workflow publishes it to npm.

The workflow uses npm [trusted publishing](https://docs.npmjs.com/trusted-publishers/), so there is no token to keep. The first version has to be published by hand with `npm publish`. After that, add this repository and `release.yml` as a trusted publisher in the npm settings of the package.

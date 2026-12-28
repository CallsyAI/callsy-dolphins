# Callsy dolphins

Dolphins made of particles that jump out of the chat bar and dive back in. Press Enter and everything explodes into a clean chat.

Plain JavaScript and WebGL2. No build step and no dependencies. Only the Inter font loads from Google Fonts.

## Run

Open `index.html` in a browser.

## Files

- `index.html` - a mock of the dashboard.
- `style.css` - its styles, in light and dark.
- `dolphins.js` - the jumps, the shape of the dolphin, the splashes, the chat and the settings.
- `shaders.js` - draws the dots on the graphics card.

## Settings

The Tune panel changes the settings, and "Copy settings" copies the current values. The values used when the page opens are at the top of `dolphins.js`:

- `SLIDERS` - size 130%, height 60%, distance 100%, splash 10%, speed 35% and fade 80%.
- `FIRST_JUMP` - `Skips`. Use `Mix` to play all jumps in random order.

## Jumps

Every jump is one or more leaps with a little randomness. They are listed in `JUMPS` in `dolphins.js`: Leap, Duet, Side by side, Chase, Mother and calf, Pod and Skips.

## How it moves

- In the air only gravity moves a dolphin, so it never hovers.
- The body swims along one curve, so the tail goes where the head went.
- Every drop of a splash is thrown once, and then only gravity and air move it.
- Nothing is animated when the system asks for reduced motion.
- The animation stops completely when a chat is open.

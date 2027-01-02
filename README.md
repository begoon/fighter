# Fighter

An HTML5 / JavaScript remake of **Fighter**, a 1988 single-screen shoot 'em up
written by **I.V. Novoselov (IgorV)** in Sverdlovsk for the Soviet
**Agat-7** personal computer.

[**Play it online →**](https://begoon.github.io/fighter)

[**Play the original 1988 game →**](https://demin.ws/fighter/6502/) - the unmodified
Agat-7 code on a small 6502 emulator, see [6502/](6502/README.md).

[**Discuss on the zx-pk.ru forum →**](https://zx-pk.ru/threads/36647-improvizatsiya-na-temu-agatovskoj-igry-fighter-v-brauzere.html) (in Russian)

Also announced in the [Agat games thread](https://zx-pk.ru/threads/33409-igry.html?p=1234326#post1234326) on zx-pk.ru and on
[nedopc.org](http://www.nedopc.org/forum/viewtopic.php?t=25306) (in Russian).

![Fighter title screen](fighter.png)

## About the original

In the original game the player flies a small "kosmolyot" (space fighter) at
the bottom of the screen and shoots down descending enemy flying saucers. The
game alternates between two level types — a mountain horizon and outer space —
with enemy speed and trajectory complexity rising each level.

The author's own write-up of the game, including notes on how the sprite
phases, mountain generator, and memory layout were implemented on the
Agat-7, is preserved at
[agatcomp.ru](http://agatcomp.ru/agat/Software/Game/Diff/Fighter.shtml).

### Scoring (preserved from the original)

- Each shot fired costs `2` points.
- Each saucer destroyed awards `10` points.
- Every `100` points grants an extra life.
- Every `1000` points advances to the next level.
- Fuel is refilled every two levels.

### Enemy behaviours (preserved from the original)

Each saucer aims at a point at the bottom of the screen. The point can be:

1. A fixed random location.
2. A random location that then sweeps side to side along a sine curve.
3. The current `x` coordinate of the player's ship (homing).

Saucers can arrive singly or in staggered queues, and may fly at single or
double base speed.

## Controls

| Action       | Keyboard         | Touch                              |
| ------------ | ---------------- | ---------------------------------- |
| Move left    | `Left Arrow`     | `◀` button (bottom-left)           |
| Move right   | `Right Arrow`    | `▶` button (bottom-left)           |
| Brake / fix  | `Down Arrow`     | release direction button           |
| Fire         | `Space`          | `FIRE` button (bottom-right)       |
| Start / retry| `Enter`          | tap anywhere on the canvas         |
| Pause        | `P`              | —                                  |

The original used the Agat keyboard's `F4`, `F6`, `F5` and `Я` keys; those are
remapped to arrows + `Space` because they don't map cleanly to a modern
keyboard.

## Running locally

The whole game is a single self-contained `index.html`. Open it directly in a
browser, or serve the directory over HTTP:

```bash
python3 -m http.server 8000
# then open http://localhost:8000/
```

There is no build step and no dependencies.

A debug query parameter is available: append `?autostart=1` to skip the title
screen (used for capturing screenshots).

## Mobile

On touch devices (`pointer: coarse`) on-screen controls appear in the bottom
corners — two movement buttons on the left and a fire button on the right.
The layout reflows automatically when the device is rotated, and the canvas
auto-scales while preserving its 4:3 aspect ratio.

## Files

| Path          | Description                                    |
| ------------- | ---------------------------------------------- |
| `index.html`  | Game (HTML + CSS + JavaScript, self-contained) |
| `fighter.png` | Title-screen screenshot                        |
| `screenshots/` | Remake screenshots, used in the forum thread  |
| `LICENSE`     | MIT license for this remake                    |
| `README.md`   | This file                                      |

## Copyright and licensing

- The original 1988 **Fighter** game, its name, design and all original
  assets are the work of **I.V. Novoselov (IgorV)** and remain his property.
  This remake does not bundle, redistribute, or derive from any code or
  binary content of the original; it is an independent reimplementation
  based on the published textual description of the game.
- The source code of this HTML5 remake is released under the
  [MIT license](LICENSE) © 2026 Alexander Demin.

# Night Wolves

An original top-down survival game — gather by day, craft fire and walls,
survive the wolf packs at night.

![Wolf packs circle the campfire](screenshots/01-night-wolves.jpg)

## The game

You wake in a forest clearing at 08:00 with an axe, an empty pack and a long day ahead. Gather wood, stone and berries while the sun is up — hunger drains all day, and berries are the only food. At dusk the wolf packs come. A lit campfire keeps them out of its glow, a torch slows their approach, and wooden walls block them until they chew through. Fire eats wood and wood spent on fire is wood not spent on walls. Survive until dawn.

- **WASD / arrows** — move
- **E** — gather / interact (relight a dead fire with wood)
- **Space** — swing the axe
- **Q** — craft menu (1 campfire, 2 torch, 3 wall), click or Enter to place
- **F** — eat a berry (+30 hunger, +6 health)
- **P** — pause · **M** — mute · **R** — restart after the end

## Screenshots

![Gathering by day](screenshots/02-day-gather.jpg)
![Crafting a campfire](screenshots/03-craft-campfire.jpg)
![Dawn — survived](screenshots/04-dawn-survived.jpg)

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — the game plays offline, no network requests.

## License

MIT — see [LICENSE](LICENSE).

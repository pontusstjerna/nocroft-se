# nocroft-se

The frontend for nocroft.se: React 19 and TypeScript, built with Vite. The
backend ([nocroft-backend](../nocroft-backend)) serves the built files and
the API from one process, so there is no nginx or Docker here.

## Develop

```sh
npm ci
npm run dev
```

The dev server proxies `/api` to a backend on `http://localhost:8080`. To
work against another backend:

```sh
API_TARGET=https://nocroft.se npm run dev
```

Node 22.13+ or 24+ is needed. Node 23 works but prints engine warnings.

| Command          |                                           |
| ---------------- | ----------------------------------------- |
| `npm run dev`    | Dev server with hot reload.               |
| `npm run build`  | Type-check, then build into `dist/`.      |
| `npm test`       | Unit tests (Node's built-in test runner). |
| `npm run lint`   | ESLint.                                   |
| `npm run format` | Prettier.                                 |

## Deploy

```sh
npm ci && npm run build
```

The backend serves `dist/` (its `FRONTEND_DIST` setting). No restart is
needed after a rebuild.

## Layout

|                                 |                                                                      |
| ------------------------------- | -------------------------------------------------------------------- |
| `src/api.ts`                    | Calls to the backend.                                                |
| `src/auth.tsx`                  | Login state and the guard for private routes.                        |
| `src/cameras/`                  | The camera grid, the fullscreen viewer and the stream reader.        |
| `src/microcat/`                 | The robot page: video, joystick, battery. See [Microcat](#microcat). |
| `src/pages/`, `src/components/` | Everything else.                                                     |

## Cameras

- The grid shows a preview of each camera at one frame per second. Tapping a camera opens it at full rate, filling the screen. The **Full rate** switch makes the grid itself full rate, which suits a desktop.
- In the viewer: pinch to zoom and drag to look around (or use the mouse wheel), use the buttons or the arrow keys to change camera, tap to hide the controls, and use the camera button to save the current frame.
- Streams stop when the tab is hidden, a tile is scrolled out of view, or the page is left. The backend then tells the camera to stop.
- A camera this browser has seen before is shown as offline when it is not connected. **Forget** removes it from the list.
- A picture that has stopped updating is dimmed and labelled, so it cannot be mistaken for live.

## Microcat

The page for driving the robot from [RobotPi](../RobotPi). It shows the
robot's camera and holds one WebSocket to the backend, which passes
everything on to the robot.

- Drag the joystick with a finger or the mouse. It springs back when let go.
- The arrow keys move the joystick all the way out: up is full speed ahead, left and right spin on the spot, and two keys together are the diagonal.
- The joystick position is sent about 15 times a second while it is off-centre. The robot stops by itself when the commands stop coming, so a closed tab or a lost connection cannot leave it driving. Switching to another window lets go of the joystick too.
- Battery level, voltage and charging are always shown. Everything else the robot reports is under **More data**.
- One browser drives at a time. If another takes over, this one says so and offers to take the robot back.

`stick.ts` holds the joystick arithmetic and `status.ts` reads the robot's
reports. Both are plain functions with tests.

Login uses an HttpOnly cookie set by the backend. Nothing secret is kept in
JavaScript or in browser storage.

# AI Exercise Form Coach

Browser-based exercise coaching with MediaPipe pose landmarks, rep counting and spoken feedback.

![Exercise picker and camera controls in the browser](docs/overview.png)

## Try one set

Choose an exercise, enable the camera on localhost and move through one repetition. The feedback panel reflects the pose landmarks and the counter advances when the movement completes. The tests replay the counter logic without a webcam.

<details><summary>See the live camera checks with a synthetic input</summary>

![A generated test-camera frame passes the camera check while the body check waits for a pose](docs/camera-check.png)

</details>

## Run locally

Node 22.12+ and npm.

```sh
npm ci
npm run dev
```

First use requires internet access to download the MediaPipe runtime and model. Webcam and voice support depend on the browser.

## Source layout

[src/core/](src/core/) initializes camera and landmark tracking. [src/analysis/](src/analysis/) implements movement analysis, [src/feedback/](src/feedback/) provides cues and [src/data/](src/data/) records local workout progress. The [interface](src/ui/) and [styles](styles/) are part of the application.

## Verify

```sh
npm test
npm run build
```

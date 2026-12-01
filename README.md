# AI Exercise Form Coach

Browser-based exercise coaching with MediaPipe pose landmarks, rep counting and spoken feedback.

Choose an exercise and allow camera access on localhost. The coach processes pose landmarks in the browser, measures joint angles and gives visual and spoken cues as you move. Built for the OpenAI-hosted AI Engineers Day at Mumbai Tech Week.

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
npm run build
```

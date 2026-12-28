# HOOPS ONLINE

3D one on one basketball, real people over websockets. Node + ws server, three.js client.

## Run locally
```
npm install
npm start
```
open http://localhost:3000

## Deploy (Render)
New -> Web Service -> this repo -> Build: `npm install` -> Start: `npm start`.
Free plan works, it sleeps after 15 min idle.

## How it plays
- left thumb anywhere on the left half: stick appears under your thumb
- SHOOT: hold to load the meter, release in the green. the green sits where it
  should for your distance, and shrinks when your legs are tired
- STEAL, CROSS
- first to 11, win by 2, 12 second shot clock
- PRACTICE CPU works with no server

# Drone Park

A 3D battlegrounds hangout game you play in the browser with your friends. This online version has no bots: everyone in the park is a real player. It has 10 fighters, ultimate moves, awakenings, a big city full of buildings you can knock down, soccer, basketball, bowling, cannons, an obby and King of the Hill.

## How it works

- `server.js` is a small Node server. It hosts the game page and passes messages between players with Socket.io.
- `public/index.html` is the whole game. Each player's browser runs it.
- The first person to join is the **host**. Their browser decides when buildings fall. If the host leaves, the next player takes over automatically.
- If the server restarts, everyone's page reloads and rejoins on its own.

## Run it on Render (free)

1. Go to https://render.com and sign in with GitHub.
2. Click **New +**, then **Web Service**, and pick this repository.
3. Use these settings:
   - Runtime: **Node**
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Instance Type: **Free**
4. Click **Create Web Service** and wait for "Your service is live".
5. Open the `.onrender.com` link and share it with your friends.

On the free plan, the server goes to sleep after about 15 minutes with nobody on. The first visit after that can take up to a minute to load.

## Run it on your own computer

```
npm install
npm start
```

Then open http://localhost:3000.

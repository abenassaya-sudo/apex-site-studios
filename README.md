# apex-site-studios

Apex Site Studios site and sample client sites. Static HTML, no build step.

Photos in `assets/img/` are from Unsplash (Unsplash License).

## The 3D climb
`src/climb.js` is the source for the homepage mountain. Rebuild with
`npm i three esbuild && npx esbuild src/climb.js --bundle --minify --format=iife --outfile=assets/js/climb.js`.

# WeatherNow — Smart Weather Intelligence

A responsive weather dashboard built with vanilla HTML, CSS and JavaScript.

## Live demo
After enabling GitHub Pages for this repository, open:
https://sumit18ade.github.io/WeatherNow/

If the site is blank or 404, check Settings → Pages → Build and deployment: Deploy from a branch, main, / (root), Save. This package is designed to be copied into the repository root. If your hosting source is a subfolder, move the three application files to the root or select the supported publishing folder. Wait for deployment and use the URL shown in Settings → Pages.

## Features
- Open-Meteo geocoding and model-based live current weather
- Seven-day forecast and hourly temperatures
- Favourite cities stored with names and coordinates in localStorage
- One-click loading, duplicate prevention and removal
- Last successful city and Celsius/Fahrenheit preference persisted locally
- Responsive layout, keyboard focus, labelled controls and reduced-motion support
- Optional 24-hour temperature bar chart

## Run locally
Use VS Code Live Server or run `python -m http.server 8000` and visit http://localhost:8000. Internet access is needed for weather API requests and optional Google fonts. Browser localStorage must be enabled to retain preferences. Use localhost or HTTPS for consistent browser storage.

## Screenshot
After deploying, capture your real dashboard and save it as `screenshots/dashboard.png`, then commit it.

![WeatherNow dashboard](screenshots/dashboard.png)

## Data and limitations
Weather data: [Open-Meteo](https://open-meteo.com/). Forecasts are estimates. The landing page and dashboard were retained from the existing internship project. Air quality, analytics, contact and authentication are not newly connected to production services by this update; do not present them as live or secure backend functionality. Open-Meteo usage is subject to its terms.

## Testing
1. Search Mumbai, save it, search London and save it.
2. Try saving London twice; only one entry should appear.
3. Click Mumbai chip; remove London with its × button.
4. Change to Fahrenheit, reload the page and reopen it; last city, saved cities and unit should remain.
5. Resize to 375px, check no page-level horizontal overflow and use Tab to navigate.
6. Test invalid city and network errors, then check the deployed site on a phone.

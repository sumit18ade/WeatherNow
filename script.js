
document.addEventListener("DOMContentLoaded", () => {
  const $ = id => document.getElementById(id);

  const landing = $("landingScreen");
  const app = $("appScreen");
  const modal = $("authModal");

  const STORAGE_KEY = "weathernow-demo-user-v2";
  const THEME_KEY = "weathernow-theme";

  let currentUser = null;
  let authMode = "login";
  let currentTheme = "light";
  let toastTimer;
  let currentUnit = "C";


  // TASK 3: OPEN-METEO LIVE WEATHER
  const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
  const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
  const UNIT_KEY = "weathernow-unit";
  let weatherData = null;
  let requestNumber = 0;
  let currentController = null;
  try { currentUnit = localStorage.getItem(UNIT_KEY) === "F" ? "F" : "C"; } catch (_) {}

  const codes = {
    0:["Clear sky","☀️"],1:["Mainly clear","🌤️"],2:["Partly cloudy","⛅"],3:["Overcast","☁️"],
    45:["Fog","🌫️"],48:["Freezing fog","🌫️"],51:["Light drizzle","🌦️"],53:["Drizzle","🌦️"],55:["Heavy drizzle","🌧️"],
    56:["Freezing drizzle","🌧️"],57:["Heavy freezing drizzle","🌧️"],61:["Light rain","🌧️"],63:["Rain","🌧️"],65:["Heavy rain","🌧️"],
    66:["Freezing rain","🌧️"],67:["Heavy freezing rain","🌧️"],71:["Light snow","🌨️"],73:["Snow","❄️"],75:["Heavy snow","❄️"],77:["Snow grains","❄️"],
    80:["Light rain showers","🌦️"],81:["Rain showers","🌧️"],82:["Heavy showers","🌧️"],85:["Snow showers","🌨️"],86:["Heavy snow showers","❄️"],
    95:["Thunderstorm","⛈️"],96:["Thunderstorm with hail","⛈️"],99:["Severe thunderstorm with hail","⛈️"]
  };
  function condition(code) { return codes[code] || ["Unknown conditions","🌤️"]; }
  function getWeatherEmoji(code) { return condition(code)[1]; }
  function toFahrenheit(c) { return c * 9 / 5 + 32; }
  function formatTemperature(c) {
    if (!Number.isFinite(c)) return "--";
    return `${Math.round(currentUnit === "F" ? toFahrenheit(c) : c)}°${currentUnit}`;
  }
  function numberText(n, suffix="") { return Number.isFinite(n) ? `${Math.round(n)}${suffix}` : "--"; }
  function average(arr) { const valid=arr.filter(Number.isFinite); return valid.length ? valid.reduce((a,b)=>a+b,0)/valid.length : null; }

  async function getCoordinates(city, signal) {
    const url = new URL(GEO_URL);
    url.search = new URLSearchParams({name:city,count:"1",language:"en",format:"json"});
    const response = await fetch(url,{signal});
    if (!response.ok) throw new Error("Geocoding service unavailable");
    const data = await response.json();
    console.log("Geocoding:",data);
    return data;
  }
  async function getWeather(lat, lon, signal) {
    const url = new URL(WEATHER_URL);
    url.search = new URLSearchParams({
      latitude:lat,longitude:lon,timezone:"auto",forecast_days:"7",wind_speed_unit:"kmh",
      current:"temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m,pressure_msl",
      daily:"weather_code,temperature_2m_max,temperature_2m_min,uv_index_max",
      hourly:"temperature_2m,weather_code,visibility"
    });
    const response = await fetch(url,{signal});
    if (!response.ok) throw new Error("Weather service unavailable");
    const data = await response.json();
    console.log("Forecast:",data);
    if (!data.current || !data.daily || !data.hourly) throw new Error("Incomplete weather response");
    return data;
  }
  function mapWeather(location, raw) {
    const cur=raw.current, d=raw.daily, hourly=raw.hourly;
    const start=hourly.time.findIndex(t=>t>=cur.time);
    const idx=start<0?0:start;
    return {
      current:{
        city:[location.name,location.admin1,location.country].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).join(", "),
        temperature:cur.temperature_2m,feelsLike:cur.apparent_temperature,code:cur.weather_code,
        humidity:cur.relative_humidity_2m,wind:cur.wind_speed_10m,pressure:cur.pressure_msl,
        uv:d.uv_index_max?.[0],visibility:hourly.visibility?.[idx]/1000
      },
      daily:d.time.map((date,i)=>({date,code:d.weather_code[i],max:d.temperature_2m_max[i],min:d.temperature_2m_min[i],uv:d.uv_index_max?.[i]})),
      hourly:hourly.time.slice(idx,idx+6).map((time,i)=>({time,code:hourly.weather_code[idx+i],temperature:hourly.temperature_2m[idx+i]}))
    };
  }
  function setStatus(message, kind="info") {
    const el=$("weatherStatus"); if(!el)return;
    el.textContent=message; el.dataset.kind=kind;
  }
  function clearWeather() {
    weatherData=null;
    const temp=document.querySelector(".current-temp");
    if(temp)temp.textContent="--";
    const city=$("weatherCity"); if(city)city.textContent="Weather unavailable";
    const card=document.querySelector(".current-weather");
    if(card){card.querySelector(".current-art").textContent="🌤️";card.querySelector("p").textContent="Search a city to try again.";card.querySelectorAll("h2")[1].textContent="--";}
    document.querySelectorAll(".parameter-card strong,.snapshot-card strong").forEach(x=>x.textContent="--");
    document.querySelectorAll(".hourly-grid,.weekly-list").forEach(x=>x.replaceChildren());
  }
  async function loadWeather(city, coordinates=null) {
    const request=++requestNumber;
    currentController?.abort();
    currentController=new AbortController();
    const signal=currentController.signal;
    const button=$("globalSearch")?.querySelector('button[type="submit"]');
    if(button)button.disabled=true;
    setStatus(`Loading live weather for ${city}...`,"loading");
    clearWeather();
    try {
      let location=coordinates;
      if(!location){
        const geo=await getCoordinates(city,signal);
        if(!geo.results?.length){
          setStatus(`City not found: ${city}. Please check the spelling and try again.`,"error");
          return;
        }
        location=geo.results[0];
      }
      const raw=await getWeather(location.latitude,location.longitude,signal);
      if(request!==requestNumber)return;
      weatherData=mapWeather(location,raw);
      renderWeather();
      setStatus(`Live weather loaded for ${weatherData.current.city}.`,"success");
    } catch(error) {
      if(error.name==="AbortError" || request!==requestNumber)return;
      console.error(error);
      setStatus("Unable to load weather. Please check your internet connection or try again later.","error");
    } finally {
      if(request===requestNumber && button)button.disabled=false;
    }
  }
  function renderCurrent(data) {
    $("weatherCity").textContent=data.city;
    const temp=document.querySelector(".current-temp");
    temp.textContent="";
    temp.append(document.createTextNode(formatTemperature(data.temperature).replace(/[CF]$/,"")));
    const unit=document.createElement("span");unit.textContent=currentUnit;temp.append(unit);
    const card=document.querySelector(".current-weather");
    card.querySelector(".current-art").textContent=getWeatherEmoji(data.code);
    card.querySelectorAll("h2")[1].textContent=condition(data.code)[0];
    card.querySelector("p").textContent=`Feels like ${formatTemperature(data.feelsLike)} · Live Open-Meteo data`;
    const values=[numberText(data.humidity,"%"),numberText(data.wind," km/h"),numberText(data.uv),formatTemperature(data.feelsLike),numberText(data.visibility," km"),numberText(data.pressure," hPa")];
    document.querySelectorAll(".parameter-card").forEach((el,i)=>{el.querySelector("strong").textContent=values[i];const meter=el.querySelector(".meter i");if(meter)meter.style.width=Number.isFinite([data.humidity,data.wind,data.uv][i])?`${Math.min(100,[data.humidity,data.wind,data.uv][i]*(i===0?1:i===1?3:10))}%`:"0%";});
    const snapshot=[formatTemperature(data.temperature),numberText(data.humidity,"%"),numberText(data.wind," km/h"),numberText(data.uv)];
    document.querySelectorAll("#page-dashboard .snapshot-card").forEach((el,i)=>{el.querySelector("strong").textContent=snapshot[i];el.querySelector("p").textContent=i===0?condition(data.code)[0]:data.city;});
  }
  function renderForecast(days) {
    const container=document.querySelector(".weekly-list");
    container.replaceChildren();
    days.forEach(day=>{
      const row=document.createElement("div");
      const name=document.createElement("strong");name.textContent=new Date(day.date+"T12:00:00").toLocaleDateString("en-IN",{weekday:"long"});
      const desc=document.createElement("span");desc.textContent=`${getWeatherEmoji(day.code)} ${condition(day.code)[0]}`;
      const high=document.createElement("span");high.textContent=formatTemperature(day.max);
      const low=document.createElement("strong");low.textContent=formatTemperature(day.min);
      row.append(name,desc,high,low);container.append(row);
    });
  }
  function renderHourly(hours) {
    const container=document.querySelector(".hourly-grid");container.replaceChildren();
    hours.forEach(hour=>{
      const card=document.createElement("div");
      const time=document.createElement("small");time.textContent=new Date(hour.time).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"});
      const icon=document.createElement("span");icon.textContent=getWeatherEmoji(hour.code);
      const temp=document.createElement("strong");temp.textContent=formatTemperature(hour.temperature);
      card.append(time,icon,temp);container.append(card);
    });
  }
  function renderWeather() {
    if(!weatherData)return;
    renderCurrent(weatherData.current);renderForecast(weatherData.daily);renderHourly(weatherData.hourly);
  }
  function setTemperatureUnit(unit) {
    if(!["C","F"].includes(unit))return;
    currentUnit=unit;
    try{localStorage.setItem(UNIT_KEY,unit);}catch(_){}
    if($("unitSelect"))$("unitSelect").value=unit;
    document.querySelectorAll("[data-weather-unit]").forEach(button=>{
      const active=button.dataset.weatherUnit===unit;
      button.classList.toggle("primary-btn",active);button.classList.toggle("secondary-btn",!active);
      button.setAttribute("aria-pressed",String(active));
    });
    renderWeather();
  }
  function createUnitToggle() {
    const temp=document.querySelector(".current-temp");if(!temp)return;
    const toggle=document.createElement("div");toggle.id="weatherUnitToggle";toggle.className="weather-unit-toggle";
    ["C","F"].forEach(unit=>{const button=document.createElement("button");button.type="button";button.dataset.weatherUnit=unit;button.textContent="°"+unit;button.addEventListener("click",()=>setTemperatureUnit(unit));toggle.append(button);});
    temp.insertAdjacentElement("afterend",toggle);setTemperatureUnit(currentUnit);
    $("unitSelect")?.addEventListener("change",e=>setTemperatureUnit(e.target.value));
  }
  createUnitToggle();

  // =====================================
  // NOTIFICATIONS
  // =====================================

  function notify(message) {
    const toast = $("toast");

    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 2800);
  }

  // =====================================
  // THEME
  // =====================================

  function applyTheme(theme) {
    currentTheme = theme;

    document.documentElement.setAttribute(
      "data-theme",
      theme
    );

    const dark = theme === "dark";

    if ($("landingTheme")) {
      $("landingTheme").textContent = dark ? "☀" : "☾";
    }

    if ($("themeToggle")) {
      $("themeToggle").textContent = dark ? "☀" : "☾";
    }

    if ($("settingsTheme")) {
      $("settingsTheme").setAttribute(
        "aria-checked",
        String(dark)
      );
    }

    const metaTheme =
      document.querySelector('meta[name="theme-color"]');

    if (metaTheme) {
      metaTheme.setAttribute(
        "content",
        dark ? "#101827" : "#f3f7fd"
      );
    }
  }

  function toggleTheme() {
    const next =
      currentTheme === "light" ? "dark" : "light";

    applyTheme(next);

    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (error) {
      console.warn("Theme preference could not be saved.");
    }
  }

  try {
    const savedTheme = localStorage.getItem(THEME_KEY);

    if (savedTheme === "dark" || savedTheme === "light") {
      currentTheme = savedTheme;
    }
  } catch (error) {
    console.warn("Theme storage unavailable.");
  }

  applyTheme(currentTheme);

  $("landingTheme").addEventListener("click", toggleTheme);
  $("themeToggle").addEventListener("click", toggleTheme);
  $("settingsTheme").addEventListener("click", toggleTheme);

  // =====================================
  // AUTHENTICATION MODAL
  // DEMO FRONTEND AUTHENTICATION
  // =====================================

  function openAuth(mode) {
    authMode = mode;
    modal.classList.remove("hidden");

    if (mode === "signup") {
      showSignup();
    } else {
      showLogin();
    }

    document.body.style.overflow = "hidden";
  }

  function closeAuth() {
    modal.classList.add("hidden");
    document.body.style.overflow = "";
  }

  function showSignup() {
    authMode = "signup";

    $("signupForm").classList.remove("hidden");
    $("loginForm").classList.add("hidden");

    $("authHeading").textContent = "Create your account.";
    $("authDescription").textContent =
      "Join WeatherNow and explore the world of weather.";

    $("authSwitchText").textContent =
      "Already have an account?";

    $("authSwitch").textContent = "Login";
  }

  function showLogin() {
    authMode = "login";

    $("loginForm").classList.remove("hidden");
    $("signupForm").classList.add("hidden");

    $("authHeading").textContent = "Welcome back.";
    $("authDescription").textContent =
      "Login to continue exploring WeatherNow.";

    $("authSwitchText").textContent =
      "New to WeatherNow?";

    $("authSwitch").textContent = "Create account";
  }

  $("openLogin").addEventListener("click", () => openAuth("login"));
  $("footerLogin").addEventListener("click", () => openAuth("login"));

  $("openSignup").addEventListener("click", () => openAuth("signup"));
  $("heroStart").addEventListener("click", () => openAuth("signup"));
  $("ctaSignup").addEventListener("click", () => openAuth("signup"));

  $("closeAuth").addEventListener("click", closeAuth);
  $("closeAuthBackdrop").addEventListener("click", closeAuth);

  $("authSwitch").addEventListener("click", () => {
    authMode === "login" ? showSignup() : showLogin();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !modal.classList.contains("hidden")) {
      closeAuth();
    }
  });

  // =====================================
  // DASHBOARD USER
  // =====================================

  function openDashboard(user) {
    currentUser = user;

    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(user)
      );
    } catch (error) {
      console.warn("Session could not be saved.");
    }

    closeAuth();

    landing.classList.add("hidden");
    app.classList.remove("hidden");

    $("profileName").textContent = user.name;
    $("profileEmail").textContent = user.email;
    $("profileAvatar").textContent =
      user.name.charAt(0).toUpperCase();

    $("welcomeName").textContent = user.name + ".";
    $("settingsName").textContent = user.name;
    $("settingsEmail").textContent = user.email;

    navigateTo("dashboard");

    window.scrollTo({ top: 0, behavior: "smooth" });

    notify("Welcome to WeatherNow, " + user.name + "!");
  }

  // =====================================
  // SIGNUP
  // =====================================

  $("signupForm").addEventListener("submit", event => {
    event.preventDefault();

    const name = $("signupName").value.trim();
    const email = $("signupEmail").value.trim();
    const password = $("signupPassword").value;

    if (name.length < 2) {
      notify("Please enter a valid name.");
      return;
    }

    if (password.length < 8) {
      notify("Password must have at least 8 characters.");
      return;
    }

    const user = {
      name,
      email
    };

    openDashboard(user);
    $("signupForm").reset();
  });

  // =====================================
  // LOGIN
  // =====================================

  $("loginForm").addEventListener("submit", event => {
    event.preventDefault();

    const email = $("loginEmail").value.trim();
    const password = $("loginPassword").value;

    if (!email || password.length < 8) {
      notify("Enter a valid email and password.");
      return;
    }

    const name = email
      .split("@")[0]
      .replace(/[._-]/g, " ")
      .replace(/\b\w/g, char => char.toUpperCase());

    openDashboard({
      name,
      email
    });

    $("loginForm").reset();
  });

  // =====================================
  // RESTORE SESSION
  // =====================================

  try {
    const savedUser = JSON.parse(
      sessionStorage.getItem(STORAGE_KEY)
    );

    if (savedUser && savedUser.name && savedUser.email) {
      openDashboard(savedUser);
    }
  } catch (error) {
    sessionStorage.removeItem(STORAGE_KEY);
  }

  // =====================================
  // LOGOUT
  // =====================================

  $("logoutBtn").addEventListener("click", () => {
    sessionStorage.removeItem(STORAGE_KEY);

    currentUser = null;

    app.classList.add("hidden");
    landing.classList.remove("hidden");

    closeAuth();

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });

    notify("You have signed out successfully.");
  });

  // =====================================
  // DASHBOARD NAVIGATION
  // =====================================

  const pageNames = {
    dashboard: "Dashboard",
    weather: "Weather",
    locations: "Locations",
    forecast: "Forecast",
    analytics: "Analytics",
    settings: "Settings"
  };

  function navigateTo(pageName) {
    if (!pageNames[pageName]) {
      pageName = "dashboard";
    }

    document.querySelectorAll(".page").forEach(page => {
      page.classList.toggle(
        "active",
        page.id === "page-" + pageName
      );
    });

    document.querySelectorAll(".nav-link").forEach(link => {
      const active = link.dataset.page === pageName;

      link.classList.toggle("active", active);

      if (active) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    $("pageTitle").textContent = pageNames[pageName];

    history.replaceState(null, "", "#" + pageName);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", () => {
      navigateTo(link.dataset.page);
    });
  });

  document.querySelectorAll(".home-button").forEach(button => {
    button.addEventListener("click", () => {
      navigateTo("dashboard");
    });
  });

  document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => {
      navigateTo(button.dataset.go);
    });
  });

  // =====================================
  // LANDING PAGE NAVIGATION
  // =====================================

  document.querySelectorAll(".main-nav a, .footer-main a").forEach(link => {
    link.addEventListener("click", event => {
      const href = link.getAttribute("href");

      if (href && href.startsWith("#")) {
        const target = document.querySelector(href);

        if (target) {
          event.preventDefault();

          target.scrollIntoView({
            behavior: "smooth",
            block: "start"
          });
        }
      }
    });
  });

  // =====================================
  // DATE
  // =====================================

  function updateDates() {
    const formatted = new Intl.DateTimeFormat("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(new Date());

    $("todayDate").textContent = formatted;

    const year = new Date().getFullYear();

    $("footerYear").textContent = year;
    $("dashboardYear").textContent = year;
  }

  updateDates();


  // TASK 3: GLOBAL CITY SEARCH
  $("globalSearch").addEventListener("submit", event=>{
    event.preventDefault();
    const city=$("globalCity").value.trim();
    navigateTo("weather");
    if(!city){setStatus("Please enter a city name.","error");return;}
    loadWeather(city);
  });

  // =====================================
  // LOCATIONS
  // =====================================

  const savedLocations = ["Pune"];

  function updateLocationCount() {
    $("locationCount").textContent =
      savedLocations.length +
      " LOCATION" +
      (savedLocations.length === 1 ? "" : "S");
  }

  $("locationForm").addEventListener("submit", event => {
    event.preventDefault();

    const city = $("locationInput").value.trim();

    if (!city) {
      notify("Please enter a city.");
      return;
    }

    const exists = savedLocations.some(
      location => location.toLowerCase() === city.toLowerCase()
    );

    if (exists) {
      notify("This location already exists.");
      return;
    }

    savedLocations.push(city);

    const card = document.createElement("article");
    card.className = "location-card";

    const top = document.createElement("div");
    top.className = "location-top";

    const pin = document.createElement("span");
    pin.textContent = "📍";

    const badge = document.createElement("span");
    badge.className = "demo-label";
    badge.textContent = "SAVED";

    top.append(pin, badge);

    const title = document.createElement("h3");
    title.textContent = city;

    const country = document.createElement("small");
    country.textContent = "Selected location";

    const weather = document.createElement("div");
    weather.className = "location-weather";

    const icon = document.createElement("span");
    icon.textContent = "🌤️";

    const temp = document.createElement("strong");
    temp.textContent = "--°";

    weather.append(icon, temp);

    const description = document.createElement("p");
    description.textContent = "Select View weather for live data";

    const view = document.createElement("button");
    view.className = "text-btn";
    view.textContent = "View weather →";

    view.addEventListener("click", () => { navigateTo("weather"); loadWeather(city); });

    card.append(top, title, country, weather, description, view);

    $("locationsGrid").appendChild(card);

    $("locationInput").value = "";

    updateLocationCount();

    notify(city + " added successfully.");
  });

  document.querySelectorAll("[data-city]").forEach(button => { button.addEventListener("click", () => { navigateTo("weather"); loadWeather(button.dataset.city); }); });

  // =====================================
  // CONTACT FORM
  // =====================================

  $("contactForm").addEventListener("submit", event => {
    event.preventDefault();

    const name = $("contactName").value.trim();
    const email = $("contactEmail").value.trim();
    const subject = $("contactSubject").value.trim();
    const message = $("contactMessage").value.trim();

    if (!name || !email || !subject || !message) {
      notify("Please complete all contact fields.");
      return;
    }

    notify("Thank you! Contact form demo submitted.");

    $("contactForm").reset();
  });

  // =====================================
  // INITIALIZATION
  // =====================================

  updateLocationCount();

  loadWeather("Pune");

  console.log("WeatherNow application initialized successfully.");
});

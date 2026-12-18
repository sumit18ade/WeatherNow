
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

  // ------------------------------
  // NOTIFICATIONS
  // ------------------------------

  function notify(message) {
    const toast = $("toast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 2800);
  }

  // ------------------------------
  // THEME
  // ------------------------------

  function applyTheme(theme) {
    currentTheme = theme;

    document.documentElement.setAttribute(
      "data-theme",
      theme
    );

    const dark = theme === "dark";

    $("landingTheme").textContent = dark ? "☀" : "☾";
    $("themeToggle").textContent = dark ? "☀" : "☾";

    $("settingsTheme").setAttribute(
      "aria-checked",
      String(dark)
    );

    document.querySelector(
      'meta[name="theme-color"]'
    ).setAttribute(
      "content",
      dark ? "#101827" : "#f3f7fd"
    );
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

  // ------------------------------
  // AUTHENTICATION MODAL
  // DEMO FRONTEND AUTHENTICATION
  // ------------------------------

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

  // ------------------------------
  // DASHBOARD USER
  // ------------------------------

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

  // ------------------------------
  // SIGNUP
  // ------------------------------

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

  // ------------------------------
  // LOGIN
  // ------------------------------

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

  // ------------------------------
  // RESTORE SESSION
  // ------------------------------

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

  // ------------------------------
  // LOGOUT
  // ------------------------------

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

  // ------------------------------
  // DASHBOARD NAVIGATION
  // ------------------------------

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

  // ------------------------------
  // LANDING PAGE NAVIGATION
  // ------------------------------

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

  // ------------------------------
  // DATE
  // ------------------------------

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

  // ------------------------------
  // GLOBAL CITY SEARCH
  // ------------------------------

  $("globalSearch").addEventListener("submit", event => {
    event.preventDefault();

    const city = $("globalCity").value.trim();

    if (!city) {
      notify("Please enter a city name.");
      return;
    }

    $("weatherCity").textContent = city;

    $("globalCity").value = "";

    navigateTo("weather");

    notify(
      "Location selected. Connect a weather API for live conditions."
    );
  });

  // ------------------------------
  // LOCATIONS
  // ------------------------------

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
    description.textContent = "Live weather data not connected";

    const view = document.createElement("button");
    view.className = "text-btn";
    view.textContent = "View weather →";

    view.addEventListener("click", () => {
      $("weatherCity").textContent = city;
      navigateTo("weather");
      notify("Weather API integration is pending.");
    });

    card.append(top, title, country, weather, description, view);

    $("locationsGrid").appendChild(card);

    $("locationInput").value = "";

    updateLocationCount();

    notify(city + " added successfully.");
  });

  document.querySelectorAll("[data-city]").forEach(button => {
    button.addEventListener("click", () => {
      $("weatherCity").textContent = button.dataset.city;
      navigateTo("weather");
    });
  });

  // ------------------------------
  // TEMPERATURE UNIT
  // ------------------------------

  $("unitSelect").addEventListener("change", event => {
    notify(
      event.target.value === "F"
        ? "Fahrenheit preference selected."
        : "Celsius preference selected."
    );
  });

  // ------------------------------
  // CONTACT FORM
  // ------------------------------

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

  // ------------------------------
  // INITIALIZATION
  // ------------------------------

  updateLocationCount();

  console.log("WeatherNow application initialized.");

});

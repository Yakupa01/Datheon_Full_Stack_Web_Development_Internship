const form = document.querySelector("#search-form");
const cityInput = document.querySelector("#city-input");
const status = document.querySelector("#status");
const locations = document.querySelector("#location-section");
const locationList = document.querySelector("#location-list");
const weatherContent = document.querySelector("#weather-content");
const welcome = document.querySelector("#welcome");
let controller;

function setStatus(message, kind = "") {
  status.replaceChildren();
  status.classList.toggle("is-error", kind === "error");
  if (kind === "loading") {
    const spinner = document.createElement("span");
    spinner.className = "spinner";
    spinner.setAttribute("aria-hidden", "true");
    status.append(spinner);
  }
  status.append(document.createTextNode(message));
}

function weatherInfo(code, isDay = true) {
  if (code === 0) return { text: "Clear sky", icon: isDay ? "☀️" : "🌙", theme: "sunny" };
  if ([1, 2].includes(code)) return { text: "Partly cloudy", icon: isDay ? "⛅" : "☁️", theme: "sunny" };
  if (code === 3) return { text: "Overcast", icon: "☁️", theme: "default" };
  if ([45, 48].includes(code)) return { text: "Foggy", icon: "🌫️", theme: "default" };
  if ([51, 53, 55, 56, 57].includes(code)) return { text: "Drizzle", icon: "🌦️", theme: "rainy" };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { text: "Rain", icon: "🌧️", theme: "rainy" };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { text: "Snow", icon: "🌨️", theme: "default" };
  if ([95, 96, 99].includes(code)) return { text: "Thunderstorm", icon: "⛈️", theme: "rainy" };
  return { text: `Unknown weather condition (${code})`, icon: "🌡️", theme: "default" };
}

async function getJson(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Weather service returned HTTP ${response.status}.`);
  return response.json();
}

function placeName(place) {
  return [place.name, place.admin1, place.country].filter(Boolean).join(", ");
}

function validForecast(data) {
  const current = data.current;
  const daily = data.daily;
  const currentFields = ["temperature_2m", "relative_humidity_2m", "wind_speed_10m", "surface_pressure", "weather_code", "is_day"];
  const dailyFields = ["time", "weather_code", "temperature_2m_max", "temperature_2m_min"];
  return current && typeof current.time === "string" &&
    currentFields.every((field) => Number.isFinite(current[field])) &&
    daily && dailyFields.every((field) => Array.isArray(daily[field]) && daily[field].length >= 5) &&
    daily.time.slice(0, 5).every((date) => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) &&
    dailyFields.slice(1).every((field) => daily[field].slice(0, 5).every(Number.isFinite));
}

function renderForecast(data, place) {
  const current = data.current;
  const info = weatherInfo(current.weather_code, current.is_day === 1);
  document.body.dataset.weather = current.is_day === 0 ? "night" : info.theme;
  document.querySelector("#location-name").textContent = placeName(place);
  document.querySelector("#updated").textContent = `As of ${current.time.replace("T", " ")} (local time)`;
  document.querySelector("#current-icon").textContent = info.icon;
  document.querySelector("#temperature").textContent = `${Math.round(current.temperature_2m)}°C`;
  document.querySelector("#condition").textContent = info.text;
  document.querySelector("#humidity").textContent = `${current.relative_humidity_2m}%`;
  document.querySelector("#wind").textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  document.querySelector("#pressure").textContent = `${Math.round(current.surface_pressure)} hPa`;

  const list = document.querySelector("#forecast-list");
  list.replaceChildren();
  for (let index = 0; index < 5; index += 1) {
    const day = document.createElement("article");
    day.className = "forecast-card";
    const heading = document.createElement("h3");
    const date = new Date(`${data.daily.time[index]}T12:00:00`);
    heading.textContent = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" }).format(date);
    const info = weatherInfo(data.daily.weather_code[index]);
    const icon = document.createElement("span");
    icon.className = "weather-icon forecast-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = info.icon;
    const condition = document.createElement("p");
    condition.className = "forecast-condition";
    condition.textContent = info.text;
    const temperatures = document.createElement("p");
    temperatures.className = "forecast-temperatures";
    temperatures.append(document.createTextNode(`${Math.round(data.daily.temperature_2m_max[index])}° `));
    const low = document.createElement("span");
    low.textContent = `/ ${Math.round(data.daily.temperature_2m_min[index])}°C`;
    temperatures.append(low);
    day.append(heading, icon, condition, temperatures);
    list.append(day);
  }
  weatherContent.hidden = false;
}

async function loadWeather(place) {
  if (controller) controller.abort();
  controller = new AbortController();
  const signal = controller.signal;
  locations.hidden = true;
  weatherContent.hidden = true;
  setStatus("Loading weather...", "loading");
  const params = new URLSearchParams({
    latitude: place.latitude,
    longitude: place.longitude,
    current: "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,surface_pressure,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    timezone: "auto",
    forecast_days: "5"
  });
  try {
    const data = await getJson(`https://api.open-meteo.com/v1/forecast?${params}`, signal);
    if (!validForecast(data)) throw new Error("The weather service returned incomplete forecast data.");
    renderForecast(data, place);
    setStatus("");
  } catch (error) {
    if (error.name === "AbortError") return;
    setStatus(`Unable to load weather. ${error.message} Please try again.`, "error");
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = cityInput.value.trim();
  if (query.length < 2) {
    cityInput.setCustomValidity("Enter at least two characters for a city.");
    cityInput.reportValidity();
    return;
  }
  if (controller) controller.abort();
  controller = new AbortController();
  const signal = controller.signal;
  locations.hidden = true;
  weatherContent.hidden = true;
  welcome.hidden = true;
  document.body.dataset.weather = "default";
  setStatus("Searching for locations...", "loading");
  const params = new URLSearchParams({ name: query, count: "5", language: "en", format: "json" });
  try {
    const data = await getJson(`https://geocoding-api.open-meteo.com/v1/search?${params}`, signal);
    if (data.results !== undefined && !Array.isArray(data.results)) {
      throw new Error("The location service returned invalid data.");
    }
    const results = data.results || [];
    if (!results.length) {
      setStatus("No matching city found. Check the spelling and try again.", "error");
      return;
    }
    if (!results.every((place) => typeof place.name === "string" &&
      Number.isFinite(place.latitude) && Number.isFinite(place.longitude))) {
      throw new Error("The location service returned incomplete data.");
    }
    if (results.length === 1) {
      await loadWeather(results[0]);
      return;
    }
    locationList.replaceChildren();
    results.forEach((place) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = placeName(place);
      button.addEventListener("click", () => loadWeather(place));
      locationList.append(button);
    });
    locations.hidden = false;
    setStatus("");
  } catch (error) {
    if (error.name === "AbortError") return;
    setStatus(`Unable to search for that city. ${error.message} Please try again.`, "error");
  }
});

cityInput.addEventListener("input", () => cityInput.setCustomValidity(""));

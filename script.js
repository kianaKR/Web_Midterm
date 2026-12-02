// weather code groups with their Persian text and emoji
const weatherCodes = [
    { codes: [0], text: "صاف", icon: "☀️" },
    { codes: [1, 2], text: "کمی ابری", icon: "🌤️" },
    { codes: [3], text: "ابری", icon: "☁️" },
    { codes: [45, 48], text: "مه", icon: "🌫️" },
    { codes: [51, 53, 55, 56, 57], text: "نم‌نم باران", icon: "🌦️" },
    { codes: [61, 63, 65, 66, 67], text: "باران", icon: "🌧️" },
    { codes: [71, 73, 75, 77], text: "برف", icon: "❄️" },
    { codes: [80, 81, 82], text: "رگبار باران", icon: "☔" },
    { codes: [85, 86], text: "رگبار برف", icon: "🌨️" },
    { codes: [95, 96, 99], text: "رعد و برق", icon: "⛈️" }
];

const CACHE_MAX_AGE = 30 * 60 * 1000; // 30 minutes

const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const recentBox = document.getElementById("recent-box");
const recentList = document.getElementById("recent-list");
const messageBox = document.getElementById("message");
const cityList = document.getElementById("city-list");

const currentCard = document.getElementById("current-card");
const oldDataLabel = document.getElementById("old-data-label");
const unitBtn = document.getElementById("unit-btn");
const cityNameText = document.getElementById("city-name");
const currentIcon = document.getElementById("current-icon");
const currentDesc = document.getElementById("current-desc");
const temperatureText = document.getElementById("temperature");
const apparentText = document.getElementById("apparent-temperature");
const humidityText = document.getElementById("humidity");
const windText = document.getElementById("wind-speed");

const forecastBox = document.getElementById("forecast");

let unit = loadUnit(); // "C" or "F"
let lastWeather = null;
let recentCities = loadRecentCities();

// saved unit (Celsius if nothing is saved)
function loadUnit() {
    return localStorage.getItem("unit") === "F" ? "F" : "C";
}

// saved recent cities
function loadRecentCities() {
    return JSON.parse(localStorage.getItem("recentCities")) || [];
}

// text and icon of a weather code
function getWeatherInfo(code) {
    for (const group of weatherCodes) {
        if (group.codes.includes(code)) {
            return { text: group.text, icon: group.icon };
        }
    }
    return { text: "نامشخص", icon: "" };
}

// show a message in the message box
function showMessage(text, type = "error") {
    messageBox.textContent = text;
    messageBox.className = "message " + type;
    messageBox.hidden = false;
}

// clear the message box
function clearMessage() {
    messageBox.textContent = "";
    messageBox.hidden = true;
}

// disable/enable the search button
function setLoading(isLoading) {
    searchBtn.disabled = isLoading;
}

// hide the result list and the weather cards
function hideResults() {
    cityList.hidden = true;
    currentCard.hidden = true;
    forecastBox.hidden = true;
}

// first API: places with this name (empty array if nothing is found)
async function searchCity(name) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=5&language=fa`;
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error("Geocoding request failed with status " + response.status);
    }
    const data = await response.json();
    return data.results || [];
}

// name, province and country of a place (some places have no province or country)
function getCityLabel(city) {
    let label = city.name;
    if (city.admin1) {
        label += "، " + city.admin1;
    }
    if (city.country) {
        label += "، " + city.country;
    }
    return label;
}

// search results as buttons
function showCityList(cities) {
    cityList.innerHTML = "";
    for (const city of cities) {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.textContent = getCityLabel(city);
        // show weather of this result
        button.addEventListener("click", () => selectCity(city));
        item.appendChild(button);
        cityList.appendChild(item);
    }
    cityList.hidden = false;
}

// a city is chosen from the results or the recent list
function selectCity(city) {
    hideResults();
    clearMessage();
    loadWeather(city);
}

// add a city to the start of the recent list (max 5) and save it
function addRecentCity(city) {
    const item = {
        name: city.name,
        admin1: city.admin1,
        country: city.country,
        latitude: city.latitude,
        longitude: city.longitude
    };
    // remove it if it's already in the list
    recentCities = recentCities.filter((saved) => saved.latitude !== item.latitude || saved.longitude !== item.longitude);
    recentCities.unshift(item);
    recentCities = recentCities.slice(0, 5);
    localStorage.setItem("recentCities", JSON.stringify(recentCities));
    showRecentCities();
}

// recent city buttons under the form
function showRecentCities() {
    recentList.innerHTML = "";
    for (const city of recentCities) {
        const button = document.createElement("button");
        button.textContent = getCityLabel(city);
        // show weather of this city
        button.addEventListener("click", () => selectCity(city));
        recentList.appendChild(button);
    }
    recentBox.hidden = recentCities.length === 0;
}

// second API address
function getForecastUrl(lat, lon) {
    return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7`;
}

// current weather and 7 day forecast
async function fetchForecast(lat, lon) {
    const response = await fetch(getForecastUrl(lat, lon));
    if (!response.ok) {
        throw new Error("Forecast request failed with status " + response.status);
    }
    return await response.json();
}

// temperature text in °C or °F
function formatTemp(value, apiUnit) {
    if (unit === "F") {
        const fahrenheit = Math.round((value * 9 / 5 + 32) * 10) / 10;
        return fahrenheit + "°F";
    }
    return value + apiUnit;
}

// text of the unit button
function updateUnitButton() {
    unitBtn.textContent = unit === "C" ? "تغییر به فارنهایت" : "تغییر به سلسیوس";
}

// switch between °C and °F and show the weather again
function toggleUnit() {
    unit = unit === "C" ? "F" : "C";
    localStorage.setItem("unit", unit);
    updateUnitButton();
    if (lastWeather) {
        showWeather(lastWeather.city, lastWeather.data, lastWeather.isOld);
    }
}

// weekday name, "today" for the first day
function getDayName(date, index) {
    if (index === 0) {
        return "امروز";
    }
    return new Date(date).toLocaleDateString("fa-IR", { weekday: "long" });
}

// fill the main card
function showCurrentWeather(city, data) {
    const current = data.current;
    const units = data.current_units;
    const info = getWeatherInfo(current.weather_code);

    cityNameText.textContent = city.country ? city.name + "، " + city.country : city.name;
    currentIcon.textContent = info.icon;
    currentIcon.hidden = info.icon === "";
    currentDesc.textContent = info.text;
    temperatureText.textContent = formatTemp(current.temperature_2m, units.temperature_2m);
    apparentText.textContent = formatTemp(current.apparent_temperature, units.apparent_temperature);
    humidityText.textContent = current.relative_humidity_2m + units.relative_humidity_2m;
    windText.textContent = current.wind_speed_10m + " " + units.wind_speed_10m;

    if (current.is_day === 1) {
        currentCard.classList.add("day");
        currentCard.classList.remove("night");
    } else {
        currentCard.classList.add("night");
        currentCard.classList.remove("day");
    }
    currentCard.hidden = false;
}

// build the 7 forecast cards
function showForecast(daily, units) {
    forecastBox.innerHTML = "";
    for (let i = 0; i < daily.time.length; i++) {
        const info = getWeatherInfo(daily.weather_code[i]);
        const card = document.createElement("div");
        card.className = "forecast-card";
        card.innerHTML = `
            <p class="forecast-day">${getDayName(daily.time[i], i)}</p>
            <span class="weather-icon${info.icon ? "" : " unknown"}">${info.icon || info.text}</span>
            <p class="forecast-max">بیشترین: <span dir="ltr">${formatTemp(daily.temperature_2m_max[i], units.temperature_2m_max)}</span></p>
            <p class="forecast-min">کمترین: <span dir="ltr">${formatTemp(daily.temperature_2m_min[i], units.temperature_2m_min)}</span></p>
            <p class="forecast-rain">احتمال بارش: <span dir="ltr">${daily.precipitation_probability_max[i]}${units.precipitation_probability_max}</span></p>
        `;
        forecastBox.appendChild(card);
    }
    forecastBox.hidden = false;
}

// main card + forecast cards (isOld shows the old data badge)
function showWeather(city, data, isOld = false) {
    lastWeather = { city, data, isOld };
    showCurrentWeather(city, data);
    showForecast(data.daily, data.daily_units);
    oldDataLabel.hidden = !isOld;
    addRecentCity(city);
}

// cache key from the coordinates
const getCacheKey = (lat, lon) => `weather_${lat}_${lon}`;

// saved forecast of a key, or null
function readCache(key) {
    return JSON.parse(localStorage.getItem(key));
}

// save the forecast with the current time
function saveCache(key, data) {
    localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data: data }));
}

// how many minutes ago the data was saved
function getAgeText(savedAt) {
    const minutes = Math.floor((Date.now() - savedAt) / 60000);
    if (minutes < 1) {
        return "کمتر از یک دقیقه پیش";
    }
    return minutes + " دقیقه پیش";
}

// weather of a city, from the cache if it's fresh, otherwise from the API
async function loadWeather(city) {
    const key = getCacheKey(city.latitude, city.longitude);
    const cached = readCache(key);

    if (cached && Date.now() - cached.savedAt < CACHE_MAX_AGE) {
        showWeather(city, cached.data);
        showMessage(`اطلاعات از حافظه موقت خوانده شد. زمان دریافت: ${getAgeText(cached.savedAt)}`, "info");
        return;
    }

    setLoading(true);
    try {
        const data = await fetchForecast(city.latitude, city.longitude);
        saveCache(key, data);
        showWeather(city, data);
    } catch (error) {
        if (cached) {
            showWeather(city, cached.data, true);
            showMessage(`ارتباط با سرویس برقرار نشد. آخرین اطلاعات ذخیره‌شده‌ی این شهر که ${getAgeText(cached.savedAt)} دریافت شده بود نمایش داده می‌شود.`);
        } else {
            showMessage("دریافت وضعیت هوا انجام نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.");
        }
    } finally {
        setLoading(false);
    }
}

// search form submit
async function handleSearch(event) {
    event.preventDefault();
    clearMessage();
    hideResults();

    const cityName = cityInput.value.trim();
    if (cityName === "") {
        showMessage("لطفاً نام یک شهر را وارد کنید.");
        return;
    }

    setLoading(true);
    try {
        const cities = await searchCity(cityName);
        if (cities.length === 0) {
            showMessage("شهری با این نام پیدا نشد");
        } else if (cities.length === 1) {
            await loadWeather(cities[0]);
        } else {
            showCityList(cities);
        }
    } catch (error) {
        showMessage("ارتباط با سرویس برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.");
    } finally {
        setLoading(false);
    }
}

updateUnitButton();
showRecentCities();
searchForm.addEventListener("submit", handleSearch);
unitBtn.addEventListener("click", toggleUnit);

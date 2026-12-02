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

const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const messageBox = document.getElementById("message");
const cityList = document.getElementById("city-list");

const currentCard = document.getElementById("current-card");

const forecastBox = document.getElementById("forecast");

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

// a city is chosen from the results
function selectCity(city) {
    hideResults();
    clearMessage();
    loadWeather(city);
}

// weather of a city (second API, next step)
async function loadWeather(city) {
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

searchForm.addEventListener("submit", handleSearch);

const state = {
    currentLocation: null, // { lat, lon, name }
    cities: [], 
    weatherData: {} // { cityName: data }
};

const weatherContainer = document.getElementById('weather-container');
const statusMessage = document.getElementById('status-message');

function requestGeolocation() {
    showStatus('Запрос геолокации...', 'loading');
    
    if (!navigator.geolocation) {
        showStatus('Геолокация не поддерживается браузером', 'error');
        return;
    }
    
    navigator.geolocation.getCurrentPosition(
        onGeolocationSuccess,
        onGeolocationError
    );
}

async function onGeolocationSuccess(position) {
    const { latitude, longitude } = position.coords;
    
    showStatus('Определяем название города...', 'loading');
    
    try {
        const cityName = await getCityName(latitude, longitude);
        
        state.currentLocation = { 
            lat: latitude, 
            lon: longitude, 
            name: cityName 
        };
        
        fetchWeather(state.currentLocation);
    } catch (error) {
        state.currentLocation = { 
            lat: latitude, 
            lon: longitude, 
            name: 'Текущее местоположение' 
        };
        
        fetchWeather(state.currentLocation);
    }
}

async function getCityName(lat, lon) {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=ru`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
        throw new Error('Не удалось определить город');
    }
    
    const data = await response.json();
    
    const address = data.address;
    return address.city || address.town || address.village || address.hamlet || 'Текущее местоположение';
}

function onGeolocationError(error) {
    let message = 'Не удалось получить геолокацию';
    
    switch(error.code) {
        case error.PERMISSION_DENIED:
            message = 'Пользователь отклонил запрос геолокации. Введите город вручную.';
            break;
        case error.POSITION_UNAVAILABLE:
            message = 'Информация о местоположении недоступна';
            break;
        case error.TIMEOUT:
            message = 'Истекло время ожидания запроса';
            break;
    }
    
    showStatus(message, 'error');
}

async function fetchWeather(location) {
    showStatus('Загрузка прогноза погоды...', 'loading');
    
    try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${location.lat}&longitude=${location.lon}&daily=temperature_2m_max,temperature_2m_min,weathercode&timezone=auto&forecast_days=3`;
        
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error('Ошибка загрузки данных');
        }
        
        const data = await response.json();
        state.weatherData[location.name] = data;
        
        renderWeather(location.name, data);
        showStatus('', 'success');
    } catch (error) {
        showStatus(`Ошибка: ${error.message}`, 'error');
    }
}

function renderWeather(cityName, data) {
    const existingCard = weatherContainer.querySelector(`[data-city="${cityName}"]`);
    if (existingCard) {
        existingCard.remove();
    }
    
    const card = document.createElement('div');
    card.className = 'weather-card';
    card.dataset.city = cityName;
    
    const header = document.createElement('div');
    header.className = 'weather-card-header';
    
    const title = document.createElement('h2');
    title.textContent = cityName;
    
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-btn';
    deleteBtn.textContent = '×';
    deleteBtn.title = 'Удалить город';
    deleteBtn.addEventListener('click', () => {
        deleteCity(cityName);
    });
    
    header.appendChild(title);
    header.appendChild(deleteBtn);
    card.appendChild(header);
    
    const daily = data.daily;
    
    for (let i = 0; i < daily.time.length; i++) {
        const dayDiv = document.createElement('div');
        dayDiv.className = 'weather-day';
        
        const date = document.createElement('span');
        date.className = 'date';
        date.textContent = formatDate(daily.time[i]);
        
        const icon = document.createElement('span');
        icon.className = 'icon';
        icon.textContent = getWeatherIcon(daily.weathercode[i]);
        
        const temp = document.createElement('span');
        temp.className = 'temp';
        temp.textContent = `${daily.temperature_2m_min[i]}°C ... ${daily.temperature_2m_max[i]}°C`;
        
        const description = document.createElement('span');
        description.className = 'description';
        description.textContent = getWeatherDescription(daily.weathercode[i]);
        
        dayDiv.appendChild(date);
        dayDiv.appendChild(icon);
        dayDiv.appendChild(temp);
        dayDiv.appendChild(description);
        
        card.appendChild(dayDiv);
    }
    
    weatherContainer.appendChild(card);
}

function deleteCity(cityName) {
    const card = weatherContainer.querySelector(`[data-city="${cityName}"]`);
    if (card) {
        card.remove();
    }
    
    if (state.currentLocation && state.currentLocation.name === cityName) {
        state.currentLocation = null;
        localStorage.removeItem('weatherCurrent');
    }
    
    const cityIndex = state.cities.indexOf(cityName);
    if (cityIndex > -1) {
        state.cities.splice(cityIndex, 1);
    }
    
    saveCitiesToStorage();
    
    delete state.weatherData[cityName];
}

function getWeatherIcon(code) {
    if (code === 0) return '☀️';
    if (code === 1 || code === 2) return '🌤️';
    if (code === 3) return '☁️';
    if (code === 45 || code === 48) return '🌫️';
    if (code >= 51 && code <= 55) return '🌦️';
    if (code >= 61 && code <= 65) return '🌧️';
    if (code >= 71 && code <= 75) return '🌨️';
    if (code === 77) return '🌨️';
    if (code >= 80 && code <= 82) return '🌧️';
    if (code >= 85 && code <= 86) return '🌨️';
    if (code >= 95) return '⛈️';
    return '🌡️';
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const options = { weekday: 'short', day: 'numeric', month: 'short' };
    return date.toLocaleDateString('ru-RU', options);
}

function getWeatherDescription(code) {
    const descriptions = {
        0: 'Ясно',
        1: 'Преимущественно ясно',
        2: 'Переменная облачность',
        3: 'Пасмурно',
        45: 'Туман',
        48: 'Изморозь',
        51: 'Легкая морось',
        53: 'Умеренная морось',
        55: 'Сильная морось',
        61: 'Слабый дождь',
        63: 'Умеренный дождь',
        65: 'Сильный дождь',
        71: 'Слабый снег',
        73: 'Умеренный снег',
        75: 'Сильный снег',
        80: 'Ливень',
        81: 'Сильный ливень',
        95: 'Гроза',
        96: 'Гроза с градом'
    };
    
    return descriptions[code] || 'Неизвестно';
}

function showStatus(message, type) {
    statusMessage.textContent = message;
    statusMessage.className = `status-message ${type}`;
}

document.addEventListener('DOMContentLoaded', () => {
    requestGeolocation();
});

const cityInput = document.getElementById('city-input');
const citySuggestions = document.getElementById('city-suggestions');
const addCityBtn = document.getElementById('add-city-btn');
const updateBtn = document.getElementById('update-btn');
const cityError = document.getElementById('city-error');

function loadSavedCities() {
    const saved = localStorage.getItem('weatherCities');
    if (saved) {
        state.cities = JSON.parse(saved);
        state.cities.forEach(cityName => {
            fetchCoordinatesAndWeather(cityName);
        });
    }
}

async function fetchCoordinatesAndWeather(cityName) {
    showStatus(`Поиск координат для ${cityName}...`, 'loading');
    try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=ru&format=json`;
        const response = await fetch(url);
        const data = await response.json();

        if (!data.results || data.results.length === 0) {
            throw new Error('Город не найден');
        }

        const location = {
            name: data.results[0].name,
            lat: data.results[0].latitude,
            lon: data.results[0].longitude
        };

        await fetchWeather(location);
        saveCitiesToStorage();
    } catch (error) {
        showStatus(`Ошибка: ${error.message}. Проверьте название города.`, 'error');
    }
}

cityInput.addEventListener('input', (e) => {
    const value = e.target.value.trim().toLowerCase();
    cityError.textContent = '';
    citySuggestions.innerHTML = '';

    if (value.length < 2) {
        citySuggestions.style.display = 'none';
        return;
    }

    const matches = CITIES_LIST.filter(city => 
        city.toLowerCase().startsWith(value)
    );

    if (matches.length > 0) {
        citySuggestions.style.display = 'block';
        matches.forEach(match => {
            const li = document.createElement('li');
            li.textContent = match;
            li.addEventListener('click', () => {
                cityInput.value = match;
                citySuggestions.style.display = 'none';
                cityError.textContent = '';
            });
            citySuggestions.appendChild(li);
        });
    } else {
        citySuggestions.style.display = 'none';
    }
});

document.addEventListener('click', (e) => {
    if (!cityInput.contains(e.target) && !citySuggestions.contains(e.target)) {
        citySuggestions.style.display = 'none';
    }
});

addCityBtn.addEventListener('click', () => {
    const cityName = cityInput.value.trim();
    
    if (!cityName) {
        cityError.textContent = 'Введите название города';
        return;
    }

    if (!CITIES_LIST.includes(cityName)) {
        cityError.textContent = 'Города нет в списке поддерживаемых. Выберите из подсказок.';
        return;
    }

    if (state.cities.includes(cityName) || (state.currentLocation && state.currentLocation.name === cityName)) {
        cityError.textContent = 'Этот город уже добавлен';
        return;
    }

    state.cities.push(cityName);
    cityInput.value = '';
    citySuggestions.style.display = 'none';
    
    fetchCoordinatesAndWeather(cityName);
});

updateBtn.addEventListener('click', () => {
    showStatus('Обновление данных...', 'loading');
    
    weatherContainer.innerHTML = ''; 
    
    if (state.currentLocation) {
        fetchWeather(state.currentLocation);
    }
    
    state.cities.forEach(cityName => {
        fetchCoordinatesAndWeather(cityName);
    });
});

function saveCitiesToStorage() {
    localStorage.setItem('weatherCities', JSON.stringify(state.cities));
    if (state.currentLocation) {
        localStorage.setItem('weatherCurrent', JSON.stringify(state.currentLocation));
    }
}

function onGeolocationError(error) {
    let message = 'Геолокация недоступна. Пожалуйста, введите город вручную в форму выше.';
    showStatus(message, 'error');
}

document.addEventListener('DOMContentLoaded', () => {
    loadSavedCities();
    
    const savedCurrent = localStorage.getItem('weatherCurrent');
    if (!savedCurrent) {
        requestGeolocation();
    } else {
        state.currentLocation = JSON.parse(savedCurrent);
        fetchWeather(state.currentLocation);
    }
});
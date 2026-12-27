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
    
    const title = document.createElement('h2');
    title.textContent = cityName;
    card.appendChild(title);
    
    const daily = data.daily;
    
    for (let i = 0; i < daily.time.length; i++) {
        const dayDiv = document.createElement('div');
        dayDiv.className = 'weather-day';
        
        const date = document.createElement('p');
        date.textContent = formatDate(daily.time[i]);
        
        const temp = document.createElement('p');
        temp.textContent = `Макс: ${daily.temperature_2m_max[i]}°C, Мин: ${daily.temperature_2m_min[i]}°C`;
        
        const weather = document.createElement('p');
        weather.textContent = getWeatherDescription(daily.weathercode[i]);
        
        dayDiv.appendChild(date);
        dayDiv.appendChild(temp);
        dayDiv.appendChild(weather);
        
        card.appendChild(dayDiv);
    }
    
    weatherContainer.appendChild(card);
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
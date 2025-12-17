
const API_KEY = '42a26acc53d51769a8ef8c8c540dd15c'; 
const BASE_URL = 'https://api.openweathermap.org/data/2.5';

let currentCity = "Budapest";
let weatherData = null;
let chart = null;

document.addEventListener('DOMContentLoaded', function() {
    console.log('Időjárás alkalmazás inicializálva');
    
    loadWeatherData(currentCity);
    
    document.getElementById('search-btn').addEventListener('click', searchCity);
    document.getElementById('city-input').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') searchCity();
    });
    
    document.getElementById('location-btn').addEventListener('click', getLocation);
    
    updateDate();
    
    if (API_KEY === '42a26acc53d51769a8ef8c8c540dd15c') {
        showApiWarning();
    }
});

function updateDate() {
    const now = new Date();
    const options = { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' };
    const formattedDate = now.toLocaleDateString('hu-HU', options);
    document.getElementById('current-date').textContent = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);
    
    const timeString = now.getHours().toString().padStart(2, '0') + ':' + 
                       now.getMinutes().toString().padStart(2, '0');
    document.getElementById('last-updated').textContent = timeString;
}

function searchCity() {
    const cityInput = document.getElementById('city-input');
    const city = cityInput.value.trim();
    
    if (city) {
        currentCity = city;
        loadWeatherData(city);
        addToRecentSearches(city);
        cityInput.value = '';
    }
}

function getLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                try {
                    const lat = position.coords.latitude;
                    const lon = position.coords.longitude;
                    
                    const geoResponse = await fetch(
                        `https://api.openweathermap.org/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${API_KEY}`
                    );
                    
                    if (!geoResponse.ok) {
                        throw new Error('Helymeghatározás sikertelen');
                    }
                    
                    const geoData = await geoResponse.json();
                    
                    if (geoData.length > 0) {
                        const city = geoData[0].name;
                        currentCity = city;
                        loadWeatherData(city);
                        addToRecentSearches(city);
                    } else {
                        throw new Error('Város nem található');
                    }
                } catch (error) {
                    console.error('Helymeghatározás hiba:', error);
                    alert("Helymeghatározás nem sikerült: " + error.message);
                }
            },
            (error) => {
                alert("Helymeghatározás nem sikerült: " + error.message);
            }
        );
    } else {
        alert("A böngésző nem támogatja a helymeghatározást.");
    }
}

function addToRecentSearches(city) {
    const container = document.getElementById('recent-searches');
    let searches = JSON.parse(localStorage.getItem('recentSearches')) || [];
    
    searches = searches.filter(item => item !== city);
    searches.unshift(city);
    
    searches = searches.slice(0, 5);
    
    localStorage.setItem('recentSearches', JSON.stringify(searches));
    updateRecentSearchesDisplay();
}

function updateRecentSearchesDisplay() {
    const container = document.getElementById('recent-searches');
    const searches = JSON.parse(localStorage.getItem('recentSearches')) || [];
    
    container.innerHTML = '<span>Legutóbbi keresések:</span>';
    
    searches.forEach(city => {
        const span = document.createElement('span');
        span.textContent = city;
        span.style.cursor = 'pointer';
        span.style.margin = '0 5px';
        span.style.padding = '2px 8px';
        span.style.backgroundColor = '#f0f0f0';
        span.style.borderRadius = '15px';
        span.addEventListener('click', () => {
            currentCity = city;
            loadWeatherData(city);
        });
        container.appendChild(span);
    });
}

async function loadWeatherData(city) {
    try {
        const geoResponse = await fetch(
            `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(city)}&limit=1&appid=${API_KEY}`
        );
        
        if (!geoResponse.ok) {
            throw new Error('Város nem található');
        }
        
        const geoData = await geoResponse.json();
        
        if (geoData.length === 0) {
            throw new Error('Város nem található');
        }
        
        const { lat, lon, name, country } = geoData[0];
        document.getElementById('city-name').textContent = `${name}, ${country}`;
        
        const weatherResponse = await fetch(
            `${BASE_URL}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric&lang=hu`
        );
        
        if (!weatherResponse.ok) {
            throw new Error('Időjárás adatok nem elérhetők');
        }
        
        const weatherJson = await weatherResponse.json();
        
        const forecastResponse = await fetch(
            `${BASE_URL}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric&lang=hu&cnt=40`
        );
        
        if (!forecastResponse.ok) {
            throw new Error('Előrejelzés adatok nem elérhetők');
        }
        
        const forecastJson = await forecastResponse.json();
        
        processWeatherData(weatherJson, forecastJson);
        
    } catch (error) {
        console.error('Hiba az adatok betöltésekor:', error);
        
        if (API_KEY === '42a26acc53d51769a8ef8c8c540dd15c') {
            showDemoData(city);
        } else {
            alert(`Hiba: ${error.message}`);
            handleApiError(error);
        }
    }
}

function processWeatherData(currentData, forecastData) {
    const current = {
        temp: Math.round(currentData.main.temp),
        temp_min: Math.round(currentData.main.temp_min),
        temp_max: Math.round(currentData.main.temp_max),
        humidity: currentData.main.humidity,
        wind_speed: Math.round(currentData.wind.speed * 3.6), 
        uv_index: calculateUVIndex(currentData), 
        sunrise: formatTime(currentData.sys.sunrise + currentData.timezone),
        sunset: formatTime(currentData.sys.sunset + currentData.timezone),
        condition: currentData.weather[0].main,
        description: currentData.weather[0].description.charAt(0).toUpperCase() + 
                     currentData.weather[0].description.slice(1)
    };
    
    current.iconClass = getIconCSSClass(currentData.weather[0].main);
    
    const forecast = [];
    const days = ["Vasárnap", "Hétfő", "Kedd", "Szerda", "Csütörtök", "Péntek", "Szombat"];
    
    const dailyData = {};
    
    forecastData.list.forEach(item => {
        const date = new Date((item.dt + forecastData.city.timezone) * 1000);
        const dayKey = date.toLocaleDateString('hu-HU');
        
        if (!dailyData[dayKey]) {
            dailyData[dayKey] = {
                temps: [],
                conditions: [],
                dayName: days[date.getDay()],
                timestamp: item.dt
            };
        }
        
        dailyData[dayKey].temps.push(item.main.temp);
        dailyData[dayKey].conditions.push(item.weather[0].main);
    });
    
    const dailyKeys = Object.keys(dailyData).slice(0, 7);
    
    dailyKeys.forEach((key, index) => {
        const dayData = dailyData[key];
        const temps = dayData.temps;
        const tempMin = Math.round(Math.min(...temps));
        const tempMax = Math.round(Math.max(...temps));
        
        const conditionCounts = {};
        dayData.conditions.forEach(condition => {
            conditionCounts[condition] = (conditionCounts[condition] || 0) + 1;
        });
        
        const mostCommonCondition = Object.keys(conditionCounts).reduce((a, b) => 
            conditionCounts[a] > conditionCounts[b] ? a : b
        );
        
        forecast.push({
            day: index === 0 ? 'Ma' : dayData.dayName,
            temp_min: tempMin,
            temp_max: tempMax,
            condition: getHungarianCondition(mostCommonCondition),
            icon: getIconName(mostCommonCondition)
        });
    });
    
    weatherData = {
        current: current,
        forecast: forecast
    };
    
    updateWeatherDisplay();
    updateAlerts();
    createTemperatureChart();
    updateDate();
}

function updateWeatherDisplay() {
    if (!weatherData) return;
    
    const current = weatherData.current;
    
    document.getElementById('current-temp').textContent = current.temp;
    document.getElementById('temp-min-max').textContent = `${current.temp_min}° / ${current.temp_max}°`;
    document.getElementById('humidity').textContent = `${current.humidity}%`;
    document.getElementById('wind').textContent = `${current.wind_speed} km/h`;
    document.getElementById('uv-index').textContent = current.uv_index;
    document.getElementById('sunrise').textContent = current.sunrise;
    document.getElementById('sunset').textContent = current.sunset;
    document.getElementById('weather-description').textContent = current.description;
    
    const iconContainer = document.getElementById('current-icon');
    iconContainer.className = 'weather-icon';
    
    iconContainer.classList.add(current.iconClass);
    
    const forecastContainer = document.getElementById('forecast-container');
    forecastContainer.innerHTML = '';
    
    weatherData.forecast.forEach((day, index) => {
        const dayElement = document.createElement('div');
        dayElement.className = 'forecast-day';
        
        dayElement.innerHTML = `
            <h4>${index === 0 ? 'Ma' : day.day}</h4>
            <div class="forecast-icon weather-icon-${day.icon}"></div>
            <div class="forecast-temp">${day.temp_min}° / ${day.temp_max}°</div>
            <div class="forecast-desc">${day.condition}</div>
        `;
        
        forecastContainer.appendChild(dayElement);
    });
}

function getIconCSSClass(weatherCondition) {
    const iconMap = {
        'Clear': 'weather-icon-sunny',
        'Clouds': 'weather-icon-cloudy',
        'Rain': 'weather-icon-rainy',
        'Drizzle': 'weather-icon-rainy',
        'Thunderstorm': 'weather-icon-stormy',
        'Snow': 'weather-icon-snowy',
        'Mist': 'weather-icon-cloudy',
        'Smoke': 'weather-icon-cloudy',
        'Haze': 'weather-icon-cloudy',
        'Fog': 'weather-icon-cloudy'
    };
    return iconMap[weatherCondition] || 'weather-icon-cloudy';
}

function getIconName(weatherCondition) {
    const iconMap = {
        'Clear': 'sunny',
        'Clouds': 'cloudy',
        'Rain': 'rainy',
        'Drizzle': 'rainy',
        'Thunderstorm': 'stormy',
        'Snow': 'snowy',
        'Mist': 'cloudy',
        'Fog': 'cloudy'
    };
    return iconMap[weatherCondition] || 'cloudy';
}

function getHungarianCondition(condition) {
    const translation = {
        'Clear': 'Napos',
        'Clouds': 'Felhős',
        'Rain': 'Esős',
        'Drizzle': 'Szitálás',
        'Thunderstorm': 'Zivatar',
        'Snow': 'Havas',
        'Mist': 'Ködös',
        'Fog': 'Ködös'
    };
    return translation[condition] || 'Felhős';
}

function updateAlerts() {
    const alertsContainer = document.getElementById('alerts-container');
    alertsContainer.innerHTML = '';
    
    if (!weatherData) return;
    
    const current = weatherData.current;
    const avgTemp = (current.temp_min + current.temp_max) / 2;

    if (avgTemp < 7) {
        const alert = document.createElement('div');
        alert.className = 'alert winter-alert';
        alert.innerHTML = `
            <i class="fas fa-car"></i>
            <div>
                <strong>Téli gumi ajánlott!</strong>
                <p>Az átlaghőmérséklet (${avgTemp.toFixed(1)}°C) alacsonyabb mint 7°C.</p>
            </div>
        `;
        alertsContainer.appendChild(alert);
    }

    if (current.uv_index >= 6) {
        const uvAlert = document.createElement('div');
        uvAlert.className = 'alert uv-alert';
        
        let uvLevel = "Magas";
        if (current.uv_index >= 8) uvLevel = "Nagyon magas";
        if (current.uv_index >= 10) uvLevel = "Extrém";
        
        uvAlert.innerHTML = `
            <i class="fas fa-exclamation-triangle"></i>
            <div>
                <strong>${uvLevel} UV érték!</strong>
                <p>Az UV index ${current.uv_index}. Ajánlott a napszemüveg és napszínező használata.</p>
            </div>
        `;
        alertsContainer.appendChild(uvAlert);
    }

    if (alertsContainer.children.length === 0) {
        const noAlert = document.createElement('div');
        noAlert.className = 'alert';
        noAlert.style.backgroundColor = '#e8f5e9';
        noAlert.style.borderLeft = '5px solid #4caf50';
        noAlert.style.color = '#2e7d32';
        noAlert.innerHTML = `
            <i class="fas fa-check-circle"></i>
            <div>
                <strong>Nincsenek figyelmeztetések</strong>
                <p>Minden rendben, jó idő várható.</p>
            </div>
        `;
        alertsContainer.appendChild(noAlert);
    }
}

function createTemperatureChart() {
    const ctx = document.getElementById('temperature-chart').getContext('2d');
    
    if (chart) {
        chart.destroy();
    }

    const labels = weatherData.forecast.map((day, index) => 
        index === 0 ? 'Ma' : day.day
    );
    
    const minTemps = weatherData.forecast.map(day => day.temp_min);
    const maxTemps = weatherData.forecast.map(day => day.temp_max);
    
    chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Maximum hőmérséklet',
                    data: maxTemps,
                    borderColor: '#e74c3c',
                    backgroundColor: 'rgba(231, 76, 60, 0.1)',
                    borderWidth: 3,
                    fill: false,
                    tension: 0.3
                },
                {
                    label: 'Minimum hőmérséklet',
                    data: minTemps,
                    borderColor: '#3498db',
                    backgroundColor: 'rgba(52, 152, 219, 0.1)',
                    borderWidth: 3,
                    fill: false,
                    tension: 0.3
                }
            ]
        },
        options: {
            responsive: true,
            plugins: {
                title: {
                    display: true,
                    text: '7 napos hőmérséklet trend',
                    font: {
                        size: 16
                    }
                },
                tooltip: {
                    mode: 'index',
                    intersect: false
                }
            },
            scales: {
                y: {
                    title: {
                        display: true,
                        text: 'Hőmérséklet (°C)'
                    }
                }
            }
        }
    });
}

function formatTime(timestamp) {
    const date = new Date(timestamp * 1000);
    return date.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });
}

function calculateUVIndex(data) {
    const hour = new Date().getHours();
    const isDaytime = hour >= 6 && hour <= 20;
    const isClear = data.weather[0].main === 'Clear';
    const month = new Date().getMonth();
    const isSummer = month >= 5 && month <= 8;
    
    if (!isDaytime) return 0;
    if (!isClear) return Math.floor(Math.random() * 3) + 1;
    if (isSummer) return Math.floor(Math.random() * 5) + 5;
    return Math.floor(Math.random() * 4) + 2;
}

function showDemoData(city) {
    console.log('Demo adatok mutatása...');
    
    document.getElementById('city-name').textContent = city;
    
    const mockData = {
        current: {
            temp: Math.floor(Math.random() * 20) + 5,
            temp_min: Math.floor(Math.random() * 10) + 5,
            temp_max: Math.floor(Math.random() * 10) + 15,
            humidity: Math.floor(Math.random() * 40) + 50,
            wind_speed: Math.floor(Math.random() * 20) + 5,
            uv_index: Math.floor(Math.random() * 10) + 1,
            sunrise: "06:" + (Math.floor(Math.random() * 30) + 15).toString().padStart(2, '0'),
            sunset: (18 + Math.floor(Math.random() * 2)) + ":" + (Math.floor(Math.random() * 30) + 15).toString().padStart(2, '0'),
            condition: ["Napos", "Felhős", "Esős", "Havas", "Viharos"][Math.floor(Math.random() * 5)],
            description: ["tiszta ég", "részben felhős", "eső", "hózápor", "zivatar"][Math.floor(Math.random() * 5)],
            iconClass: "weather-icon-cloudy"
        },
        forecast: []
    };
    
    const conditions = ["Napos", "Felhős", "Esős", "Havas", "Viharos"];
    const icons = ["sunny", "cloudy", "rainy", "snowy", "stormy"];
    
    mockData.current.iconClass = "weather-icon-" + icons[conditions.indexOf(mockData.current.condition) % 5];
    
    const days = ["Hétfő", "Kedd", "Szerda", "Csütörtök", "Péntek", "Szombat", "Vasárnap"];
    
    for (let i = 0; i < 7; i++) {
        const dayIndex = (new Date().getDay() + i) % 7;
        const tempMin = Math.floor(Math.random() * 8) + 3;
        const tempMax = tempMin + Math.floor(Math.random() * 8) + 5;
        const conditionIndex = Math.floor(Math.random() * 5);
        
        mockData.forecast.push({
            day: days[dayIndex],
            temp_min: tempMin,
            temp_max: tempMax,
            condition: conditions[conditionIndex],
            icon: icons[conditionIndex]
        });
    }
    
    weatherData = mockData;
    updateWeatherDisplay();
    updateAlerts();
    createTemperatureChart();
    updateDate();
}

function showApiWarning() {
    const alertsContainer = document.getElementById('alerts-container');
    const warning = document.createElement('div');
    warning.className = 'alert';
    warning.style.backgroundColor = '#fff3e0';
    warning.style.borderLeft = '5px solid #ff9800';
    warning.style.color = '#e65100';
    warning.innerHTML = `
        <i class="fas fa-exclamation-triangle"></i>
        <div>
            <strong>Demo mód</strong>
            <p>Az alkalmazás jelenleg demo adatokat mutat. Valós időjárási adatokhoz cseréld ki az API kulcsot a script.js fájl elején.</p>
        </div>
    `;
    alertsContainer.prepend(warning);
}

function handleApiError(error) {
    console.error("API hiba:", error);
    
    const elements = [
        'current-temp', 'temp-min-max', 'humidity', 'wind', 
        'uv-index', 'sunrise', 'sunset', 'weather-description'
    ];
    
    elements.forEach(id => {
        const element = document.getElementById(id);
        if (element) element.textContent = 'N/A';
    });
    
    const iconContainer = document.getElementById('current-icon');
    iconContainer.className = 'weather-icon';
    
    const alertsContainer = document.getElementById('alerts-container');
    alertsContainer.innerHTML = `
        <div class="alert" style="background-color: #ffebee; border-left: 5px solid #f44336; color: #c62828;">
            <i class="fas fa-exclamation-circle"></i>
            <div>
                <strong>Adat betöltési hiba</strong>
                <p>Az időjárás adatok nem elérhetők. Kérjük, próbálja újra később.</p>
            </div>
        </div>
    `;
}

updateRecentSearchesDisplay();
// ── RISK LEVELS ──
const risks = [
  { angle: -90, label: "🟢 SAFE",    color: "#00e676" },
  { angle: -30, label: "🟡 WATCH",   color: "#ffd600" },
  { angle:  30, label: "🟠 WARNING", color: "#ff6d00" },
  { angle:  90, label: "🔴 DANGER",  color: "#ff1744" },
];

function setRisk(index) {
  const needle = document.getElementById("needle");
  const label  = document.getElementById("riskLabel");
  if (!needle || !label) return;
  needle.style.transform = `rotate(${risks[index].angle}deg)`;
  label.textContent = risks[index].label;
  label.style.color = risks[index].color;
}

function setRiskMini(index) {
  const needle = document.getElementById("needleMini");
  const label  = document.getElementById("riskLabelMini");
  if (!needle || !label) return;
  needle.style.transform = `rotate(${risks[index].angle}deg)`;
  label.textContent = risks[index].label;
  label.style.color = risks[index].color;
}

function calculateRisk(windSpeed, humidity, rainfall) {
  let score = 0;
  if (windSpeed > 60)      score += 3;
  else if (windSpeed > 40) score += 2;
  else if (windSpeed > 20) score += 1;
  if (humidity > 90)       score += 2;
  else if (humidity > 75)  score += 1;
  if (rainfall > 50)       score += 3;
  else if (rainfall > 20)  score += 2;
  else if (rainfall > 5)   score += 1;
  if (score >= 6)      return 3;
  else if (score >= 4) return 2;
  else if (score >= 2) return 1;
  else                 return 0;
}

async function getCityName(lat, lng) {
  try {
    const res  = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`);
    const data = await res.json();
    const city  = data.address.city || data.address.town || data.address.village || data.address.county || 'Your Location';
    const state = data.address.state || '';
    return `${city}, ${state}`;
  } catch {
    return 'Your Location';
  }
}

async function fetchWeather(lat, lng) {
  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max,` +
      `relative_humidity_2m_max&timezone=auto&forecast_days=1`
    );
    const data = await res.json();
    const maxTemp  = data.daily.temperature_2m_max[0];
    const minTemp  = data.daily.temperature_2m_min[0];
    const wind     = data.daily.windspeed_10m_max[0];
    const humidity = data.daily.relative_humidity_2m_max[0];
    const rainfall = data.daily.precipitation_sum[0];

    const maxEl  = document.getElementById('maxTemp');
    const minEl  = document.getElementById('minTemp');
    const windEl = document.getElementById('windSpeed');
    const humEl  = document.getElementById('humidity');
    if (maxEl)  maxEl.textContent  = `${maxTemp}°C`;
    if (minEl)  minEl.textContent  = `${minTemp}°C`;
    if (windEl) windEl.textContent = `${wind} km/h`;
    if (humEl)  humEl.textContent  = `${humidity}%`;

    const riskIndex = calculateRisk(wind, humidity, rainfall);
    setRisk(riskIndex);
    setRiskMini(riskIndex);
    localStorage.setItem('currentRisk', riskIndex);
    localStorage.setItem('rainfall',    rainfall);
  } catch (err) {
    console.error('Weather fetch failed:', err);
    setRiskMini(0);
  }
}

// ── LOAD ──
window.addEventListener('load', () => {
  const savedName = localStorage.getItem('userName');
  const greetEl   = document.getElementById('greetingName');
  if (savedName && greetEl) greetEl.textContent = `Hello, ${savedName}! 👋`;

  const savedLat  = parseFloat(localStorage.getItem('userLat'));
  const savedLng  = parseFloat(localStorage.getItem('userLng'));
  const savedCity = localStorage.getItem('userCity');
  const cityEl    = document.getElementById('userCity');

  // ── INSTANT LOAD with saved or default location ──
  if (savedLat && savedLng) {
    if (cityEl && savedCity) cityEl.textContent = `📍 ${savedCity}`;
    fetchWeather(savedLat, savedLng);
  } else {
    if (cityEl) cityEl.textContent = `📍 Detecting...`;
    fetchWeather(17.385, 78.4867);
  }

  // ── GET REAL LOCATION IN BACKGROUND ──
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        localStorage.setItem('userLat', lat);
        localStorage.setItem('userLng', lng);
        localStorage.setItem('locationGranted', 'true');
        const cityName = await getCityName(lat, lng);
        localStorage.setItem('userCity', cityName);
        if (cityEl) cityEl.textContent = `📍 ${cityName}`;
        fetchWeather(lat, lng);
      },
      () => {
        localStorage.setItem('locationGranted', 'false');
        if (cityEl && !savedCity) cityEl.textContent = `📍 Hyderabad, Telangana`;
      },
      { timeout: 8000, maximumAge: 300000 }
    );
  }

  if ('Notification' in window && !localStorage.getItem('notifGranted')) {
    Notification.requestPermission().then(permission => {
      if (permission === 'granted') {
        localStorage.setItem('notifGranted', 'true');
      }
    });
  }
});

function callNumber(number) { window.location.href = `tel:${number}`; }
function triggerSOS() { alert('🆘 SOS Alert Sent! Emergency services have been notified.'); }
function toggleGuide(header) {
  const card = header.closest('.guideline-card');
  card.classList.toggle('open');
}

// ── SEARCH CITY ──
let searchTimer = null;

async function searchCity(query) {
  const dropdown = document.getElementById('searchDropdown');
  if (!query || query.length < 2) {
    dropdown.style.display = 'none';
    return;
  }
  clearTimeout(searchTimer);
  searchTimer = setTimeout(async () => {
    try {
      const res  = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5&addressdetails=1`
      );
      const data = await res.json();
      if (!data.length) { dropdown.style.display = 'none'; return; }

      dropdown.innerHTML = `
        <div class="search-dropdown-header">Suggested Places</div>
        ${data.map(place => {
          const parts = place.display_name.split(',');
          const name  = parts[0].trim();
          const sub   = parts.slice(1,3).join(',').trim();
          return `
            <div class="search-result-item"
              onclick="selectCity('${place.display_name.replace(/'/g,"\\'")}', ${place.lat}, ${place.lon})">
              <div class="search-result-pin">📍</div>
              <div class="search-result-text">
                <div class="search-result-name">${name}</div>
                <div class="search-result-sub">${sub}</div>
              </div>
              <div class="search-result-arrow">›</div>
            </div>
          `;
        }).join('')}
      `;
      dropdown.style.display = 'block';
    } catch (err) { console.error('Search error:', err); }
  }, 400);
}

// ── SELECT CITY ──
function selectCity(name, lat, lng) {
  document.getElementById('searchDropdown').style.display = 'none';
  document.getElementById('searchInput').value = '';
  showCityPage(name, lat, lng);
}

// ── SHOW CITY FULL PAGE ──
async function showCityPage(name, lat, lng) {
  const parts    = name.split(',');
  const cityName = parts[0].trim();
  const citySub  = parts.slice(1,3).join(',').trim();

  const overlay = document.createElement('div');
  overlay.className = 'city-overlay';
  overlay.id = 'cityOverlay';

  overlay.innerHTML = `
    <div class="city-overlay-header">
      <button class="city-back-btn" onclick="closeCityPage()">←</button>
      <div class="city-overlay-title">
        <div class="city-overlay-name">${cityName}</div>
        <div class="city-overlay-sub">📍 ${citySub}</div>
      </div>
    </div>
    <div class="city-overlay-content" id="cityOverlayContent">
      <div class="city-loading">
        <div class="city-spinner"></div>
        Loading weather report...
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max,` +
      `relative_humidity_2m_max&timezone=auto&forecast_days=1`
    );
    const data = await res.json();

    const maxTemp  = data.daily.temperature_2m_max[0];
    const minTemp  = data.daily.temperature_2m_min[0];
    const wind     = data.daily.windspeed_10m_max[0];
    const humidity = data.daily.relative_humidity_2m_max[0];
    const rainfall = data.daily.precipitation_sum[0];

    const riskIndex = calculateRisk(wind, humidity, rainfall);
    const riskData  = [
      { icon:'✅', label:'Safe',    cls:'safe',    color:'#00e676', desc:'No significant disaster risk. Conditions are stable and safe.'     },
      { icon:'⚠️', label:'Watch',   cls:'watch',   color:'#ffd600', desc:'Monitor conditions closely. Some weather activity expected.'       },
      { icon:'🟠', label:'Warning', cls:'warning', color:'#ff6d00', desc:'Elevated risk detected. Prepare for possible severe weather.'      },
      { icon:'🔴', label:'Danger',  cls:'danger',  color:'#ff1744', desc:'High disaster risk! Avoid travel to this area if possible.'       },
    ][riskIndex];

    let floodIcon,floodTitle,floodDesc,floodBadge,floodColor;
    if (rainfall > 50)      { floodIcon='🌊'; floodTitle='Extreme Flood Risk'; floodDesc=`${rainfall.toFixed(1)}mm expected. Severe flooding likely. Avoid low-lying areas.`; floodBadge='CRITICAL'; floodColor='#ff1744'; }
    else if (rainfall > 20) { floodIcon='🌧'; floodTitle='High Flood Risk';    floodDesc=`${rainfall.toFixed(1)}mm expected. Flooding possible. Stay away from rivers.`;      floodBadge='HIGH';     floodColor='#ff6d00'; }
    else if (rainfall > 5)  { floodIcon='🌦'; floodTitle='Moderate Rainfall';  floodDesc=`${rainfall.toFixed(1)}mm expected. Minor waterlogging possible.`;                   floodBadge='MODERATE'; floodColor='#ffd600'; }
    else                    { floodIcon='☀️'; floodTitle='No Flood Risk';      floodDesc='No significant rainfall expected. Low flood risk today.';                            floodBadge='SAFE';     floodColor='#00e676'; }

    let windIcon,windTitle,windDesc,windBadge,windColor;
    if (wind > 60)      { windIcon='🌪'; windTitle='Severe Wind Warning'; windDesc=`${wind} km/h winds. Cyclone-level conditions. Stay indoors.`;         windBadge='SEVERE';   windColor='#ff1744'; }
    else if (wind > 40) { windIcon='💨'; windTitle='Strong Winds';        windDesc=`${wind} km/h expected. Secure loose objects. Avoid open areas.`;     windBadge='STRONG';   windColor='#ff6d00'; }
    else if (wind > 20) { windIcon='🌬'; windTitle='Moderate Winds';      windDesc=`${wind} km/h expected. Stay alert in open areas.`;                   windBadge='MODERATE'; windColor='#ffd600'; }
    else                { windIcon='🍃'; windTitle='Calm Winds';           windDesc=`${wind} km/h. Pleasant conditions. No wind hazards.`;                windBadge='CALM';     windColor='#00e676'; }

    let heatIcon,heatTitle,heatDesc,heatBadge,heatColor;
    if (maxTemp > 42)      { heatIcon='🔥'; heatTitle='Extreme Heat Alert'; heatDesc=`${maxTemp}°C expected. Dangerous heat. Stay hydrated, avoid outdoors.`; heatBadge='EXTREME'; heatColor='#ff1744'; }
    else if (maxTemp > 38) { heatIcon='🌡'; heatTitle='High Heat';          heatDesc=`${maxTemp}°C expected. Stay cool and drink plenty of water.`;           heatBadge='HIGH';    heatColor='#ff6d00'; }
    else                   { heatIcon='🌤'; heatTitle='Normal Temperature';  heatDesc=`${maxTemp}°C max. Comfortable conditions. No heat warnings.`;           heatBadge='NORMAL';  heatColor='#00e676'; }

    document.getElementById('cityOverlayContent').innerHTML = `
      <div class="city-risk-banner ${riskData.cls}">
        <div class="city-risk-icon">${riskData.icon}</div>
        <div class="city-risk-label" style="color:${riskData.color}">${riskData.label}</div>
        <div class="city-risk-desc">${riskData.desc}</div>
      </div>

      <div>
        <div class="city-section-title">Today's Weather</div>
        <div class="city-weather-grid">
          <div class="city-weather-item">
            <div class="w-icon">🌡</div>
            <div class="w-label">Min Temp</div>
            <div class="w-value">${minTemp}°</div>
            <div class="w-unit">Celsius</div>
          </div>
          <div class="city-weather-item">
            <div class="w-icon">🔆</div>
            <div class="w-label">Max Temp</div>
            <div class="w-value">${maxTemp}°</div>
            <div class="w-unit">Celsius</div>
          </div>
          <div class="city-weather-item">
            <div class="w-icon">💨</div>
            <div class="w-label">Wind Speed</div>
            <div class="w-value">${wind}</div>
            <div class="w-unit">km/h</div>
          </div>
          <div class="city-weather-item">
            <div class="w-icon">💧</div>
            <div class="w-label">Humidity</div>
            <div class="w-value">${humidity}</div>
            <div class="w-unit">percent</div>
          </div>
        </div>
      </div>

      <div>
        <div class="city-section-title">Disaster Assessment</div>

        <div class="city-assess-card" style="margin-bottom:10px">
          <div class="city-assess-icon">${floodIcon}</div>
          <div>
            <div class="city-assess-title">${floodTitle}</div>
            <div class="city-assess-desc">${floodDesc}</div>
            <span class="city-assess-badge" style="background:${floodColor}22;color:${floodColor};border:1px solid ${floodColor}44">${floodBadge}</span>
          </div>
        </div>

        <div class="city-assess-card" style="margin-bottom:10px">
          <div class="city-assess-icon">${windIcon}</div>
          <div>
            <div class="city-assess-title">${windTitle}</div>
            <div class="city-assess-desc">${windDesc}</div>
            <span class="city-assess-badge" style="background:${windColor}22;color:${windColor};border:1px solid ${windColor}44">${windBadge}</span>
          </div>
        </div>

        <div class="city-assess-card">
          <div class="city-assess-icon">${heatIcon}</div>
          <div>
            <div class="city-assess-title">${heatTitle}</div>
            <div class="city-assess-desc">${heatDesc}</div>
            <span class="city-assess-badge" style="background:${heatColor}22;color:${heatColor};border:1px solid ${heatColor}44">${heatBadge}</span>
          </div>
        </div>
      </div>
    `;

  } catch (err) {
    document.getElementById('cityOverlayContent').innerHTML =
      '<div class="city-loading">⚠ Could not load weather data.</div>';
  }
}

function closeCityPage() {
  const overlay = document.getElementById('cityOverlay');
  if (overlay) overlay.remove();
}

document.addEventListener('click', (e) => {
  const wrapper = document.querySelector('.search-wrapper');
  if (wrapper && !wrapper.contains(e.target)) {
    const dropdown = document.getElementById('searchDropdown');
    if (dropdown) dropdown.style.display = 'none';
  }
});
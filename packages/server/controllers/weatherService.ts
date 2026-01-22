import axios from 'axios';

const WEATHER_API_KEY = process.env.OPENWEATHER_API_KEY;
const BASE_URL = 'https://api.openweathermap.org/data/2.5/weather';

export async function getWeather(city: string, prompt?: string): Promise<string> {
  if (!WEATHER_API_KEY) {
    console.error("Weather API key is missing!");
    return "Weather API key is missing!";
  }

  try {
    console.log("Fetching weather for city:", city);

    const { data } = await axios.get(BASE_URL, {
      params: {
        q: city,
        appid: WEATHER_API_KEY,
        units: 'metric', // מעלות צלזיוס
      },
    });

    console.log("Weather API response:", data);

    const temp = data.main.temp;             // הטמפרטורה
    const desc = data.weather[0].description; // תיאור מזג האוויר

    // המלצות על לבוש אם המשתמש שואל
    let advice = '';
    if (prompt && (prompt.includes("מעיל") || prompt.toLowerCase().includes("coat"))) {
      if (temp < 10) advice = " כדאי לקחת מעיל חם.";
      else if (temp < 20) advice = " אולי כדאי לקחת מעיל קל.";
      else advice = " כנראה שלא צריך מעיל.";
    }

    return `${temp}°C, ${desc}.${advice}`;
  } catch (error: any) {
    console.error('Weather API error:', error.response?.data || error.message);
    return 'Cannot get weather now';
  }
}

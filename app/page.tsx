"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

interface GeocodingResult {
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

interface WeatherCondition {
  label: string;
  icon: string;
}

interface ForecastDay {
  date: string;
  maxTemp: number;
  minTemp: number;
  label: string;
  icon: string;
}

interface WeatherData {
  location: {
    name: string;
    region: string;
    country: string;
  };
  current: {
    temperature: number;
    feelsLike: number;
    humidity: number;
    windSpeed: number;
    condition: string;
    icon: string;
  };
  forecast: ForecastDay[];
}

const QUICK_CITIES = ["London", "New York", "Tokyo", "Mumbai"];

const WEATHER_CODE_MAP: Record<number, WeatherCondition> = {
  0: { label: "Clear sky", icon: "sun" },
  1: { label: "Mainly clear", icon: "sun" },
  2: { label: "Partly cloudy", icon: "cloud-sun" },
  3: { label: "Overcast", icon: "cloud" },
  45: { label: "Fog", icon: "fog" },
  48: { label: "Rime fog", icon: "fog" },
  51: { label: "Light drizzle", icon: "rain" },
  53: { label: "Drizzle", icon: "rain" },
  55: { label: "Dense drizzle", icon: "rain" },
  61: { label: "Slight rain", icon: "rain" },
  63: { label: "Moderate rain", icon: "rain" },
  65: { label: "Heavy rain", icon: "rain" },
  71: { label: "Slight snow", icon: "snow" },
  73: { label: "Moderate snow", icon: "snow" },
  75: { label: "Heavy snow", icon: "snow" },
  80: { label: "Rain showers", icon: "rain" },
  81: { label: "Moderate showers", icon: "rain" },
  82: { label: "Violent showers", icon: "rain" },
  95: { label: "Thunderstorm", icon: "storm" },
  96: { label: "Thunderstorm & hail", icon: "storm" },
  99: { label: "Severe thunderstorm", icon: "storm" },
};

const ICON_EMOJI: Record<string, string> = {
  sun: "☀️",
  "cloud-sun": "⛅",
  cloud: "☁️",
  fog: "🌫️",
  rain: "🌧️",
  snow: "❄️",
  storm: "⛈️",
};

function describeWeather(code: number): WeatherCondition {
  return WEATHER_CODE_MAP[code] ?? { label: "Cloudy", icon: "cloud" };
}

function formatTemp(celsius: number, unit: "C" | "F") {
  return unit === "C" ? celsius : Math.round((celsius * 9) / 5 + 32);
}

function formatDay(dateStr: string, index: number) {
  if (index === 0) return "Today";
  const date = new Date(`${dateStr}T00:00:00`);
  return date.toLocaleDateString("en-US", { weekday: "short" });
}

async function fetchCityWeather(
  city: string
): Promise<{ data?: WeatherData; error?: string }> {
  try {
    const geoUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
    geoUrl.searchParams.set("name", city);
    geoUrl.searchParams.set("count", "1");
    geoUrl.searchParams.set("language", "en");
    geoUrl.searchParams.set("format", "json");

    const geoRes = await fetch(geoUrl.toString());
    if (!geoRes.ok) {
      return { error: "Failed to look up city." };
    }

    const geoData = (await geoRes.json()) as { results?: GeocodingResult[] };
    const location = geoData.results?.[0];

    if (!location) {
      return { error: `No weather data found for "${city}".` };
    }

    const forecastUrl = new URL("https://api.open-meteo.com/v1/forecast");
    forecastUrl.searchParams.set("latitude", String(location.latitude));
    forecastUrl.searchParams.set("longitude", String(location.longitude));
    forecastUrl.searchParams.set(
      "current",
      "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m"
    );
    forecastUrl.searchParams.set(
      "daily",
      "weather_code,temperature_2m_max,temperature_2m_min"
    );
    forecastUrl.searchParams.set("timezone", "auto");
    forecastUrl.searchParams.set("forecast_days", "5");

    const weatherRes = await fetch(forecastUrl.toString());
    if (!weatherRes.ok) {
      return { error: "Failed to fetch weather forecast." };
    }

    const weatherData = await weatherRes.json();
    const current = weatherData.current;
    const daily = weatherData.daily;
    const currentCondition = describeWeather(current.weather_code);

    const forecast: ForecastDay[] = (daily.time as string[]).map(
      (date, idx) => ({
        date,
        maxTemp: Math.round(daily.temperature_2m_max[idx]),
        minTemp: Math.round(daily.temperature_2m_min[idx]),
        ...describeWeather(daily.weather_code[idx]),
      })
    );

    return {
      data: {
        location: {
          name: location.name,
          region: location.admin1 ?? "",
          country: location.country ?? "",
        },
        current: {
          temperature: Math.round(current.temperature_2m),
          feelsLike: Math.round(current.apparent_temperature),
          humidity: current.relative_humidity_2m,
          windSpeed: Math.round(current.wind_speed_10m),
          condition: currentCondition.label,
          icon: currentCondition.icon,
        },
        forecast,
      },
    };
  } catch {
    return { error: "Network error while fetching weather." };
  }
}

export default function Home() {
  const [query, setQuery] = useState("London");
  const [unit, setUnit] = useState<"C" | "F">("C");
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const applyResult = useCallback(
    (result: { data?: WeatherData; error?: string }) => {
      if (result.error) {
        setError(result.error);
        setWeather(null);
      } else if (result.data) {
        setError(null);
        setWeather(result.data);
      }
      setLoading(false);
    },
    []
  );

  const searchWeather = useCallback(
    async (city: string) => {
      const trimmed = city.trim();
      if (!trimmed) return;

      setLoading(true);
      setError(null);
      const result = await fetchCityWeather(trimmed);
      applyResult(result);
    },
    [applyResult]
  );

  useEffect(() => {
    let cancelled = false;
    fetchCityWeather("London").then((result) => {
      if (!cancelled) applyResult(result);
    });
    return () => {
      cancelled = true;
    };
  }, [applyResult]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    searchWeather(query);
  }

  function handleQuickCity(city: string) {
    setQuery(city);
    searchWeather(city);
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-sky-100 via-blue-50 to-indigo-100 px-4 py-10 text-slate-800 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950 dark:text-slate-100">
      <div className="mx-auto max-w-xl">
        <header className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Weather</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Simple 5-day forecast via Open-Meteo API
            </p>
          </div>
          <button
            type="button"
            onClick={() => setUnit((prev) => (prev === "C" ? "F" : "C"))}
            className="rounded-xl border border-slate-200 bg-white/80 px-3 py-1.5 text-sm font-medium shadow-sm transition hover:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:hover:bg-slate-800"
          >
            °{unit}
          </button>
        </header>

        <form onSubmit={handleSubmit} className="mb-4 flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search city (e.g. Paris, Tokyo)..."
            aria-label="City name"
            className="flex-1 rounded-xl border border-slate-200 bg-white/90 px-4 py-2.5 text-sm shadow-sm outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-200 dark:border-slate-700 dark:bg-slate-800/90 dark:focus:border-sky-500 dark:focus:ring-sky-900"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-sky-700 disabled:opacity-60"
          >
            {loading ? "Loading..." : "Search"}
          </button>
        </form>

        <div className="mb-6 flex flex-wrap gap-2">
          {QUICK_CITIES.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => handleQuickCity(city)}
              className="rounded-full border border-slate-200 bg-white/70 px-3 py-1 text-xs font-medium text-slate-600 transition hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {city}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
            {error}
          </div>
        )}

        {loading && !weather && !error && (
          <div className="rounded-2xl border border-white/60 bg-white/75 p-6 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/75">
            <div className="animate-pulse space-y-4">
              <div className="h-6 w-40 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-14 w-28 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="grid grid-cols-3 gap-3">
                <div className="h-16 rounded-xl bg-slate-200 dark:bg-slate-700" />
                <div className="h-16 rounded-xl bg-slate-200 dark:bg-slate-700" />
                <div className="h-16 rounded-xl bg-slate-200 dark:bg-slate-700" />
              </div>
            </div>
          </div>
        )}

        {weather && (
          <section className="space-y-4">
            <div className="rounded-2xl border border-white/60 bg-white/80 p-6 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold">
                    {weather.location.name}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {[weather.location.region, weather.location.country]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
                <span className="text-4xl" aria-hidden="true">
                  {ICON_EMOJI[weather.current.icon] ?? "☁️"}
                </span>
              </div>

              <div className="mt-5 flex items-baseline gap-3">
                <span className="text-5xl font-bold tracking-tight">
                  {formatTemp(weather.current.temperature, unit)}°{unit}
                </span>
                <span className="text-base font-medium text-slate-600 dark:text-slate-300">
                  {weather.current.condition}
                </span>
              </div>

              <div className="mt-6 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-slate-100/80 p-3 dark:bg-slate-800/70">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Feels like
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {formatTemp(weather.current.feelsLike, unit)}°{unit}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-100/80 p-3 dark:bg-slate-800/70">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Humidity
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {weather.current.humidity}%
                  </p>
                </div>
                <div className="rounded-xl bg-slate-100/80 p-3 dark:bg-slate-800/70">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Wind
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {weather.current.windSpeed} km/h
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                5-Day Forecast
              </h3>
              <div className="grid grid-cols-5 gap-2 text-center">
                {weather.forecast.map((day, idx) => (
                  <div
                    key={day.date}
                    className="rounded-xl bg-slate-100/70 px-2 py-3 dark:bg-slate-800/60"
                  >
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {formatDay(day.date, idx)}
                    </p>
                    <p className="my-2 text-xl" aria-hidden="true">
                      {ICON_EMOJI[day.icon] ?? "☁️"}
                    </p>
                    <p className="text-xs font-semibold">
                      {formatTemp(day.maxTemp, unit)}°
                      <span className="ml-1 font-normal text-slate-400">
                        {formatTemp(day.minTemp, unit)}°
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

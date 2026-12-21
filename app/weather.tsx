import { useEffect, useState } from "react";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  CloudHail,
  MapPin,
  Moon,
  Sun,
  Thermometer,
  CloudOff,
} from "lucide-react";
import { weatherLocation } from "../lib/client";

export function conditions(code: number, night: boolean) {
  if (code === 0) return { icon: night ? Moon : Sun, label: "Clear" };
  if (code === 1 || code === 2)
    return {
      icon: night ? CloudMoon : CloudSun,
      label: code === 1 ? "Mainly clear" : "Partly cloudy",
    };
  if (code === 3) return { icon: Cloud, label: "Overcast" };
  if ([45, 48].includes(code)) return { icon: CloudFog, label: "Fog" };
  if ([51, 53, 55, 56, 57].includes(code))
    return {
      icon: CloudDrizzle,
      label: code >= 56 ? "Freezing drizzle" : "Drizzle",
    };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code))
    return {
      icon: CloudRain,
      label: code >= 80 ? "Showers" : code >= 66 ? "Freezing rain" : "Rain",
    };
  if ([71, 73, 75, 77, 85, 86].includes(code))
    return { icon: CloudSnow, label: "Snow" };
  if ([96, 99].includes(code))
    return { icon: CloudHail, label: "Thunderstorms with hail" };
  if ([95, 97].includes(code))
    return { icon: CloudLightning, label: "Thunderstorms" };
  return { icon: Thermometer, label: "Current temperature" };
}

type Reading = { temperature_2m: number; weather_code: number; is_day: number };
const interval = 15 * 60_000;

export function Weather({
  geo,
  city,
  demo,
  open,
}: {
  geo: boolean;
  city: string;
  demo: boolean;
  open: () => void;
}) {
  const [reading, setReading] = useState<Reading | null>();
  useEffect(() => {
    setReading(undefined);
    if (!geo && !city) return;
    let last = 0;
    let active: AbortController | undefined;
    async function refresh() {
      if (document.hidden || Date.now() - last < interval) return;
      last = Date.now();
      const controller = new AbortController();
      active = controller;
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const { lat, lon } = await weatherLocation(
          geo,
          city,
          controller.signal,
        );
        const params = new URLSearchParams({
          latitude: lat.toFixed(2),
          longitude: lon.toFixed(2),
          current: "temperature_2m,weather_code,is_day",
          temperature_unit: "fahrenheit",
        });
        const res = await fetch(
          "https://api.open-meteo.com/v1/forecast?" + params,
          { signal: controller.signal },
        );
        const current = res.ok && (await res.json()).current;
        if (active === controller)
          setReading(Number.isFinite(current?.temperature_2m) ? current : null);
      } catch {
        if (active === controller) setReading(null);
      } finally {
        clearTimeout(timeout);
      }
    }
    const timer = setTimeout(refresh, geo ? 0 : 600);
    const tick = setInterval(refresh, interval + 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", refresh);
      const previous = active;
      active = undefined;
      previous?.abort();
    };
  }, [geo, city]);
  const unset = !geo && !city;
  const current = unset
    ? demo
      ? { temperature_2m: 64, weather_code: 2, is_day: 1 }
      : null
    : reading;
  const { icon: Icon, label } = current
    ? conditions(current.weather_code, current.is_day === 0)
    : unset
      ? { icon: MapPin, label: "Set location" }
      : current === null
        ? { icon: CloudOff, label: "Forecast unavailable" }
        : { icon: Thermometer, label: "Checking weather" };
  const text = current
    ? Math.round(current.temperature_2m) + "°F"
    : unset
      ? "Set location"
      : current === null
        ? "N/A"
        : "…";
  const description =
    (current ? text + ", " : "") + label + ". Open weather settings";
  return (
    <button
      className="weather"
      onClick={open}
      aria-label={description}
      title={description}
    >
      <Icon aria-hidden />
      {text}
      {current && <span className="desktop">{label}</span>}
    </button>
  );
}

export interface WeatherSummaryInput {
  current_weather: { temperature: number; weathercode: number; windspeed: number; winddirection: number };
  daily: {
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    uv_index_max: number[];
    weathercode: number[];
  };
  hourly: { relativehumidity_2m: number[]; precipitation: number[]; precipitation_probability: number[] };
}

const PROMPT = `你是一位用繁體中文播報天氣的助手。根據下面的天氣數據,用口語、適合朗讀的方式,
告訴聽的人今天要準備或注意什麼。

要求:
- 只用繁體中文,語氣親切自然,像在跟朋友說話。
- 控制在 150 字以內,寫成一段連續的話。
- 不要使用標題、條列、項目符號、表情符號或任何 markdown 符號,因為內容會直接被唸出來。
- 數字照口語唸法寫,例如「攝氏二十四度」不要寫成「24°C」。
- 天氣代碼是 WMO weather code,請自行轉成白話,不要把代碼本身唸出來。`;

function average(values: number[]): number {
  const day = values.slice(0, 24);
  return day.reduce((sum, value) => sum + value, 0) / day.length;
}

function total(values: number[]): number {
  return values.slice(0, 24).reduce((sum, value) => sum + value, 0);
}

export function buildWeatherSummaryPrompt(input: WeatherSummaryInput): string {
  const { current_weather: current, daily, hourly } = input;
  return `${PROMPT}

目前天氣:
- 氣溫:${current.temperature}°C
- 天氣代碼:${current.weathercode}
- 風速:${current.windspeed} m/s
- 風向:${current.winddirection}°

今日預報:
- 最高溫:${daily.temperature_2m_max[0]}°C
- 最低溫:${daily.temperature_2m_min[0]}°C
- 紫外線指數:${daily.uv_index_max[0]}
- 天氣代碼:${daily.weathercode[0]}

未來 24 小時:
- 平均濕度:${average(hourly.relativehumidity_2m).toFixed(0)}%
- 累積降雨量:${total(hourly.precipitation).toFixed(1)} mm
- 平均降雨機率:${average(hourly.precipitation_probability).toFixed(0)}%`;
}

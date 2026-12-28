// The period a test covers and where its data lives. The first test is the default; PERIOD=2 is the second one.
const second = process.env.PERIOD === "2";
export const DIR = second ? "data/history2/" : "data/history/";
export const FROM = second ? Date.UTC(2026, 4, 29) / 1000 : Date.UTC(2025, 9, 1) / 1000;
export const TO = second ? Date.UTC(2026, 11, 25) / 1000 : Date.UTC(2026, 4, 29) / 1000;

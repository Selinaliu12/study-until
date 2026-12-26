const RAD = Math.PI / 180, DAY = 86_400_000;

// 台北當天的日落時間（毫秒）。用標準日出日落公式，誤差約一兩分鐘
export function taipeiSunset(now, lat = 25.04, lon = 121.56) {
  const day = Math.floor((now + 8 * 3_600_000) / DAY);          // 台北的日期
  const n = day - 10957;                                        // 從 2000-01-01 算起第幾天
  const j = n - lon / 360 + 0.0008;
  const M = (357.5291 + 0.98560028 * j) % 360;
  const c = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 0.0003 * Math.sin(3 * M * RAD);
  const L = (M + c + 282.9372) % 360;
  const noon = j + 0.0053 * Math.sin(M * RAD) - 0.0069 * Math.sin(2 * L * RAD);
  const dec = Math.asin(Math.sin(L * RAD) * Math.sin(23.44 * RAD));
  const w = Math.acos((Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * Math.sin(dec)) / (Math.cos(lat * RAD) * Math.cos(dec)));
  return Math.round((noon + w / (2 * Math.PI)) * DAY + Date.UTC(2000, 0, 1, 12));
}

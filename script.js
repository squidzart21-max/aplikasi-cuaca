const KOTA_AWAL = "Jakarta";

const el = (id) => document.getElementById(id);

// Kode cuaca WMO yang dipakai Open-Meteo: [keterangan, ikon]
const KODE_CUACA = {
  0: ["Cerah", "☀️"],
  1: ["Sebagian besar cerah", "🌤️"],
  2: ["Berawan sebagian", "⛅"],
  3: ["Mendung", "☁️"],
  45: ["Berkabut", "🌫️"],
  48: ["Kabut beku", "🌫️"],
  51: ["Gerimis ringan", "🌦️"],
  53: ["Gerimis", "🌦️"],
  55: ["Gerimis lebat", "🌧️"],
  56: ["Gerimis beku ringan", "🌧️"],
  57: ["Gerimis beku lebat", "🌧️"],
  61: ["Hujan ringan", "🌦️"],
  63: ["Hujan sedang", "🌧️"],
  65: ["Hujan lebat", "🌧️"],
  66: ["Hujan beku ringan", "🌧️"],
  67: ["Hujan beku lebat", "🌧️"],
  71: ["Salju ringan", "🌨️"],
  73: ["Salju sedang", "🌨️"],
  75: ["Salju lebat", "❄️"],
  77: ["Butiran salju", "🌨️"],
  80: ["Hujan lokal ringan", "🌦️"],
  81: ["Hujan lokal", "🌧️"],
  82: ["Hujan lokal sangat lebat", "🌧️"],
  85: ["Hujan salju ringan", "🌨️"],
  86: ["Hujan salju lebat", "❄️"],
  95: ["Badai petir", "⛈️"],
  96: ["Badai petir dengan hujan es", "⛈️"],
  99: ["Badai petir dengan hujan es lebat", "⛈️"],
};

function infoCuaca(kode, siang = true) {
  const [teks, ikon] = KODE_CUACA[kode] ?? ["Tidak diketahui", "❔"];
  return { teks, ikon: !siang && kode <= 1 ? "🌙" : ikon };
}

async function ambilJson(alamat, parameter) {
  const respons = await fetch(`${alamat}?${new URLSearchParams(parameter)}`);
  if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
  return respons.json();
}

async function cariKota(nama) {
  const data = await ambilJson("https://geocoding-api.open-meteo.com/v1/search", {
    name: nama,
    count: 1,
    language: "id",
  });
  return data.results?.[0] ?? null;
}

function ambilCuaca(kota) {
  return ambilJson("https://api.open-meteo.com/v1/forecast", {
    latitude: kota.latitude,
    longitude: kota.longitude,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "auto",
    forecast_days: 7,
  });
}

function namaHari(tanggal, indeks) {
  if (indeks === 0) return "Hari ini";
  // Dibaca sebagai UTC agar harinya tidak bergeser oleh zona waktu perangkat.
  return new Date(`${tanggal}T00:00:00Z`).toLocaleDateString("id-ID", {
    weekday: "long",
    timeZone: "UTC",
  });
}

function buatSpan(teks, kelas) {
  const span = document.createElement("span");
  span.textContent = teks;
  if (kelas) span.className = kelas;
  return span;
}

function tampilkan(kota, { current, daily }) {
  const info = infoCuaca(current.weather_code, current.is_day === 1);
  const bagian = [kota.name, kota.admin1, kota.country].filter(Boolean);

  el("lokasi").textContent = [...new Set(bagian)].join(", ");
  el("ikon").textContent = info.ikon;
  el("suhu").textContent = `${Math.round(current.temperature_2m)}°C`;
  el("kondisi").textContent = info.teks;
  el("terasa").textContent = `${Math.round(current.apparent_temperature)}°C`;
  el("kelembapan").textContent = `${current.relative_humidity_2m}%`;
  el("angin").textContent = `${Math.round(current.wind_speed_10m)} km/jam`;

  const daftar = daily.time.map((tanggal, i) => {
    const harian = infoCuaca(daily.weather_code[i]);
    const ikon = buatSpan(harian.ikon);
    ikon.setAttribute("role", "img");
    ikon.setAttribute("aria-label", harian.teks);
    ikon.title = harian.teks;

    const hujan = buatSpan(`💧 ${daily.precipitation_probability_max[i] ?? "–"}%`, "hujan");
    hujan.title = "Peluang hujan";

    const min = Math.round(daily.temperature_2m_min[i]);
    const maks = Math.round(daily.temperature_2m_max[i]);

    const li = document.createElement("li");
    li.append(buatSpan(namaHari(tanggal, i)), ikon, hujan, buatSpan(`${min}° / ${maks}°`, "rentang"));
    return li;
  });
  el("prakiraan").replaceChildren(...daftar);
  el("hasil").hidden = false;
}

let nomorPencarian = 0;

async function muatCuaca(nama) {
  // Hanya hasil pencarian terakhir yang ditampilkan.
  const nomor = ++nomorPencarian;
  el("status").textContent = "Memuat cuaca…";
  el("hasil").hidden = true;

  try {
    const kota = await cariKota(nama);
    if (nomor !== nomorPencarian) return;
    if (!kota) {
      el("status").textContent = `Kota "${nama}" tidak ditemukan. Periksa ejaannya.`;
      return;
    }
    const cuaca = await ambilCuaca(kota);
    if (nomor !== nomorPencarian) return;
    tampilkan(kota, cuaca);
    el("status").textContent = "";
  } catch (galat) {
    if (nomor !== nomorPencarian) return;
    console.error(galat);
    el("status").textContent = "Gagal memuat data. Periksa koneksi internet, lalu coba lagi.";
  }
}

el("form-cari").addEventListener("submit", (event) => {
  event.preventDefault();
  const nama = el("input-kota").value.trim();
  if (nama) muatCuaca(nama);
});

muatCuaca(KOTA_AWAL);

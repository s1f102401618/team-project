const STORAGE_KEY = "hibito-reservations";
const SERVICES = {
  cleaning: { name: "お部屋のお掃除", rate: 3300 },
  cooking: { name: "お料理・作り置き", rate: 3850 },
  water: { name: "水まわりのお掃除", rate: 4400 },
  shopping: { name: "お買い物代行", rate: 2750 }
};
const STATUSES = {
  pending: "受付中",
  confirmed: "確定",
  completed: "完了",
  cancelled: "キャンセル"
};

function readReservations() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("予約情報を読み込めませんでした。", error);
    return [];
  }
}

function saveReservations(reservations) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reservations));
}

function initializeMobileMenu() {
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".main-nav");
  if (!toggle || !nav) return;
  toggle.addEventListener("click", () => {
    const isExpanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!isExpanded));
    nav.classList.toggle("is-open", !isExpanded);
  });
}

function initializeBookingForm() {
  const form = document.querySelector("#booking-form");
  if (!form) return;

  const serviceSelect = form.elements.service;
  const durationSelect = form.elements.duration;
  const dateInput = form.elements.date;
  const today = new Date();
  dateInput.min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  const updateEstimate = () => {
    const service = SERVICES[serviceSelect.value];
    const duration = Number(durationSelect.value);
    document.querySelector("#estimate-name").textContent = service.name;
    document.querySelector("#estimate-rate").textContent = `${service.rate.toLocaleString("ja-JP")}円 × ${duration}時間`;
    document.querySelector("#estimate-total").innerHTML = `${(service.rate * duration).toLocaleString("ja-JP")}<span>円</span>`;
  };
  serviceSelect.addEventListener("change", updateEstimate);
  durationSelect.addEventListener("change", updateEstimate);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const service = SERVICES[formData.get("service")];
    const date = String(formData.get("date"));
    if (!service || date < dateInput.min) {
      dateInput.setCustomValidity(date < dateInput.min ? "本日以降の日付を選択してください。" : "");
      dateInput.reportValidity();
      dateInput.setCustomValidity("");
      return;
    }
    const duration = Number(formData.get("duration"));
    const reservation = {
      id: `H-${Date.now().toString(36).toUpperCase()}`,
      createdAt: new Date().toISOString(),
      serviceId: String(formData.get("service")),
      serviceName: service.name,
      rate: service.rate,
      duration,
      total: service.rate * duration,
      date,
      time: String(formData.get("time")),
      prefecture: String(formData.get("prefecture")),
      address: String(formData.get("address")).trim(),
      name: String(formData.get("name")).trim(),
      phone: String(formData.get("phone")).trim(),
      email: String(formData.get("email")).trim(),
      notes: String(formData.get("notes")).trim(),
      status: "pending"
    };
    const reservations = readReservations();
    reservations.unshift(reservation);
    try {
      saveReservations(reservations);
    } catch (error) {
      console.error("予約情報を保存できませんでした。", error);
      document.querySelector("#booking-message").textContent = "予約を保存できませんでした。ブラウザーの保存容量をご確認ください。";
      return;
    }
    window.location.href = `admin.html?created=${encodeURIComponent(reservation.id)}`;
  });
}

function createReservationCard(reservation) {
  const article = document.createElement("article");
  article.className = "reservation-card";

  const header = document.createElement("div");
  header.className = "reservation-card-header";
  const heading = document.createElement("div");
  const id = document.createElement("span");
  id.className = "reservation-id";
  id.textContent = reservation.id;
  const title = document.createElement("h2");
  title.textContent = reservation.serviceName;
  heading.append(id, title);

  const status = document.createElement("select");
  status.className = `status-select status-${reservation.status}`;
  status.setAttribute("aria-label", `${reservation.name}さんの予約状況`);
  Object.entries(STATUSES).forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = value === reservation.status;
    status.append(option);
  });
  status.addEventListener("change", () => updateReservationStatus(reservation.id, status.value));
  header.append(heading, status);

  const details = document.createElement("dl");
  details.className = "reservation-details";
  const detailItems = [
    ["ご利用日時", `${reservation.date}　${reservation.time}`],
    ["お客さま", reservation.name],
    ["ご住所", `${reservation.prefecture} ${reservation.address}`],
    ["電話番号", reservation.phone],
    ["メール", reservation.email],
    ["ご利用時間", `${reservation.duration}時間`],
    ["料金目安", `${reservation.total.toLocaleString("ja-JP")}円（税込）`]
  ];
  detailItems.forEach(([label, value]) => {
    const term = document.createElement("dt");
    term.textContent = label;
    const description = document.createElement("dd");
    description.textContent = value;
    details.append(term, description);
  });
  article.append(header, details);
  if (reservation.notes) {
    const notes = document.createElement("p");
    notes.className = "reservation-notes";
    notes.textContent = `ご要望：${reservation.notes}`;
    article.append(notes);
  }
  return article;
}

function updateReservationStatus(id, status) {
  if (!Object.hasOwn(STATUSES, status)) return;
  const reservations = readReservations();
  const reservation = reservations.find((item) => item.id === id);
  if (!reservation) return;
  reservation.status = status;
  saveReservations(reservations);
  renderReservations();
}

function renderReservations() {
  const list = document.querySelector("#reservation-list");
  if (!list) return;
  const reservations = readReservations();
  const filter = document.querySelector("#status-filter").value;
  const filtered = filter === "all" ? reservations : reservations.filter((item) => item.status === filter);
  document.querySelector("#reservation-count").textContent = String(reservations.length);
  list.replaceChildren();

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const title = document.createElement("h2");
    title.textContent = reservations.length === 0 ? "ご予約はまだありません" : "該当するご予約はありません";
    const message = document.createElement("p");
    message.textContent = reservations.length === 0 ? "新しいご予約がこちらに表示されます。" : "別の条件を選択してください。";
    empty.append(title, message);
    list.append(empty);
    return;
  }
  filtered.forEach((reservation) => list.append(createReservationCard(reservation)));
}

function exportReservations() {
  const reservations = readReservations();
  if (reservations.length === 0) {
    window.alert("書き出す予約情報がありません。");
    return;
  }
  const columns = ["予約番号", "予約状況", "サービス", "利用日", "時間", "お名前", "都道府県", "住所", "電話番号", "メール", "利用時間", "料金", "ご要望"];
  const rows = reservations.map((reservation) => [
    reservation.id, STATUSES[reservation.status] || reservation.status, reservation.serviceName,
    reservation.date, reservation.time, reservation.name, reservation.prefecture, reservation.address,
    reservation.phone, reservation.email, `${reservation.duration}時間`, reservation.total, reservation.notes
  ]);
  const csv = [columns, ...rows].map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "hibito-reservations.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function initializeAdmin() {
  const filter = document.querySelector("#status-filter");
  if (!filter) return;
  filter.addEventListener("change", renderReservations);
  document.querySelector("#export-csv").addEventListener("click", exportReservations);
  renderReservations();
  if (new URLSearchParams(window.location.search).has("created")) {
    const notice = document.createElement("p");
    notice.className = "success-banner";
    notice.setAttribute("role", "status");
    notice.textContent = "ご予約を受け付けました。担当者より確認のご連絡を差し上げます。";
    document.querySelector(".admin-toolbar").after(notice);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initializeMobileMenu();
  initializeBookingForm();
  initializeAdmin();
});

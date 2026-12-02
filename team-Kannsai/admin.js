const STORAGE_KEY = "matoi-reservations";
const serviceLabels = {
  cleaning: "お掃除",
  shopping: "お買い物",
  laundry: "お洗濯",
  cooking: "お料理",
};
const statusLabels = {
  pending: "受付中",
  confirmed: "確定",
  completed: "完了",
  cancelled: "キャンセル",
};
const rows = document.querySelector("#reservation-rows");
const filter = document.querySelector("#status-filter");
const emptyState = document.querySelector("#empty-state");

function getBookings() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    alert("予約データを読み込めませんでした。ブラウザーの保存領域をご確認ください。");
    return [];
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function formatDate(value) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return escapeHtml(value);
  return new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "short", day: "numeric" }).format(date);
}

function render() {
  const bookings = getBookings().sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const selectedStatus = filter.value;
  const filtered = selectedStatus === "all" ? bookings : bookings.filter((booking) => booking.status === selectedStatus);
  const today = new Date().toISOString().slice(0, 10);

  document.querySelector("#stat-total").textContent = bookings.length;
  document.querySelector("#stat-pending").textContent = bookings.filter((booking) => booking.status === "pending").length;
  document.querySelector("#stat-confirmed").textContent = bookings.filter((booking) => booking.status === "confirmed").length;
  document.querySelector("#stat-upcoming").textContent = bookings.filter((booking) => booking.date >= today && booking.status !== "cancelled").length;
  document.querySelector("#result-count").textContent = `${filtered.length}件の予約`;
  emptyState.hidden = filtered.length !== 0;
  rows.innerHTML = filtered.map((booking) => {
    const status = statusLabels[booking.status] ? booking.status : "pending";
    const service = serviceLabels[booking.service] || booking.serviceName || "—";
    const address = `${booking.prefecture || ""}${booking.city || ""}${booking.address || ""}`;
    return `<tr>
      <td>${formatDate(booking.date)}<span class="customer-detail">${escapeHtml(booking.time)} / ${escapeHtml(booking.duration)}時間</span></td>
      <td><span class="customer-name">${escapeHtml(booking.name)}</span><span class="customer-detail">${escapeHtml(booking.phone)}</span><span class="customer-detail">${escapeHtml(booking.email)}</span></td>
      <td><span class="booking-service">${escapeHtml(service)}</span><span class="customer-detail">${escapeHtml(address)}</span></td>
      <td>¥${Number(booking.price || 0).toLocaleString("ja-JP")}〜</td>
      <td><select class="status-select" data-id="${escapeHtml(booking.id)}" data-status="${status}" aria-label="${escapeHtml(booking.name)}さんの予約状況">${Object.entries(statusLabels).map(([key, label]) => `<option value="${key}" ${key === status ? "selected" : ""}>${label}</option>`).join("")}</select></td>
      <td><button class="details-button" type="button" data-details="${escapeHtml(booking.id)}">詳細</button></td>
    </tr>`;
  }).join("");
}

filter.addEventListener("change", render);

rows.addEventListener("change", (event) => {
  if (!event.target.matches(".status-select")) return;
  const bookings = getBookings();
  const booking = bookings.find((item) => item.id === event.target.dataset.id);
  if (!booking) return;
  booking.status = event.target.value;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
  } catch {
    alert("状況を保存できませんでした。ブラウザーの保存領域をご確認ください。");
  }
  render();
});

rows.addEventListener("click", (event) => {
  const button = event.target.closest("[data-details]");
  if (!button) return;
  const booking = getBookings().find((item) => item.id === button.dataset.details);
  if (!booking) return;
  const details = [
    `受付番号：${booking.id}`,
    `お名前：${booking.name}`,
    `電話番号：${booking.phone}`,
    `メール：${booking.email}`,
    `住所：${booking.prefecture}${booking.city}${booking.address}`,
    `内容：${serviceLabels[booking.service] || booking.serviceName} / ${booking.duration}時間`,
    `希望日：${booking.date} ${booking.time}`,
    `料金目安：¥${Number(booking.price).toLocaleString("ja-JP")}〜`,
    `ご要望：${booking.notes || "なし"}`,
  ];
  alert(details.join("\n"));
});

document.querySelector("#export-csv").addEventListener("click", () => {
  const bookings = getBookings();
  if (!bookings.length) {
    alert("書き出す予約データがありません。");
    return;
  }
  const headers = ["受付番号", "予約日", "時間帯", "お名前", "電話番号", "メールアドレス", "サービス", "時間", "料金目安", "状況", "都道府県", "市区町村", "住所", "ご要望"];
  const values = bookings.map((booking) => [
    booking.id, booking.date, booking.time, booking.name, booking.phone, booking.email,
    serviceLabels[booking.service] || booking.serviceName, `${booking.duration}時間`, booking.price,
    statusLabels[booking.status] || "受付中", booking.prefecture, booking.city, booking.address, booking.notes,
  ]);
  const csv = [headers, ...values].map((line) => line.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `matoi-reservations-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
});

render();

const STORAGE_KEY = "matoi-reservations";
const services = {
  cleaning: { name: "お掃除", price: 9900 },
  shopping: { name: "お買い物", price: 8800 },
  laundry: { name: "お洗濯", price: 8800 },
  cooking: { name: "お料理", price: 12100 },
};

const form = document.querySelector("#booking-form");
const serviceSelect = document.querySelector("#service-select");
const durationSelect = document.querySelector("#duration-select");
const estimate = document.querySelector("#estimate-price");
const message = document.querySelector("#form-message");
const modal = document.querySelector("#confirmation-modal");

function updateEstimate() {
  const service = services[serviceSelect.value];
  if (!service) {
    estimate.textContent = "サービスを選択してください";
    return;
  }
  const total = service.price * Number(durationSelect.value) / 2 + 1100;
  estimate.textContent = `¥${total.toLocaleString("ja-JP")}〜`;
}

function readBookings() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    message.textContent = "予約情報を読み込めませんでした。ブラウザーの保存領域をご確認ください。";
    return [];
  }
}

serviceSelect.addEventListener("change", updateEstimate);
durationSelect.addEventListener("change", updateEstimate);

const minimumDate = new Date();
minimumDate.setDate(minimumDate.getDate() + 1);
document.querySelector("#booking-date").min = [
  minimumDate.getFullYear(),
  String(minimumDate.getMonth() + 1).padStart(2, "0"),
  String(minimumDate.getDate()).padStart(2, "0"),
].join("-");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  message.textContent = "";
  if (!form.reportValidity()) return;

  const data = Object.fromEntries(new FormData(form).entries());
  const service = services[data.service];
  const booking = {
    id: `MT-${Date.now().toString(36).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    ...data,
    duration: Number(data.duration),
    serviceName: service.name,
    price: service.price * Number(data.duration) / 2 + 1100,
    status: "pending",
  };
  const bookings = readBookings();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([booking, ...bookings]));
  } catch {
    message.textContent = "予約を保存できませんでした。ブラウザーの保存領域をご確認ください。";
    return;
  }

  document.querySelector("#confirmation-number").textContent = `受付番号：${booking.id}`;
  modal.hidden = false;
  document.querySelector("#close-modal").focus();
  form.reset();
  updateEstimate();
});

document.querySelector("#close-modal").addEventListener("click", () => {
  modal.hidden = true;
});

modal.addEventListener("click", (event) => {
  if (event.target === modal) modal.hidden = true;
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modal.hidden) modal.hidden = true;
});

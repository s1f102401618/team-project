const serviceSelect = document.querySelector("#serviceSelect");
const areaSelect = document.querySelector("#areaSelect");
const dateInput = document.querySelector("#dateInput");
const searchButton = document.querySelector("#searchButton");
const bookingDialog = document.querySelector("#bookingDialog");
const bookingForm = document.querySelector("#bookingForm");
const toastDialog = document.querySelector("#toastDialog");

const today = new Date();
const yyyy = today.getFullYear();
const mm = String(today.getMonth() + 1).padStart(2, "0");
const dd = String(today.getDate()).padStart(2, "0");
dateInput.min = `${yyyy}-${mm}-${dd}`;

function formatDate(value) {
  if (!value) return "未選択";
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function openBooking() {
  document.querySelector("#summaryService").textContent = serviceSelect.value;
  document.querySelector("#summaryArea").textContent =
    areaSelect.value || "未選択";
  document.querySelector("#summaryDate").textContent = formatDate(dateInput.value);
  bookingDialog.showModal();
}

searchButton.addEventListener("click", openBooking);

document.querySelectorAll("[data-service]").forEach((button) => {
  button.addEventListener("click", () => {
    serviceSelect.value = button.dataset.service;
    document.querySelector("#booking").scrollIntoView({ behavior: "smooth" });
  });
});

document.querySelectorAll(".duration-option").forEach((option) => {
  option.addEventListener("click", () => {
    document.querySelectorAll(".duration-option").forEach((item) =>
      item.classList.remove("active")
    );
    option.classList.add("active");
  });
});

bookingForm.addEventListener("submit", (event) => {
  event.preventDefault();
  bookingDialog.close();
  toastDialog.showModal();
});

document.querySelector("#toastClose").addEventListener("click", () => {
  toastDialog.close();
});

document.querySelector("#loginButton").addEventListener("click", () => {
  document.querySelector("#booking").scrollIntoView({ behavior: "smooth" });
});

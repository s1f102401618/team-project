const form = document.querySelector("#booking-form");
const dateInput = document.querySelector("#booking-date");
const slotList = document.querySelector("#slot-list");
const bookingMessage = document.querySelector("#booking-message");
const dialog = document.querySelector("#admin-dialog");
const adminLogin = document.querySelector("#admin-login");
const adminKeyInput = document.querySelector("#admin-key");
const adminMessage = document.querySelector("#admin-message");
const adminPanel = document.querySelector("#admin-panel");
const bookingList = document.querySelector("#booking-list");

const serviceNames = {
  cleaning: "おそうじ",
  shopping: "お買い物",
  laundry: "お洗濯",
  cooking: "お料理",
};

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
const lastBookableDay = new Date();
lastBookableDay.setDate(lastBookableDay.getDate() + 60);
dateInput.min = localDateString(tomorrow);
dateInput.max = localDateString(lastBookableDay);

function showMessage(element, message, success) {
  element.textContent = message;
  element.classList.toggle("success", Boolean(success));
}

async function loadSlots() {
  slotList.replaceChildren();
  const date = dateInput.value;
  if (!date) {
    slotList.innerHTML = '<p class="muted">日にちを選ぶと空き時間が表示されます。</p>';
    return;
  }
  slotList.innerHTML = '<p class="muted">空き時間を確認しています…</p>';
  try {
    const response = await fetch(`/api/slots?date=${encodeURIComponent(date)}`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "空き時間を確認できませんでした。");
    if (result.slots.length === 0) {
      slotList.innerHTML = '<p class="muted">この日は予約がいっぱいです。別の日をお選びください。</p>';
      return;
    }
    slotList.innerHTML = result.slots.map((slot) => `
      <label class="slot-choice">
        <input type="radio" name="slot" value="${slot}" required>
        <span>${slot}〜</span>
      </label>
    `).join("");
  } catch (error) {
    slotList.innerHTML = "";
    showMessage(bookingMessage, error.message);
  }
}

dateInput.addEventListener("change", loadSlots);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage(bookingMessage, "");
  const formData = new FormData(form);
  const data = Object.fromEntries(formData.entries());
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (response.status === 409) {
      await loadSlots();
      throw new Error(result.error);
    }
    if (!response.ok) throw new Error(result.error || "予約を受け付けられませんでした。");
    showMessage(bookingMessage, `ご予約を受け付けました。${data.date} ${data.slot}〜、${serviceNames[data.service]}で承りました。スタッフから確認のご連絡をします。`, true);
    form.reset();
    slotList.innerHTML = '<p class="muted">日にちを選ぶと空き時間が表示されます。</p>';
  } catch (error) {
    showMessage(bookingMessage, error.message);
  } finally {
    submitButton.disabled = false;
  }
});

document.querySelector("#admin-open").addEventListener("click", () => {
  dialog.showModal();
  adminMessage.textContent = "";
});

document.querySelector("#admin-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

function adminHeaders() {
  return { "X-Admin-Key": sessionStorage.getItem("admin-key") || "" };
}

async function loadBookings() {
  const response = await fetch("/api/admin/bookings", { headers: adminHeaders() });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "予約一覧を取得できませんでした。");
  adminPanel.hidden = false;
  adminLogin.hidden = true;
  if (result.bookings.length === 0) {
    bookingList.innerHTML = '<p class="muted">予約はまだありません。</p>';
    return;
  }
  bookingList.innerHTML = result.bookings.map((booking) => `
    <article class="admin-booking">
      <div class="admin-booking-top">
        <div>
          <h3>${escapeHtml(booking.booking_date)} ${escapeHtml(booking.slot)}〜 · ${escapeHtml(serviceNames[booking.service] || booking.service)}</h3>
          <p>${escapeHtml(booking.name)}　${escapeHtml(booking.phone)}</p>
        </div>
        ${booking.status === "confirmed"
          ? `<button class="cancel-button" type="button" data-cancel="${escapeHtml(booking.id)}">予約を取消</button>`
          : '<span class="cancelled-label">取消済み</span>'}
      </div>
      <p>${escapeHtml(booking.address)}</p>
      ${booking.note ? `<p>備考：${escapeHtml(booking.note)}</p>` : ""}
    </article>
  `).join("");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

adminLogin.addEventListener("submit", async (event) => {
  event.preventDefault();
  const key = adminKeyInput.value;
  sessionStorage.setItem("admin-key", key);
  try {
    await loadBookings();
    adminKeyInput.value = "";
    showMessage(adminMessage, "");
  } catch (error) {
    sessionStorage.removeItem("admin-key");
    showMessage(adminMessage, error.message);
  }
});

document.querySelector("#admin-logout").addEventListener("click", () => {
  sessionStorage.removeItem("admin-key");
  adminPanel.hidden = true;
  adminLogin.hidden = false;
  bookingList.replaceChildren();
});

bookingList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-cancel]");
  if (!button || !window.confirm("この予約を取り消しますか？")) return;
  button.disabled = true;
  try {
    const response = await fetch(`/api/admin/bookings/${encodeURIComponent(button.dataset.cancel)}/cancel`, {
      method: "POST",
      headers: adminHeaders(),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "予約を取り消せませんでした。");
    await loadBookings();
  } catch (error) {
    showMessage(adminMessage, error.message);
    button.disabled = false;
  }
});

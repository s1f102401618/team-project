
const STORAGE_KEY = "liviaReservations";

const calendarDays = document.getElementById("calendar-days");
const currentMonthLabel = document.getElementById("current-month");
const selectedDateLabel = document.getElementById("selected-date");
const dayReservations = document.getElementById("day-reservations");

const reservationCount = document.getElementById("reservation-count");
const activeCount = document.getElementById("active-count");
const revenueTotal = document.getElementById("revenue-total");

const prevMonthButton = document.getElementById("prev-month");
const nextMonthButton = document.getElementById("next-month");

const today = new Date();
let displayedYear = today.getFullYear();
let displayedMonth = today.getMonth();
let selectedDate = formatDate(today);

// localStorageから予約を取得
function getReservations() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
}

// 予約を保存
function saveReservations(reservations) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reservations));
}

// 日付を YYYY-MM-DD 形式にする
function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// HTMLに表示する文字を安全な形に変換
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const characters = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return characters[character];
  });
}

// 予約がキャンセルされていないか確認
function isActive(reservation) {
  return reservation.status !== "キャンセル";
}

// 今月の集計を更新
function updateSummary() {
  const reservations = getReservations();

  const monthPrefix =
    `${displayedYear}-${String(displayedMonth + 1).padStart(2, "0")}`;

  const thisMonthReservations = reservations.filter((reservation) =>
    reservation.date.startsWith(monthPrefix)
  );

  const activeReservations = thisMonthReservations.filter(isActive);

  const revenue = activeReservations.reduce(
    (total, reservation) => total + Number(reservation.total || 0),
    0
  );

  reservationCount.textContent = `${thisMonthReservations.length}件`;
  activeCount.textContent = `${activeReservations.length}件`;
  revenueTotal.textContent = `${revenue.toLocaleString()}円`;
}

// カレンダーを表示
function renderCalendar() {
  const firstDay = new Date(displayedYear, displayedMonth, 1);
  const lastDay = new Date(displayedYear, displayedMonth + 1, 0);

  const startWeekday = firstDay.getDay();
  const daysInMonth = lastDay.getDate();

  currentMonthLabel.textContent =
    `${displayedYear}年${displayedMonth + 1}月`;

  const reservations = getReservations();

  // カレンダーの表示開始日（日曜日）
  const calendarStart = new Date(displayedYear, displayedMonth, 1 - startWeekday);

  let html = "";

  // 6週間分、42マスを表示
  for (let i = 0; i < 42; i++) {
    const date = new Date(calendarStart);
    date.setDate(calendarStart.getDate() + i);

    const dateString = formatDate(date);
    const isCurrentMonth = date.getMonth() === displayedMonth;
    const isToday = dateString === formatDate(today);
    const isSelected = dateString === selectedDate;

    const dayReservations = reservations.filter(
      (reservation) =>
        reservation.date === dateString && isActive(reservation)
    );

    let classes = "calendar-day";

    if (!isCurrentMonth) classes += " other-month";
    if (isToday) classes += " today";
    if (isSelected) classes += " selected";

    let countHTML = "";

    if (dayReservations.length > 0) {
      const fullClass = dayReservations.length >= 3 ? "full" : "";

      countHTML = `
        <span class="day-reservation-count ${fullClass}">
          ${dayReservations.length}件の予約
        </span>
      `;
    }

    html += `
      <button
        type="button"
        class="${classes}"
        data-date="${dateString}"
        ${!isCurrentMonth ? "disabled" : ""}
      >
        <span class="day-number">${date.getDate()}</span>
        ${countHTML}
      </button>
    `;
  }

  calendarDays.innerHTML = html;

  // 日付を押したときの処理
  calendarDays.querySelectorAll(".calendar-day:not(:disabled)").forEach((button) => {
    button.addEventListener("click", () => {
      selectedDate = button.dataset.date;
      renderCalendar();
      renderDayReservations();
    });
  });

  updateSummary();
}

// 選択した日の予約を表示
function renderDayReservations() {
  const reservations = getReservations();

  selectedDateLabel.textContent = selectedDate.replaceAll("-", "/");

  const selectedReservations = reservations
    .filter((reservation) => reservation.date === selectedDate)
    .sort((a, b) => a.time.localeCompare(b.time));

  if (selectedReservations.length === 0) {
    dayReservations.innerHTML = `
      <p class="empty-message">この日の予約はありません。</p>
    `;
    return;
  }

  dayReservations.innerHTML = selectedReservations.map((reservation) => {
    const status = reservation.status || "予約受付";
    const isCancelled = status === "キャンセル";

    return `
      <article class="day-reservation-card">
        <p class="day-reservation-time">
          ${escapeHTML(reservation.time)}〜
          （${escapeHTML(reservation.duration)}時間）
        </p>

        <h4>${escapeHTML(reservation.name)} 様</h4>

        <div class="day-reservation-info">
          サービス：${escapeHTML(reservation.service)}<br>
          電話番号：${escapeHTML(reservation.phone)}<br>
          メール：${escapeHTML(reservation.email)}<br>
          住所：${escapeHTML(reservation.address)}<br>
          料金：${Number(reservation.total || 0).toLocaleString()}円
        </div>

        ${
          reservation.message
            ? `<div class="day-reservation-info">
                備考：${escapeHTML(reservation.message)}
              </div>`
            : ""
        }

        <span class="day-reservation-status ${isCancelled ? "cancelled" : ""}">
          ${escapeHTML(status)}
        </span>

        <div class="reservation-actions">
          <select
            class="status-select"
            data-id="${escapeHTML(reservation.id)}"
            aria-label="予約状況を変更"
          >
            <option value="予約受付" ${status === "予約受付" ? "selected" : ""}>予約受付</option>
            <option value="対応中" ${status === "対応中" ? "selected" : ""}>対応中</option>
            <option value="完了" ${status === "完了" ? "selected" : ""}>完了</option>
            <option value="キャンセル" ${status === "キャンセル" ? "selected" : ""}>キャンセル</option>
          </select>

          <button
            class="delete-button"
            type="button"
            data-id="${escapeHTML(reservation.id)}"
          >
            削除
          </button>
        </div>
      </article>
    `;
  }).join("");

  // 予約状況の変更
  dayReservations.querySelectorAll(".status-select").forEach((select) => {
    select.addEventListener("change", () => {
      changeStatus(select.dataset.id, select.value);
    });
  });

  // 予約の削除
  dayReservations.querySelectorAll(".delete-button").forEach((button) => {
    button.addEventListener("click", () => {
      deleteReservation(button.dataset.id);
    });
  });
}

// 予約状況を変更
function changeStatus(id, newStatus) {
  const reservations = getReservations();

  const updatedReservations = reservations.map((reservation) => {
    if (String(reservation.id) === String(id)) {
      return {
        ...reservation,
        status: newStatus
      };
    }

    return reservation;
  });

  saveReservations(updatedReservations);

  renderCalendar();
  renderDayReservations();
}

// 予約を削除
function deleteReservation(id) {
  if (!confirm("この予約を削除してもよろしいですか？")) {
    return;
  }

  const reservations = getReservations();

  const updatedReservations = reservations.filter(
    (reservation) => String(reservation.id) !== String(id)
  );

  saveReservations(updatedReservations);

  renderCalendar();
  renderDayReservations();
}

// 前の月へ
prevMonthButton.addEventListener("click", () => {
  displayedMonth--;

  if (displayedMonth < 0) {
    displayedMonth = 11;
    displayedYear--;
  }

  renderCalendar();
  renderDayReservations();
});

// 次の月へ
nextMonthButton.addEventListener("click", () => {
  displayedMonth++;

  if (displayedMonth > 11) {
    displayedMonth = 0;
    displayedYear++;
  }

  renderCalendar();
  renderDayReservations();
});

// 初期表示
renderCalendar();
renderDayReservations();
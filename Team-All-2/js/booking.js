
const PRICE_PER_HOUR = 8800;
const TRANSPORT_FEE = 990;
const STORAGE_KEY = "liviaReservations";

// HTMLの要素を取得
const serviceInputs = document.querySelectorAll('input[name="service"]');
const durationSelect = document.getElementById("duration");
const dateInput = document.getElementById("date");
const timeSelect = document.getElementById("time");

const summaryService = document.getElementById("summary-service");
const summaryDuration = document.getElementById("summary-duration");
const totalPrice = document.getElementById("total-price");
const reserveButton = document.getElementById("reserve-button");

// 空き状況を表示するエリアを作成
const availabilityMessage = document.createElement("p");
availabilityMessage.id = "availability-message";
availabilityMessage.style.fontSize = "13px";
availabilityMessage.style.marginTop = "8px";
availabilityMessage.style.color = "#6b5745";

timeSelect.insertAdjacentElement("afterend", availabilityMessage);

// localStorageから予約を取得
function getReservations() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch (error) {
    return [];
  }
}

// 料金を計算
function calculateTotal() {
  const duration = Number(durationSelect.value);
  return PRICE_PER_HOUR * duration + TRANSPORT_FEE;
}

// 料金表示を更新
function updateSummary() {
  const selectedService = document.querySelector(
    'input[name="service"]:checked'
  );

  const serviceName = selectedService
    ? selectedService.value
    : "未選択";

  const duration = Number(durationSelect.value);
  const price = calculateTotal();

  summaryService.textContent = serviceName;
  summaryDuration.textContent = `${duration}時間`;
  totalPrice.textContent = `${price.toLocaleString()}円`;
}

// 空き状況を更新
function updateAvailability() {
  const date = dateInput.value;

  // 日付が未選択の場合
  if (!date) {
    availabilityMessage.textContent =
      "利用日を選択すると、空き状況が表示されます。";

    availabilityMessage.style.color = "#6b5745";

    Array.from(timeSelect.options).forEach((option) => {
      option.disabled = false;

      if (option.value) {
        option.textContent =
          option.dataset.baseText || option.textContent;
      }
    });

    return;
  }

  const reservations = getReservations();

  // 各時間の空き状況を更新
  Array.from(timeSelect.options).forEach((option) => {
    if (!option.value) return;

    // 元の時間表示を保存
    if (!option.dataset.baseText) {
      option.dataset.baseText = option.textContent;
    }

    const originalTime = option.value;

    // 同じ日付・時間の有効な予約数を取得
    const count = reservations.filter((reservation) => {
      return (
        reservation.date === date &&
        reservation.time === originalTime &&
        reservation.status !== "キャンセル"
      );
    }).length;

    // 満席なら選択できないようにする
    option.disabled = count >= 3;

    // 選択肢の表示を更新
    if (count >= 3) {
      option.textContent = `${originalTime}（満席）`;
    } else if (count > 0) {
      option.textContent = `${originalTime}（残り${3 - count}枠）`;
    } else {
      option.textContent = `${originalTime}（空きあり）`;
    }
  });

  // 選択中の時間がない場合
  const selectedTime = timeSelect.value;

  if (!selectedTime) {
    availabilityMessage.textContent = "時間を選択してください。";
    availabilityMessage.style.color = "#6b5745";
    return;
  }

  // 選択中の時間の予約数を確認
  const count = reservations.filter((reservation) => {
    return (
      reservation.date === date &&
      reservation.time === selectedTime &&
      reservation.status !== "キャンセル"
    );
  }).length;

  if (count >= 3) {
    availabilityMessage.textContent =
      "この時間は満席です。別の時間を選択してください。";

    availabilityMessage.style.color = "#a05c52";
  } else {
    availabilityMessage.textContent =
      `この時間は残り${3 - count}枠です。`;

    availabilityMessage.style.color = "#6b5745";
  }
}

// サービス・利用時間が変更されたら料金を更新
serviceInputs.forEach((input) => {
  input.addEventListener("change", updateSummary);
});

durationSelect.addEventListener("change", updateSummary);

// 日付・時間が変更されたら空き状況を更新
dateInput.addEventListener("change", updateAvailability);
timeSelect.addEventListener("change", updateAvailability);

// 初期表示
updateSummary();
updateAvailability();

// 予約ボタンを押したときの処理
reserveButton.addEventListener("click", (event) => {
  event.preventDefault();

  // 入力内容を取得
  const selectedService = document.querySelector(
    'input[name="service"]:checked'
  );

  const date = dateInput.value;
  const time = timeSelect.value;
  const duration = Number(durationSelect.value);

  const name = document.getElementById("name").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const email = document.getElementById("email").value.trim();
  const address = document.getElementById("address").value.trim();
  const message = document.getElementById("message").value.trim();

  // 必須項目の確認
  if (
    !selectedService ||
    !date ||
    !time ||
    !name ||
    !phone ||
    !email ||
    !address
  ) {
    alert("必須項目をすべて入力してください。");
    return;
  }

  // 過去の日付を選んでいないか確認
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const selectedDate = new Date(`${date}T00:00:00`);

  if (selectedDate < today) {
    alert("過去の日付は選択できません。");
    return;
  }

  // 現在の予約データを取得
  const reservations = getReservations();

  // 同じ日付・時間の予約数を確認
  const sameTimeReservations = reservations.filter((reservation) => {
    return (
      reservation.date === date &&
      reservation.time === time &&
      reservation.status !== "キャンセル"
    );
  });

  // 最大3件まで
  if (sameTimeReservations.length >= 3) {
    alert(
      "申し訳ありません。この日時は予約がいっぱいです。別の日時を選択してください。"
    );

    updateAvailability();
    return;
  }

  // 料金を計算
  const total = calculateTotal();

  // 予約内容の確認
  const confirmationMessage =
    `以下の内容で予約しますか？\n\n` +
    `サービス：${selectedService.value}\n` +
    `利用日：${date}\n` +
    `開始時間：${time}\n` +
    `利用時間：${duration}時間\n` +
    `お名前：${name}\n` +
    `電話番号：${phone}\n` +
    `メールアドレス：${email}\n` +
    `住所：${address}\n` +
    `合計金額：${total.toLocaleString()}円\n\n` +
    `よろしければ「OK」を押してください。`;

  if (!confirm(confirmationMessage)) {
    return;
  }

  // 確認後、もう一度予約数を確認
  const latestReservations = getReservations();

  const latestSameTimeReservations = latestReservations.filter(
    (reservation) => {
      return (
        reservation.date === date &&
        reservation.time === time &&
        reservation.status !== "キャンセル"
      );
    }
  );

  if (latestSameTimeReservations.length >= 3) {
    alert(
      "申し訳ありません。確認中にこの日時が満席になりました。別の日時を選択してください。"
    );

    updateAvailability();
    return;
  }

  // 新しい予約データを作成
  const newReservation = {
    id: Date.now(),
    service: selectedService.value,
    date: date,
    time: time,
    duration: duration,
    name: name,
    phone: phone,
    email: email,
    address: address,
    message: message,
    total: total,
    status: "予約受付",
    createdAt: new Date().toLocaleString("ja-JP")
  };

  // 予約を保存
  latestReservations.push(newReservation);

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(latestReservations)
  );

  // 完了メッセージ
  alert("ご予約を受け付けました。ありがとうございます。");

  // 入力欄をリセット
  document.querySelectorAll('input[name="service"]').forEach((input) => {
    input.checked = false;
  });

  dateInput.value = "";
  timeSelect.value = "";
  durationSelect.value = "2";

  document.getElementById("name").value = "";
  document.getElementById("phone").value = "";
  document.getElementById("email").value = "";
  document.getElementById("address").value = "";
  document.getElementById("message").value = "";

  // 料金と空き状況を更新
  updateSummary();
  updateAvailability();
});
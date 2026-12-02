
    (function () {
      var prices = { "2": 12800, "3": 17800, "4": 22800 };
      var frequencies = {
        weekly: { visits: 4.33, label: "豈朱ｱ繝ｻ譛育ｴ・.33蝗・ },
        biweekly: { visits: 2.17, label: "髫秘ｱ繝ｻ譛育ｴ・.17蝗・ },
        monthly: { visits: 1, label: "豈取怦繝ｻ譛・蝗・ }
      };
      var storageKey = "mellow-reservations";
      var form = document.getElementById("bookingForm");
      var customerView = document.getElementById("customerView");
      var adminView = document.getElementById("adminView");

      function getReservations() {
        try {
          return JSON.parse(localStorage.getItem(storageKey) || "[]");
        } catch (error) {
          console.error("莠育ｴ・ョ繝ｼ繧ｿ繧定ｪｭ縺ｿ霎ｼ繧√∪縺帙ｓ縺ｧ縺励◆縲・, error);
          return [];
        }
      }

      function saveReservations(reservations) {
        localStorage.setItem(storageKey, JSON.stringify(reservations));
      }

      function selectedServices() {
        return Array.prototype.slice.call(document.querySelectorAll('input[name="service"]:checked'))
          .map(function (input) { return input.value; });
      }

      function updateEstimate() {
        var amount = prices[document.getElementById("duration").value];
        var frequency = frequencies[document.getElementById("frequency").value];
        document.getElementById("monthlyEstimate").innerHTML =
          "ﾂ･" + Math.round(amount * frequency.visits).toLocaleString("ja-JP") + " <small>/ 譛・/small>";
        document.getElementById("perVisit").textContent = "ﾂ･" + amount.toLocaleString("ja-JP");
        document.getElementById("frequencyLabel").textContent = frequency.label;
        document.getElementById("serviceLabel").textContent = selectedServices().join("繝ｻ") || "譛ｪ驕ｸ謚・;
      }

      function showAdmin(show) {
        customerView.classList.toggle("hidden", show);
        adminView.classList.toggle("visible", show);
        if (show) renderReservations();
        window.scrollTo(0, 0);
      }

      function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, function (char) {
          return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
        });
      }

      function renderReservations() {
        var reservations = getReservations();
        document.getElementById("totalCount").textContent = reservations.length;
        document.getElementById("pendingCount").textContent = reservations.filter(function (item) { return item.status === "遒ｺ隱榊ｾ・■"; }).length;
        document.getElementById("activeCount").textContent = reservations.filter(function (item) { return item.status === "邯咏ｶ壻ｸｭ"; }).length;
        var list = document.getElementById("reservationList");
        if (!reservations.length) {
          list.innerHTML = '<div class="empty-state">縺ｾ縺莠育ｴ・・縺ゅｊ縺ｾ縺帙ｓ縲・br>繧ｵ繝ｼ繝薙せ繝壹・繧ｸ縺九ｉ莠育ｴ・ｒ逕ｳ縺苓ｾｼ繧縺ｨ縲√％縺薙↓陦ｨ遉ｺ縺輔ｌ縺ｾ縺吶・/div>';
          return;
        }
        var rows = reservations.slice().reverse().map(function (item) {
          var id = escapeHtml(item.id);
          return '<tr><td>' + escapeHtml(item.name) + '<br>' + escapeHtml(item.email) + '<br>' + escapeHtml(item.address) + '</td>' +
            '<td>' + escapeHtml(item.services.join("繝ｻ") || "譛ｪ驕ｸ謚・) + '<br>' + escapeHtml(item.duration) + '譎る俣 / ' + escapeHtml(item.price) + '</td>' +
            '<td>' + escapeHtml(item.frequency) + '繝ｻ' + escapeHtml(item.weekday) + '<br>' + escapeHtml(item.timeSlot) + '<br>蛻晏屓: ' + escapeHtml(item.startDate) + '</td>' +
            '<td>' + escapeHtml(item.note || "窶・) + '</td><td><select class="status-select" data-id="' + id + '">' +
            ["遒ｺ隱榊ｾ・■", "邯咏ｶ壻ｸｭ", "荳譎ゆｼ第ｭ｢", "繧ｭ繝｣繝ｳ繧ｻ繝ｫ"].map(function (status) {
              return '<option' + (item.status === status ? " selected" : "") + '>' + status + '</option>';
            }).join("") + '</select></td></tr>';
        }).join("");
        list.innerHTML = '<table class="admin-table"><thead><tr><th>縺雁ｮ｢讒・/th><th>繧ｵ繝ｼ繝薙せ / 繝励Λ繝ｳ</th><th>險ｪ蝠丈ｺ亥ｮ・/th><th>縺碑ｦ∵悍</th><th>繧ｹ繝・・繧ｿ繧ｹ</th></tr></thead><tbody>' + rows + '</tbody></table>';
        Array.prototype.forEach.call(list.querySelectorAll(".status-select"), function (select) {
          select.addEventListener("change", function () {
            var updated = getReservations().map(function (item) {
              if (item.id === select.getAttribute("data-id")) item.status = select.value;
              return item;
            });
            saveReservations(updated);
            renderReservations();
          });
        });
      }

      document.getElementById("duration").addEventListener("change", updateEstimate);
      document.getElementById("frequency").addEventListener("change", updateEstimate);
      document.querySelectorAll('input[name="service"]').forEach(function (input) {
        input.addEventListener("change", updateEstimate);
      });
      document.getElementById("adminNav").addEventListener("click", function (event) {
        event.preventDefault();
        showAdmin(true);
        history.replaceState(null, "", "#admin");
      });
      document.getElementById("customerNav").addEventListener("click", function () {
        showAdmin(false);
        history.replaceState(null, "", "#");
      });

      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var services = selectedServices();
        var notice = document.getElementById("bookingNotice");
        if (!services.length) {
          notice.textContent = "螳ｶ莠句・螳ｹ繧偵・縺ｨ縺､莉･荳翫♀驕ｸ縺ｳ縺上□縺輔＞縲・;
          return;
        }
        var frequency = frequencies[document.getElementById("frequency").value];
        var duration = document.getElementById("duration").value;
        var reservation = {
          id: String(Date.now()),
          name: document.getElementById("customerName").value.trim(),
          email: document.getElementById("customerEmail").value.trim(),
          address: document.getElementById("customerAddress").value.trim(),
          note: document.getElementById("customerNote").value.trim(),
          services: services,
          duration: duration,
          price: "ﾂ･" + prices[duration].toLocaleString("ja-JP") + "/蝗・,
          frequency: frequency.label,
          weekday: document.getElementById("weekday").value,
          timeSlot: document.getElementById("timeSlot").value,
          startDate: document.getElementById("startDate").value,
          status: "遒ｺ隱榊ｾ・■"
        };
        try {
          var reservations = getReservations();
          reservations.push(reservation);
          saveReservations(reservations);
          form.reset();
          document.getElementById("duration").value = "3";
          document.getElementById("frequency").value = "biweekly";
          updateEstimate();
          notice.textContent = "莉ｮ莠育ｴ・ｒ蜿励￠莉倥￠縺ｾ縺励◆縲よ律遞九ｒ遒ｺ隱榊ｾ後∵球蠖楢・ｈ繧翫＃騾｣邨｡縺励∪縺吶・;
        } catch (error) {
          console.error("莠育ｴ・ｒ菫晏ｭ倥〒縺阪∪縺帙ｓ縺ｧ縺励◆縲・, error);
          notice.textContent = "莠育ｴ・ｒ菫晏ｭ倥〒縺阪∪縺帙ｓ縺ｧ縺励◆縲ゅヶ繝ｩ繧ｦ繧ｶ繝ｼ縺ｮ險ｭ螳壹ｒ縺皮｢ｺ隱阪・縺・∴縲√ｂ縺・ｸ蠎ｦ縺願ｩｦ縺励￥縺縺輔＞縲・;
        }
      });

      var dateInput = document.getElementById("startDate");
      var today = new Date();
      dateInput.min = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      updateEstimate();
      if (window.location.hash === "#admin") showAdmin(true);
    }());
  

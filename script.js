const PHONE = "254743826266";
const BOOKING_URL = "";

const SERVICES = [
  ["Knotless braids", 2500, "knotless.jpg"],
  ["Cornrows", 800, "cornrows.jpg"],
  ["Wash and blow-dry", 600, "wash.jpg"],
  ["Hair treatment", 1000, "treatment.jpg"],
  ["Manicure", 500, "manicure.jpg"],
  ["Pedicure", 700, "pedicure.jpg"]
];

const $ = id => document.getElementById(id);
const money = n => "KSh " + n.toLocaleString("en-KE");

$("list").innerHTML = SERVICES.map(([name, price, photo], i) =>
  `<label class="service"><input type="checkbox" value="${i}"><img src="${photo}" alt=""><span>${name}</span><strong>${money(price)}</strong></label>`
).join("");

const chosen = () => [...document.querySelectorAll("#list input:checked")].map(box => SERVICES[box.value]);
const sum = () => chosen().reduce((total, service) => total + service[1], 0);

function update() {
  const count = chosen().length;
  $("total").textContent = count ? `${count} selected, total ${money(sum())}` : "No services selected yet";
}
$("list").addEventListener("change", update);
update();

const now = new Date();
now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
$("date").min = now.toISOString().slice(0, 10);

["list", "book"].forEach(id => $(id).addEventListener("change", () => $("send").disabled = false));

$("send").addEventListener("click", async () => {
  const name = $("name").value.trim(), date = $("date").value;
  const phone = $("phone").value.replace(/\s/g, "");
  const services = chosen().map(s => s[0]).join(", ");
  if (!services || !name || !date || !/^(\+?254|0)\d{9}$/.test(phone)) {
    $("error").textContent = "Choose a service, then add your name, a valid phone number and date.";
    return;
  }
  $("send").disabled = true;
  $("error").textContent = "Checking for space...";
  try {
    const response = await fetch(BOOKING_URL, { method: "POST", body: new URLSearchParams({ name, date, services, phone }) });
    const result = await response.json();
    if (result.ok) {
      const text = `Hello, I am ${name}. I booked ${services} on ${date} at ${result.time}.`;
      $("error").innerHTML = `✅ You are booked on ${date} at ${result.time}. <a href="https://wa.me/${PHONE}?text=${encodeURIComponent(text)}">Tell us on WhatsApp</a>`;
      return;
    }
    if (result.full) {
      const next = new Date(date + "T12:00:00Z");
      do next.setUTCDate(next.getUTCDate() + 1); while (next.getUTCDay() === 0);
      $("date").value = next.toISOString().slice(0, 10);
      $("error").textContent = `Sorry, ${date} is fully booked. We changed the date to ${$("date").value}. Press the button again to book it.`;
    } else {
      $("error").textContent = result.message;
    }
  } catch {
    $("error").textContent = "We could not confirm your booking. Please message us on WhatsApp.";
  }
  $("send").disabled = false;
});
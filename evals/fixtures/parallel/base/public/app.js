const form = document.querySelector("form");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const res = await fetch(`/convert?value=${encodeURIComponent(form.value.value)}`);
  const { result } = await res.json();
  document.querySelector("[role=status]").textContent = `${result} miles`;
});
